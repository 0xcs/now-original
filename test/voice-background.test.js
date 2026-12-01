import test from 'node:test';import assert from 'node:assert/strict';import {remember} from '../extension/voice/cache.js';import '../extension/core.js';
test('background reuses local result, force bypasses it, clear removes history',async()=>{
 const videoId='U7946HEEC4U',local={voiceCache:remember([],{videoId,start:0,result:{text:'fixture',windows:3}})},session={};let listener,created=0;
 const storage=obj=>({get:async key=>({[key]:obj[key]}),set:async v=>Object.assign(obj,v),remove:async key=>{delete obj[key];}});
 globalThis.chrome={storage:{local:storage(local),session:storage(session)},runtime:{id:'test',getURL:p=>'chrome-extension://test/'+p,onMessage:{addListener:fn=>listener=fn},sendMessage:async()=>({ok:true})},offscreen:{hasDocument:async()=>false,createDocument:async()=>{created++;},closeDocument:async()=>{}},tabs:{get:async()=>({url:`https://www.youtube.com/watch?v=${videoId}`}),sendMessage:async()=>({playing:true,ad:false,currentTime:0}),onUpdated:{addListener(){}},onRemoved:{addListener(){}}}};
 await import('../extension/voice/background.js');
 const send=message=>new Promise(resolve=>listener(message,{id:'test',url:'chrome-extension://test/popup.html'},resolve));
 assert.equal((await send({type:'voice-start',tabId:1})).ok,true);assert.equal(created,0);assert.equal(session.voiceCheck.cached,true);
 assert.equal((await send({type:'voice-start',tabId:1,force:true})).ok,true);assert.equal(created,1);assert.equal(session.voiceCheck.status,'loading');
 assert.equal((await send({type:'voice-forget'})).ok,true);assert.equal(local.voiceCache,undefined);assert.equal(session.voiceCheck,undefined);
 delete globalThis.chrome;
});
