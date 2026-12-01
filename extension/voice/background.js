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
  const tab=await chrome.tabs.get(state.tabId);
  if(globalThis.SlopLatch.videoId(tab.url)!==state.videoId) throw Error('Video changed. Check cancelled.');
  const context=await chrome.tabs.sendMessage(state.tabId,{type:'voice-context'});
  if(!context?.playing || context.ad) throw Error('Play a speech segment after any ad, then try again.');
  return context;
}
async function start(tabId,force=false) {
  if(starting)throw Error('A check is starting.');starting=true;
  try {
    await closing;
    const old=await read();
    if(busy(old) && Date.now()-old.createdAt<95000)throw Error('A local check is already running.');
    if(await chrome.offscreen.hasDocument())await close();
    const tab=await chrome.tabs.get(tabId);
    if(!tab.url?.startsWith('https://www.youtube.com/'))throw Error('Open a YouTube video first.');
    const videoId=globalThis.SlopLatch.videoId(tab.url);if(!videoId)throw Error('Open a watch video or Short first.');
    const state={token:crypto.randomUUID(),tabId,videoId,status:'loading',createdAt:Date.now()};
    const context=await verify(state);
    if(!Number.isFinite(context.currentTime))throw Error('Could not read playback position. Reload YouTube.');
    const hit=!force && lookup(await cached(),videoId,context.currentTime);
    if(hit){await write({...state,status:'done',cached:true,sampleStart:hit.start,checkedAt:hit.checkedAt,result:hit.result});return {ok:true};}
    await write(state);
    await chrome.offscreen.createDocument({url:'voice/offscreen.html',reasons:['USER_MEDIA','AUDIO_PLAYBACK'],justification:'Analyze twelve seconds of the user-selected YouTube tab locally and preserve playback.'});
    const current=await read();
    if(current?.token!==state.token || !busy(current)){await close();throw Error('Check cancelled.');}
    await chrome.runtime.sendMessage({target:'voice-offscreen',type:'voice-begin',token:state.token});
    return {ok:true};
  }catch(error){
    const state=await read();
    if(state?.status==='loading' && !oldBusyGuard(error)) {await write({...state,status:'error',error:error.message});await close().catch(()=>{});}
    throw error;
  }finally{starting=false;}
}
function oldBusyGuard(error){return /already running/.test(error.message);}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id)return;
  let task;
  if(sender.url===popupUrl && !sender.tab) {
    if(message.type==='voice-start')task=start(message.tabId,message.force===true);
    if(message.type==='voice-cancel')task=stop().then(()=>({ok:true}));
    if(message.type==='voice-forget')task=stop().then(async()=>{await chrome.storage.local.remove(CACHE);await chrome.storage.session.remove(KEY);return {ok:true};});
  }
  if(sender.tab && message.type==='voice-interrupted')task=(async()=>{const state=await read();if(state?.status==='recording' && state.tabId===sender.tab.id)await stop('Playback changed during capture. Result discarded.');return {ok:true};})();
  if(sender.url===offscreenUrl && message.type==='voice-stream')task=(async()=>{
    const state=await read();if(!busy(state)||state.token!==message.token)throw Error('Check expired.');
    const context=await verify(state);
    await write({...state,sampleStart:context.currentTime});
    return {streamId:await chrome.tabCapture.getMediaStreamId({targetTabId:state.tabId})};
  })();
  if(sender.url===offscreenUrl && message.type==='voice-progress')task=(async()=>{
    const state=await read();if(!busy(state)||state.token!==message.token)return {ok:false};
    if(!['recording','analyzing','done','error'].includes(message.status))return {ok:false};
    if(message.status==='analyzing') {
      const context=await verify(state).catch(()=>null);
      const elapsed=context?.currentTime-state.sampleStart;
      if(!context || !Number.isFinite(elapsed) || elapsed<8 || elapsed>16){await stop('Playback interrupted. Result discarded; try again.');return {ok:false};}
    }
    if(message.status==='done') {
      const tab=await chrome.tabs.get(state.tabId).catch(()=>null);
      if(globalThis.SlopLatch.videoId(tab?.url)!==state.videoId){await stop('Video changed. Result discarded.');return {ok:false};}
    }
    if(message.status==='done' && Number.isFinite(state.sampleStart)) {
      await chrome.storage.local.set({[CACHE]:remember(await cached(),{videoId:state.videoId,start:state.sampleStart,result:message.result})});
    }
    await write({...state,status:message.status,checkedAt:Date.now(),startedAt:message.startedAt,result:message.result,error:message.error});
    if(['done','error'].includes(message.status)) {
      // Let the offscreen sender finish its message before destroying it.
      closing=new Promise(resolve=>setTimeout(resolve,100)).then(close).catch(()=>{});
    }
    return {ok:true};
  })();
  if(task){task.then(respond,e=>respond({ok:false,error:e.message}));return true;}
});
chrome.tabs.onRemoved.addListener(async tabId=>{const s=await read();if(busy(s)&&s.tabId===tabId)await stop('Tab closed. Audio discarded.');});
chrome.tabs.onUpdated.addListener(async(tabId,change)=>{
  if(!change.url && change.status!=='loading')return;
  const s=await read();if(!busy(s)||s.tabId!==tabId)return;
  if(change.status==='loading'||(change.url&&globalThis.SlopLatch.videoId(change.url)!==s.videoId))await stop('Video navigated. Audio discarded.');
});
