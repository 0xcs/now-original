/* Shared, dependency-free detection. No title/description keyword guessing. */
(() => {
  const defaults = {enabled: true, mode: 'cover', homeMode: 'hide', deepCheck: false, thumbnailMode:'off', blocked: [], allowed: []};
  const labels = /^(?:AI:\s*)?(?:Content was made with AI|Made with AI|Altered or synthetic content|Sounds or visuals were altered or fully generated|AI generated or altered|Mit KI erstellt|Veränderte oder synthetische Inhalte|Creado con IA|Hecho con IA|Contenido alterado o sintético|Créé avec l’IA|Créé avec l'IA|Contenu modifié ou synthétique|Criado com IA|Conteúdo alterado ou sintético)[.!]?$/i;
  const normalize = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  function videoId(href) {
    try {
      const u = new URL(href, 'https://www.youtube.com');
      if (u.hostname !== 'www.youtube.com' && u.hostname !== 'youtube.com') return null;
      const id = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/shorts\/([^/]+)/)?.[1];
      return /^[\w-]{11}$/.test(id ?? '') ? id : null;
    } catch { return null; }
  }
  function channel(value) {
    let s = String(value ?? '').trim();
    if (/^https?:/.test(s)) {
      try { const u = new URL(s); if (!['youtube.com','www.youtube.com'].includes(u.hostname)) return ''; s = u.pathname; } catch { return ''; }
    }
    s = s.replace(/^\//, '').replace(/^channel\//, '').replace(/\/$/, '');
    if (/^UC[\w-]{22}$/.test(s)) return s;
    try { s = decodeURIComponent(s); } catch { return ''; }
    return /^@[\p{L}\p{N}_.-]{3,30}$/u.test(s) ? s.toLowerCase() : '';
  }
  function helpLink(href) {
    try { const u = new URL(href); return u.hostname === 'support.google.com' && /^\/youtube\/answer\/15447836\/?$/.test(u.pathname); } catch { return false; }
  }
  const badgeSelector = 'badge-shape, yt-badge-shape, .ytBadgeShapeText, ytd-badge-supported-renderer, ytd-video-attribute-view-model, .ytVideoAttributeViewModelHost';
  const disclosureSelector = '.ytwHowThisWasMadeSectionViewModelHost, ytd-info-panel-content-renderer, ytd-video-attribute-view-model';
  function domEvidence(root) {
    if (!root) return null;
    const excluded = e => !!e.closest('[data-sloplatch-ui], ytd-comments, ytd-comment-thread-renderer');
    for (const e of root.querySelectorAll('[aria-label], [title]')) {
      if (excluded(e) || e.matches('a#video-title, h1, h2, h3')) continue;
      // Only semantic badges / player controls: a video title may literally be "Made with AI".
      if (!e.matches(badgeSelector) && !e.closest(badgeSelector) && !e.closest('#movie_player') && !e.matches('button')) continue;
      if ([e.getAttribute('aria-label'), e.getAttribute('title')].some(s => labels.test(normalize(s)))) return 'YouTube AI disclosure';
    }
    for (const e of root.querySelectorAll(badgeSelector)) {
      if (!excluded(e) && labels.test(normalize(e.textContent))) return 'YouTube AI disclosure';
      if (!excluded(e) && e.matches('.ytBadgeShapeText') && /^(AI|KI|IA|ШІ)$/.test(normalize(e.textContent))) return 'YouTube AI badge';
    }
    for (const e of root.querySelectorAll(disclosureSelector)) {
      if (excluded(e)) continue;
      for (const node of [e, ...e.querySelectorAll('*')]) {
        if (labels.test(normalize(node.textContent))) return 'YouTube AI disclosure';
      }
      if ([...e.querySelectorAll('a[href]')].some(a => helpLink(a.href))) return 'YouTube AI disclosure';
    }
    return null;
  }
  function decide(settings, channels, evidence) {
    if (!settings.enabled) return null;
    if (channels.some(c => settings.allowed.includes(c))) return null;
    if (channels.some(c => settings.blocked.includes(c))) return 'Your channel block rule';
    return evidence || null;
  }
  function ttl(status) { return status === 'disclosed' ? 24 * 3600_000 : status === 'not-detected' ? 5 * 60_000 : 60_000; }
  function freshArt(entry, now=Date.now()) {
    return entry?.revision === 1 && now >= entry.checkedAt &&
      now - entry.checkedAt < (entry.status === 'unknown' ? 10*60_000 : 6*3600_000);
  }
  function fresh(entry, now = Date.now()) { return !!entry && (entry.reason !== 'YouTube disclosure in video metadata' || entry.metadataRevision === 2) && now >= entry.checkedAt && now - entry.checkedAt < ttl(entry.status); }
  // Extract JSON without evaluating any website JavaScript.
  function extract(html, name) {
    const match = new RegExp('(?:var\\s+)?' + name + '\\s*=\\s*(\\{)').exec(html);
    if (!match) return null;
    const start = match.index + match[0].length - 1;
    let depth = 0, quoted = false, escape = false;
    for (let i = start; i < html.length; i++) {
      const c = html[i];
      if (quoted) { if (escape) escape = false; else if (c === '\\') escape = true; else if (c === '"') quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) { try { return JSON.parse(html.slice(start, i+1)); } catch { return null; } }
    }
    return null;
  }
  function structuredEvidence(data) {
    // The title badge and disclosure section can ship independently. Never
    // search the whole response, which includes other videos and UI templates.
    const primary = data?.contents?.twoColumnWatchNextResults?.results?.results?.contents;
    if (Array.isArray(primary)) {
      const badges = primary.find(item => item?.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer.badges;
      if (Array.isArray(badges) && badges.some(badge =>
        labels.test(normalize(badge?.metadataBadgeRenderer?.accessibilityData?.label))
      )) return true;
    }
    const panels = Array.isArray(data?.engagementPanels) ? data.engagementPanels : [];
    for (const panel of panels) {
      const items = panel?.engagementPanelSectionListRenderer?.content?.structuredDescriptionContentRenderer?.items;
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        const section = item?.howThisWasMadeSectionViewModel;
        // Require an actual disclosure heading, not a help URL or hidden text.
        if (labels.test(normalize(section?.bodyHeader?.content))) return true;
      }
    }
    return false;
  }
  function parseWatch(html, expectedId) {
    const player = extract(html, 'ytInitialPlayerResponse');
    const data = extract(html, 'ytInitialData');
    const currentId = data?.currentVideoEndpoint?.watchEndpoint?.videoId;
    if (!data || player?.videoDetails?.videoId !== expectedId || (currentId && currentId !== expectedId) || player?.playabilityStatus?.status !== 'OK') return {status: 'unknown', reason:'Page unavailable or unsupported'};
    return structuredEvidence(data) ? {status:'disclosed', reason:'YouTube disclosure in video metadata', metadataRevision:2} : {status:'not-detected', reason:'No disclosure found; not proof of human content'};
  }
  const artModes = ['cover','hide','frame','mask'];
  globalThis.SlopLatch = {defaults, artModes, labels, normalize, videoId, channel, domEvidence, decide, ttl, fresh, freshArt, extract, structuredEvidence, parseWatch};
})();
