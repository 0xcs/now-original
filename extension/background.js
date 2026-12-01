import './core.js';
import './voice/background.js';
const C = globalThis.SlopLatch;
const pending = new Map();
let active = false;
const queue = [];
let cooldownUntil = 0;
async function drain() {
  if (active) return;
  active = true;
  while (queue.length) {
    const {id, resolve} = queue.shift();
    let result;
    try {
      const {settings = C.defaults} = await chrome.storage.local.get('settings');
      if (!settings.enabled || !settings.deepCheck || Date.now() < cooldownUntil) throw new Error('Checks paused');
      const response = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, {credentials:'omit', redirect:'error', signal:AbortSignal.timeout(8000)});
      if ([429,403].includes(response.status)) cooldownUntil = Date.now() + 5 * 60_000;
      if (!response.ok) throw new Error('YouTube unavailable');
      result = C.parseWatch(await response.text(), id);
    } catch { result = {status:'unknown', reason:'Check unavailable; video left visible'}; }
    result.checkedAt = Date.now();
    // A live-tab disclosure always outranks a missing signed-out label.
    const key = `video:${id}`;
    try {
      const old = (await chrome.storage.local.get(key))[key];
      if (old?.status === 'disclosed' && C.fresh(old) && result.status !== 'disclosed') result = old;
      await chrome.storage.local.set({[key]: result});
    } catch { /* A full/unavailable store must not strand the queue. */ }
    resolve(result); pending.delete(id);
    await new Promise(r => setTimeout(r, 800));
  }
  active = false;
}
async function check(id) {
  const key = `video:${id}`;
  const stored = (await chrome.storage.local.get(key))[key];
  if (C.fresh(stored)) return stored;
  if (pending.has(id)) return pending.get(id);
  if (queue.length >= 30) return {status:'unknown', reason:'Check queue full', checkedAt:Date.now()};
  const promise = new Promise(resolve => queue.push({id,resolve}));
  pending.set(id,promise); void drain(); return promise;
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith('https://www.youtube.com/') || !/^[\w-]{11}$/.test(message?.id ?? '')) return;
  if (message.type === 'check') { check(message.id).then(respond, () => respond({status:'unknown', checkedAt:Date.now()})); return true; }
});
// Bounded history: no titles, descriptions, audio, or browsing URLs are stored.
async function prune() {
  const all = await chrome.storage.local.get(null);
  const entries = Object.entries(all).filter(([k]) => k.startsWith('video:')).sort((a,b) => b[1].checkedAt-a[1].checkedAt);
  const remove = entries.filter(([,v],i) => i >= 1500 || !C.fresh(v)).map(([k])=>k);
  if (remove.length) await chrome.storage.local.remove(remove);
}
chrome.runtime.onStartup.addListener(()=>{void prune().catch(()=>{});});
let writes=0;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && Object.keys(changes).some(k=>k.startsWith('video:')) && ++writes>=50) {writes=0;void prune().catch(()=>{});}
});
