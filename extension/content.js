(() => {
  const C = globalThis.SlopLatch;
  function shortsSurface() {
    const legacy = document.querySelector('ytd-reel-video-renderer[is-active]');
    const player = document.querySelector('ytd-shorts #shorts-player');
    const root = player?.closest('ytd-reel-video-renderer-cow, ytd-reel-video-renderer') || legacy;
    if (!root) return null;
    const viewer = root.closest('ytd-shorts');
    // The current overlay is extracted from the reel in YouTube's new layout.
    // Do not scan the entire Shorts feed: it can also contain prefetched reels.
    const overlay = viewer?.querySelector('#shorts-inner-container > #experiment-overlay');
    return {root, targets:[root,overlay], container:root.querySelector('#player-container') || root};
  }
  chrome.runtime.onMessage?.addListener((message,sender,respond)=>{
    if(sender.id!==chrome.runtime.id || message.type!=='voice-context')return;
    const root=location.pathname.startsWith('/shorts/')?shortsSurface()?.root:document.querySelector('#movie_player');
    const video=root?.querySelector('video');
    respond({currentTime:video?.currentTime,playing:!!video && !video.paused && !video.ended && video.playbackRate===1,ad:!!document.querySelector('.ad-showing, .ad-interrupting')});
  });
  const cards = 'ytd-rich-item-renderer, ytd-video-renderer, ytd-grid-video-renderer, ytd-compact-video-renderer, ytd-reel-item-renderer, yt-lockup-view-model, ytm-shorts-lockup-view-model, ytd-shorts-lockup-view-model';
  let settings = {...C.defaults}, cache = {}, timer, navigating = false;
  const states = new WeakMap(), visible = new WeakSet(), inFlight = new Set(), revealed = new Set();
  const artworkRevealed = new Set();
  const artworkReason = 'Possible AI-generated thumbnail';
  let checkingArt = false;
  let watchId = null, watchHost = null, watchEvidence = null, watchRevealed = false;
  const io = new IntersectionObserver(entries => {
    for (const e of entries) { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); }
    schedule();
  }, {rootMargin:'100px'});
  function idOf(card) {
    for (const a of card.querySelectorAll('a[href]')) { const id = C.videoId(a.href); if (id) return id; }
    return null;
  }
  function channelsOf(root) {
    return [...new Set([...root.querySelectorAll('a[href^="/@"], a[href^="/channel/"]')].map(a => C.channel(a.href)).filter(Boolean))];
  }
  function ownEvidence(card) {
    // A shelf can contain several videos. Never attach a child's evidence to the shelf.
    return new Set([...card.querySelectorAll('a[href]')].map(a => C.videoId(a.href)).filter(Boolean)).size <= 1 ? C.domEvidence(card) : null;
  }
  function confirmed(id, reason) {
    const key = `video:${id}`, old = cache[key];
    if (old?.status === 'disclosed' && C.fresh(old)) return;
    const entry = {status:'disclosed', reason, checkedAt:Date.now()}; cache[key] = entry;
    void chrome.storage.local.set({[key]:entry}).catch(()=>{});
  }
  function cachedReason(id) { const e = cache[`video:${id}`]; return C.fresh(e) && e.status === 'disclosed' ? e.reason : null; }
  function request(id) {
    // The worker checks one at a time. Keep at most one more waiting per tab
    // and choose the next card from the current viewport after each result.
    if (!settings.enabled || !settings.deepCheck || document.hidden || inFlight.size >= 2 || inFlight.has(id) || C.fresh(cache[`video:${id}`])) return;
    inFlight.add(id);
    chrome.runtime.sendMessage({type:'check',id}).then(result => {
      if (result?.status) {
        const key = `video:${id}`;
        if (!(cache[key]?.status === 'disclosed' && C.fresh(cache[key]) && result.status !== 'disclosed')) cache[key] = result;
      }
    }).catch(()=>{ if (!cachedReason(id)) cache[`video:${id}`] = {status:'unknown',checkedAt:Date.now()}; }).finally(()=>{inFlight.delete(id); schedule();});
  }
  async function requestArt(id) {
    if (checkingArt || document.hidden || navigating || C.freshArt(cache['art:'+id])) return;
    // When enabled, give the more reliable public disclosure priority.
    if (settings.deepCheck && !C.fresh(cache['video:'+id])) return;
    checkingArt = true;
    let result;
    try {
      result = await chrome.runtime.sendMessage({type:'check-art',id});
      if (result?.status) { cache['art:'+id] = result; schedule(); }
    } catch { /* Leave the card visible if the worker is unavailable. */ }
    if (!result) cache['art:'+id] = {status:'unknown',checkedAt:Date.now(),revision:1};
    setTimeout(()=>{checkingArt=false; schedule();}, result?.busy ? 1200 : 200);
  }
  function button(text, fn) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', e => {e.preventDefault();e.stopPropagation();fn();}); return b;
  }
  function panel(id, reason, channelIds, watch = false) {
    const host = document.createElement('div'); host.dataset.sloplatchUi = 'true'; host.className = 'sloplatch-panel';
    const shadow = host.attachShadow({mode:'open'});
    const style = document.createElement('style');
    style.textContent = ':host{display:block;font:13px/1.55 "Segoe UI",system-ui,sans-serif;color:#fff6f8;background:#110a0d;border:1px solid #59303c;border-left:3px solid #ff8395;border-radius:10px;padding:18px;box-sizing:border-box}strong{display:block;color:#ff8395;font-size:11px;letter-spacing:.08em;text-transform:uppercase}p{margin:9px 0 14px;color:#f2e0e5}button{font:600 12px "Segoe UI",system-ui;border:1px solid #59303c;background:transparent;color:#fff7f6;border-radius:7px;padding:8px 12px;margin:4px 6px 0 0;cursor:pointer;transition:background .15s}button:first-of-type{background:#ff8395;border-color:#ff8395;color:#300711}button:hover{background:#501625}button:first-of-type:hover{background:#FFDCE2}button:focus-visible{outline:2px solid #FFDCE2;outline-offset:3px}@media(prefers-reduced-motion:reduce){button{transition:none}}';
    const title = document.createElement('strong'); title.textContent = 'Now Original';
    const p = document.createElement('p'); p.textContent = reason === 'Your channel block rule'
      ? 'Blocked channel'
      : reason === artworkReason ? 'Possibly AI-generated thumbnail. The video itself is unverified.'
      : watch ? 'YouTube labels this as AI content. Watch anyway?' : 'AI-detected content';
    const body = document.createElement('div'); body.className = 'message';
    if (watch) style.textContent += `
      .message{position:relative;max-width:460px;text-align:center;margin:auto;padding:28px 18px}
      strong{font-size:11px;letter-spacing:.16em;text-transform:uppercase}
      p{font-size:clamp(18px,3vw,28px);font-weight:500;letter-spacing:-.5px;line-height:1.3;margin:22px 0}
      button{padding:12px 18px;font-size:14px}
      :host([data-watch-cover])::before{
        content:"";position:absolute;inset:auto 0 0;height:24%;pointer-events:none;
        background:radial-gradient(ellipse 115% 370% at 72% 418%,
          #070406 78%,#300b16 90%,#822739 97%,#bd3a52 99%,#ffdce2 100%,
          #bd3a52 101%,#601b29 105%,transparent 113%);
        mask-image:linear-gradient(transparent,#000 42%);
      }`;
    shadow.append(style,body);
    body.append(title,p,button(watch ? 'Watch anyway' : 'Show this video', () => {
      if (watch) watchRevealed = true;
      else if (reason === artworkReason) artworkRevealed.add(id);
      else revealed.add(id);
      host.remove(); schedule();
      if (watch) {
        const video = (location.pathname.startsWith('/shorts/') ? shortsSurface()?.root : document.querySelector('ytd-watch-flexy'))?.querySelector('video');
        void video?.play()?.catch(()=>{});
      }
    }));
    if (watch) body.append(button('YouTube home', () => {location.href='https://www.youtube.com/';}));
    if (channelIds.length) body.append(button('Always allow channel', async () => {
      const latest = (await chrome.storage.local.get('settings')).settings || C.defaults;
      await chrome.storage.local.set({settings:{...C.defaults,...latest, allowed:[...new Set([...(latest.allowed || []), ...channelIds])]}});
    }));
    return host;
  }
  function clearArtwork(state) {
    if (!state?.mask) return;
    state.image.classList.remove('sloplatch-original');
    state.mask.remove();
    state.image = state.mask = null;
  }
  function artwork(card,id) {
    for (const img of card.querySelectorAll('img')) {
      const src = img.getAttribute('src') || img.getAttribute('data-thumb') || '';
      const match = src.match(/^https?:\/\/i\d*\.ytimg\.com\/(?:vi|vi_webp)\/([\w-]{11})\//);
      if (match && match[1] !== id) continue;
      if (!match && !img.closest('yt-thumbnail-view-model, ytd-thumbnail, a#thumbnail, .ytThumbnailViewModelImage, .ytLockupViewModelContentImage, .shortsLockupViewModelHostThumbnail')) continue;
      if (img.closest('yt-avatar-shape, #avatar, #channel-thumbnail, [data-sloplatch-ui]')) continue;
      const link = img.closest('a[href]');
      if (link && C.videoId(link.href) !== id) continue;
      return img.closest('picture') || img;
    }
    return null;
  }
  function replaceArtwork(card,state,mode) {
    // Leave src, srcset, links, hover previews and duration badges under YouTube's control.
    const image = artwork(card,state.id);
    if (image && state.image === image && state.mask?.parentElement === image.parentElement) {
      image.classList.add('sloplatch-original');
      return;
    }
    clearArtwork(state);
    if (!image) return;
    const mask = document.createElement('span');
    mask.dataset.sloplatchUi = 'true';
    mask.className = 'sloplatch-art';
    mask.textContent = 'Thumbnail hidden';
    state.mask = mask; state.image = image;
    image.classList.add('sloplatch-original');
    image.after(mask);
    if (mode !== 'frame') return;
    const frame = document.createElement('img');
    frame.crossOrigin = 'anonymous';
    frame.referrerPolicy = 'no-referrer';
    frame.alt = 'Video preview frame';
    frame.onload = () => {
      if (state.mask !== mask || !mask.isConnected || frame.naturalWidth < 240) return;
      mask.replaceChildren(frame);
    };
    // A missing preview, live stream or tiny placeholder leaves a neutral mask.
    frame.src = 'https://i.ytimg.com/vi/'+state.id+'/hq2.jpg';
  }
  function clearCard(card, state) {
    card.classList.remove('sloplatch-covered','sloplatch-hidden');
    clearArtwork(state);
    state?.panel?.remove(); if (state) state.panel = null;
  }
  function applyCard(card) {
    const parent = card.parentElement?.closest(cards);
    if ((parent && new Set([...parent.querySelectorAll('a[href]')].map(a=>C.videoId(a.href)).filter(Boolean)).size <= 1) ||
        new Set([...card.querySelectorAll('a[href]')].map(a=>C.videoId(a.href)).filter(Boolean)).size > 1) {
      // YouTube updates recycled cards in stages. Never leave a previous
      // video's warning attached while this card's identity is ambiguous.
      clearCard(card,states.get(card)); states.delete(card); return;
    }
    const id = idOf(card);
    let state = states.get(card);
    if (!state || state.id !== id) {
      clearCard(card,state); state = {id,panel:null}; states.set(card,state); io.observe(card);
    }
    if (!id) return;
    const live = ownEvidence(card); if (live) confirmed(id,live);
    const channels = channelsOf(card);
    const home = location.pathname === '/';
    const checkArt = home && settings.enabled && C.artModes.includes(settings.thumbnailMode) && !artworkRevealed.has(id);
    const art = cache['art:'+id];
    const suspected = checkArt && C.freshArt(art) && art.status === 'suspected';
    const reason = C.decide(settings,channels,live || cachedReason(id) || (suspected ? artworkReason : null));
    let mode = reason === artworkReason ? settings.thumbnailMode : home ? settings.homeMode : settings.mode;
    // A thumbnail preference should never weaken an explicit channel block.
    if (reason === 'Your channel block rule' && ['frame','mask'].includes(mode)) mode='hide';
    const imageOnly = home && (mode === 'frame' || mode === 'mask');
    const signature = JSON.stringify([reason,mode,channels,revealed.has(id)]);
    if (state.signature !== signature || (state.panel && !state.panel.isConnected)) {
      clearCard(card,state); state.signature = signature;
      if (reason && !revealed.has(id) && !imageOnly) {
        if (mode === 'hide') card.classList.add('sloplatch-hidden');
        else {
          state.panel = panel(id,reason,channels); card.append(state.panel);
          card.classList.toggle('sloplatch-covered',mode === 'cover');
        }
      }
    }
    if (imageOnly && reason && !revealed.has(id) && (visible.has(card) || state.mask)) replaceArtwork(card,state,mode);
    if (visible.has(card) && (!reason || reason === artworkReason) && !revealed.has(id) && !channels.some(c=>settings.allowed.includes(c))) {
      request(id);
      if (checkArt && !reason) void requestArt(id);
    }
  }
  function applyWatch() {
    const id = C.videoId(location.href);
    if (id !== watchId) {watchHost?.remove();watchHost=null;watchId=id;watchEvidence=null;watchRevealed=false;}
    if (!id || navigating) return;
    const shorts = location.pathname.startsWith('/shorts/');
    const surface = shorts ? shortsSurface() : null;
    const root = shorts ? surface?.root : document.querySelector('ytd-watch-flexy');
    if (!root) return;
    // Ignore stale watch DOM during SPA transitions and related-video disclosures.
    const renderedId = root.getAttribute('video-id'); if (renderedId && renderedId !== id) return;
    const targets = shorts ? surface.targets : [root.querySelector('#movie_player'),root.querySelector('ytd-watch-metadata'),root.querySelector('#info')];
    const live = targets.map(C.domEvidence).find(Boolean);
    if (live) {watchEvidence = live;confirmed(id,live);}
    const channels = shorts ? [...new Set(surface.targets.filter(Boolean).flatMap(channelsOf))] : channelsOf(root.querySelector('#owner') || document.createElement('div'));
    const reason = C.decide(settings,channels,watchEvidence || cachedReason(id));
    const container = shorts ? surface.container : root.querySelector('#player-container-outer') || root.querySelector('#player');
    if (!container) return;
    if (!reason || watchRevealed || revealed.has(id)) {
      watchHost?.remove(); watchHost=null;
      if (!watchRevealed && !revealed.has(id) && !channels.some(c=>settings.allowed.includes(c))) request(id);
      return;
    }
    if (!watchHost?.isConnected || watchHost.parentElement !== container) {watchHost?.remove();watchHost=panel(id,reason,channels,true);container.prepend(watchHost);}
    const cover = settings.mode === 'cover';
    watchHost.toggleAttribute('data-watch-cover', cover);
    watchHost.style.cssText = cover
      ? 'position:absolute!important;inset:0;z-index:1000;margin:0;overflow:auto;background:#110a0d!important;padding:24px!important;box-sizing:border-box!important;border-radius:12px;display:flex!important;align-items:center;justify-content:center;'
      : 'position:relative;z-index:1000;background:#110a0d!important;padding:20px!important;';
    if (settings.mode === 'cover') root.querySelector('video')?.pause();
  }
  function scan() {
    timer = null;
    applyWatch(); document.querySelectorAll(cards).forEach(applyCard);
  }
  // Fixed window throttle: a busy feed cannot postpone the scan forever.
  function schedule() { if (!timer) timer=setTimeout(scan,80); }
  const observer = new MutationObserver(mutations => {
    if (mutations.some(m => !(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('[data-sloplatch-ui]'))) schedule();
  });
  observer.observe(document.documentElement, {subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','href','src','video-id','is-active']});
  document.addEventListener('yt-navigate-start',()=>{navigating=true;watchHost?.remove();watchHost=null;watchEvidence=null;});
  document.addEventListener('yt-navigate-finish',()=>{navigating=false;schedule();});
  for (const event of ['seeking','ratechange']) document.addEventListener(event, e=>{if(e.target.matches?.('video'))void chrome.runtime.sendMessage({type:'voice-interrupted'}).catch(()=>{});},true);
  document.addEventListener('play',()=>{applyWatch();},true);
  window.addEventListener('popstate',schedule);
  document.addEventListener('visibilitychange',schedule);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if (area !== 'local') return;
    if (changes.settings) settings={...C.defaults,...changes.settings.newValue};
    for (const [key,value] of Object.entries(changes)) if (/^(video|art):/.test(key)) {if (value.newValue) cache[key]=value.newValue;else delete cache[key];}
    schedule();
  });
  chrome.storage.local.get(null).then(all=>{settings={...C.defaults,...all.settings};cache=all;schedule();});
  // Expired negative results are reconsidered while a feed stays open.
  setInterval(()=>{if (!document.hidden) schedule();},30_000);
})();
