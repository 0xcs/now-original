import {prune,lookup,remember} from './cache.js';
const CACHE='voiceCache';
async function cached(){const entries=prune((await chrome.storage.local.get(CACHE))[CACHE]);await chrome.storage.local.set({[CACHE]:entries});return entries;}
const KEY='voiceCheck';
const popupUrl=chrome.runtime.getURL('popup.html');
const offscreenUrl=chrome.runtime.getURL('voice/offscreen.html');
const busy=s=>['loading','recording','analyzing'].includes(s?.status);
let starting=false, closing=Promise.resolve();
const read=async()=> (await chrome.storage.session.get(KEY))[KEY];
const write=async state=>chrome.storage.session.set({[KEY]:state});
async function close() {
  await chrome.runtime.sendMessage({target:'voice-offscreen',type:'voice-stop'}).catch(()=>{});
  if(await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument();
}
async function stop(reason='Cancelled. Audio discarded.') {
  const state=await read();
  if(busy(state)) await write({...state,status:'cancelled',error:reason});
  closing=close().catch(()=>{});await closing;
}
async function verify(state) {
  const tab=await chrome.tabs.get(state.tabId…12225 tokens truncated…untime.id},()=>{});
  });
  await capture.goto(`chrome-extension://${id}/voice/offscreen.html`);
  await capture.evaluate(()=>window.voiceTest.send('voice-begin'));
  await capture.waitForFunction(()=>window.voiceTest.messages.some(m=>['done','error'].includes(m.status)),{},{timeout:60000});
  const captured=await capture.evaluate(()=>({messages:window.voiceTest.messages,stopped:window.voiceTest.tracks.every(t=>t.readyState==='ended')}));
  assert.equal(captured.messages.at(-1).status,'done',JSON.stringify(captured.messages));
  assert.equal(captured.messages.at(-1).result.windows,3);assert.equal(captured.stopped,true);
  await capture.evaluate(async()=>{await window.voiceTest.audio.close();window.voiceTest.messages=[];window.voiceTest.send('voice-begin');});
  await capture.waitForFunction(()=>window.voiceTest.messages.some(m=>m.status==='recording'),{},{timeout:30000});
  await capture.evaluate(()=>window.voiceTest.send('voice-stop'));
  assert.equal(await capture.evaluate(()=>window.voiceTest.tracks.every(t=>t.readyState==='ended')),true);
  await capture.evaluate(()=>window.voiceTest.audio.close());
  assert.deepEqual(external,[]);
  console.log('Offscreen recording, Opus decode, resampling, inference and cancellation passed with a generated tab-stream fixture (not a real tabCapture grant).');
}finally{await context.close();}
