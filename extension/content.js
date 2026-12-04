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
  let watchId = null, watchHost = null, watchEvidence = null;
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
    if (!settings.enabled || !settings.deepCheck || inFlight.has(id) || C.fresh(cache[`video:${id}`])) return;
    inFlight.add(id);
    chrome.runtime.sendMessage({type:'check',id}).then(result => {
      if (result?.status) {
        const key = `video:${id}`;
        if (!(cache[key]?.status === 'disclosed' && C.fresh(cache[key]) && result.status !== 'disclosed')) cache[key] = result;
      }
    }).catch(()=>{ cache[`video:${id}`] = {status:'unknown',checkedAt:Date.now()}; }).finally(()=>{inFlight.delete(id); schedule();});
  }
  function button(text, fn) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', e => {e.preventDefault();e.stopPropagation();fn();}); return b;
  }
  function panel(id, reason, channelIds, watch = false) {
    const host = document.createElement('div'); host.dataset.sloplatchUi = 'true'; host.className = 'sloplatch-panel';
    const shadow = host.attachShadow({mode:'open'});
    const style = document.createElement('style');
    style.textContent = ':host{display:block;font:13px/1.55 "Segoe UI",system-ui,sans-serif;color:#eeefe5;background:#1c201a;border:1px solid #4c5641;border-left:3px solid #d4ed9a;border-radius:10px;padding:18px;box-sizing:border-box}strong{display:block;color:#d4ed9a;font-size:11px;letter-spacing:.08em;text-transform:uppercase}p{margin:9px 0 14px;color:#dadfd0}button{font:600 12px "Segoe UI",system-ui;border:1px solid #556149;background:transparent;color:#e5e9de;border-radius:7px;padding:8px 12px;margin:4px 6px 0 0;cursor:pointer;transition:background .15s}button:first-of-type{background:#d4ed9a;border-color:#d4ed9a;color:#25301e}button:hover{background:#35402d}button:first-of-type:hover{background:#e0f6b0}button:focus-visible{outline:2px solid #efffc9;outline-offset:3px}@media(prefers-reduced-motion:reduce){button{transition:none}}';
    const title = document.createElement('strong'); title.textContent = 'Now Original';
    const p = document.createElement('p'); p.textContent = reason === 'Your channel block rule'
      ? 'Blocked channel'
      : watch ? 'YouTube labels this as AI content. Watch anyway?' : 'AI-detected content';
    const body = document.createElement('div'); body.className = 'message';
    if (watch) style.textContent += '.message{max-width:460px;text-align:center;margin:auto;padding:28px 18px}strong{font-size:11px;letter-spacing:.16em}p{font-size:clamp(18px,3vw,28px);font-weight:500;letter-spacing:-.5px;line-height:1.3;margin:22px 0}button{padding:12px 18px;font-size:13px}';
    shadow.append(style,body);
    body.append(title,p,button(watch ? 'Watch anyway' : 'Show this video', () => {revealed.add(id); host.remove(); schedule(); if (watch) { const video = (location.pathname.startsWith('/shorts/') ? shortsSurface()?.root : document.querySelector('ytd-watch-flexy'))?.querySelector('video'); void video?.play()?.catch(()=>{}); }}));
    if (watch) body.append(button('YouTube home', () => {location.href='https://www.youtube.com/';}));
    if (channelIds.length) body.append(button('Always allow channel', async () => {
      const latest = (await chrome.storage.local.get('settings')).settings || C.defaults;
      await chrome.storage.local.set({settings:{...C.defaults,...latest, allowed:[...new Set([...(latest.allowed || []), ...channelIds])]}});
    }));
    return host;
  }
  function clearCard(card, state) { card.classList.remove('sloplatch-covered','sloplatch-hidden'); state?.panel?.remove(); if (state) state.panel = null; }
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
    const reason = C.decide(settings,channels,live || cachedReason(id));
    const mode = location.pathname === '/' ? settings.homeMode : settings.mode;
    const signature = JSON.stringify([reason,mode,channels,revealed.has(id)]);
    if (state.signature !== signature || (state.panel && !state.panel.isConnected)) {
      clearCard(card,state); state.signature = signature;
      if (reason && !revealed.has(id)) {
        if (mode === 'hide') card.classList.add('sloplatch-hidden');
        else {
          state.panel = panel(id,reason,channels); card.append(state.panel);
          card.classList.toggle('sloplatch-covered',mode === 'cover');
        }
      }
    }
    if (visible.has(card) && !reason && !revealed.has(id) && !channels.some(c=>settings.allowed.includes(c))) request(id);
  }
  function applyWatch() {
    const id = C.videoId(location.href);
    if (id !== watchId) {watchHost?.remove();watchHost=null;watchId=id;watchEvidence=null;}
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
    if (!reason || revealed.has(id)) {watchHost?.remove();watchHost=null;if (!revealed.has(id) && !channels.some(c=>settings.allowed.includes(c))) request(id); return;}
    if (!watchHost?.isConnected || watchHost.parentElement !== container) {watchHost?.remove();watchHost=panel(id,reason,channels,true);container.prepend(watchHost);}
    const cover = settings.mode === 'cover';
    watchHost.toggleAttribute('data-watch-cover', cover);
    watchHost.style.cssText = cover
      ? 'position:absolute!important;inset:0;z-index:1000;margin:0;overflow:auto;background:#1c201a!important;padding:24px!important;box-sizing:border-box!important;border-radius:12px;display:flex!important;align-items:center;justify-content:center;'
      : 'position:relative;z-index:1000;background:#1c201a!important;padding:20px!important;';
    if (settings.mode === 'cover') root.querySelector('video')?.pause();
  }
  function scan() {
    timer = null;
    document.querySelectorAll(cards).forEach(applyCard); applyWatch();
  }
  // Fixed window throttle: a busy feed cannot postpone the scan forever.
  function schedule() { if (!timer) timer=setTimeout(scan,80); }
  const observer = new MutationObserver(mutations => {
    if (mutations.some(m => !(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('[data-sloplatch-ui]'))) schedule();
  });
  observer.observe(document.documentElement, {subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','href','video-id','is-active']});
  document.addEventListener('yt-navigate-start',()=>{navigating=true;watchHost?.remove();watchHost=null;watchEvidence=null;});
  document.addEventListener('yt-navigate-finish',()=>{navigating=false;schedule();});
  for (const event of ['seeking','ratechange']) document.addEventListener(event, e=>{if(e.target.matches?.('video'))void chrome.runtime.sendMessage({type:'voice-interrupted'}).catch(()=>{});},true);
  document.addEventListener('play',()=>{applyWatch();},true);
  window.addEventListener('popstate',schedule);
  chrome.storage.onChanged.addListener((changes,area)=>{
    if (area !== 'local') return;
    if (changes.settings) settings={...C.defaults,...changes.settings.newValue};
    for (const [key,value] of Object.entries(changes)) if (key.startsWith('video:')) {if (value.newValue) cache[key]=value.newValue;else delete cache[key];}
    schedule();
  });
  chrome.storage.local.get(null).then(all=>{settings={...C.defaults,...all.settings};cache=all;schedule();});
  // Expired negative results are reconsidered while a feed stays open.
  setInterval(()=>{if (!document.hidden) schedule();},30_000);
})();
