import * as ort from '../vendor/ort.wasm.bundle.min.mjs';
import {THUMB_MODEL, SIDE, normalizePixels, suspectArtwork} from './model.js';

// Manifest V3 workers need the bundled loader, without dynamic imports.
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = {wasm:chrome.runtime.getURL('vendor/ort-wasm-simd-threaded.wasm')};
let session, idleTimer, current;
async function load() {
  if (session) return session;
  const bytes = await (await fetch(chrome.runtime.getURL('models/'+THUMB_MODEL.file))).arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  const hash = [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
  if (hash !== THUMB_MODEL.sha256) throw Error('Thumbnail model failed the integrity check');
  session = await ort.InferenceSession.create(bytes,{executionProviders:['wasm']});
  return session;
}
async function thumbnail(id) {
  // Fixed public artwork only. Never follow arbitrary URLs from the page.
  const url=`https://i.ytimg.com/vi/${id}/`;
  const options={credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(8000)};
  let response = await fetch(url+'maxresdefault.jpg',options);
  // Some older uploads only have the 640px thumbnail. Never retry a denial.
  if(response.status===404 && await enabled()) response=await fetch(url+'sddefault.jpg',options);
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/jpeg')) throw Error('Thumbnail unavailable');
  const blob = await response.blob();
  if (blob.size > 5*1024*1024) throw Error('Thumbnail too large');
  return createImageBitmap(blob);
}
async function enabled() {
  const {settings} = await chrome.storage.local.get('settings');
  return settings?.enabled && globalThis.SlopLatch.artModes.includes(settings.thumbnailMode);
}
async function classify(id) {
  const bitmap = await thumbnail(id);
  try {
    if (bitmap.width < 640 || bitmap.height < SIDE || bitmap.width > 4096 || bitmap.height > 4096) throw Error('Unsupported dimensions');
    const model = await load();
    const ctx = new OffscreenCanvas(SIDE,SIDE).getContext('2d',{willReadFrequently:true});
    return await suspectArtwork(async (position,wide) => {
      // Yield between inferences for other extension work and opt-out.
      if (!await enabled()) throw Error('Thumbnail check disabled');
      const size = Math.min(bitmap.height,bitmap.width*9/16) * (wide ? 1 : SIDE/440);
      ctx.drawImage(bitmap,(bitmap.width-size)*position,(bitmap.height-size)/2,size,size,0,0,SIDE,SIDE);
      const pixels = ctx.getImageData(0,0,SIDE,SIDE).data;
      const input = new ort.Tensor('float32',normalizePixels(pixels),[1,3,SIDE,SIDE]);
      let output;
      try {
        output = (await model.run({pixel_values:input})).logit;
        const value = output.data[0];
        if (!Number.isFinite(value)) throw Error('Invalid thumbnail prediction');
        return 1/(1+Math.exp(-value));
      } finally { input.dispose(); output?.dispose(); }
    }, bitmap.width<960);
  } finally { bitmap.close(); }
}
async function check(id) {
  const key = 'art:'+id;
  const old = (await chrome.storage.local.get(key))[key];
  if (globalThis.SlopLatch.freshArt(old)) return old;
  if (!await enabled()) return null;
  clearTimeout(idleTimer);
  let status;
  try { status = await classify(id) ? 'suspected' : 'clear'; }
  catch { status = 'unknown'; }
  finally {
    idleTimer = setTimeout(()=>{void session?.release();session=undefined;},20000);
  }
  if (!await enabled()) return null;
  const entry = {status,checkedAt:Date.now(),revision:1};
  await chrome.storage.local.set({[key]:entry}).catch(()=>{});
  return entry;
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if (message?.type !== 'check-art' || sender.id !== chrome.runtime.id ||
      !sender.url?.startsWith('https://www.youtube.com/') || new URL(sender.url).pathname !== '/' ||
      !/^[\w-]{11}$/.test(message.id)) return;
  if (current && current.id !== message.id) { respond({busy:true}); return; }
  if (!current) current = {id:message.id,job:check(message.id).finally(()=>{current=null;})};
  current.job.then(respond,()=>respond(null));
  return true;
});
