import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
await fs.mkdir('.research/browser-tests',{recursive:true});
const context=await chromium.launchPersistentContext(path.resolve('.research/browser-tests/profile'),{
  ...(process.env.SLOPLATCH_BROWSER?{executablePath:process.env.SLOPLATCH_BROWSER}:{channel:'chromium'}),headless:true,
  args:[`--disable-extensions-except=${path.resolve('extension')}`,`--load-extension=${path.resolve('extension')}`]
});
try{
  const sw=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const id=new URL(sw.url()).hostname;
  const page=await context.newPage();
  const external=[];context.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`chrome-extension://${id}/popup.html`);
  await page.getByRole('heading',{name:'Local voice check Experimental'}).waitFor();
  await page.screenshot({path:'.research/browser-tests/popup.png',fullPage:true});
  // Same packaged module worker and WASM backend as the offscreen capture path.
  const result=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const worker=new Worker('voice/worker.js',{type:'module'});
    const timer=setTimeout(()=>{worker.terminate();reject(Error('Worker timed out'));},60000);
    worker.onerror=e=>{clearTimeout(timer);worker.terminate();reject(Error(e.message));};
    worker.onmessage=({data})=>{
      if(data.type==='error'){clearTimeout(timer);worker.terminate();reject(Error(data.error));}
      if(data.type==='ready'){
        // Synthetic test signal, not a speech-accuracy benchmark.
        const pcm=Float32Array.from({length:192000},(_,i)=>.2*Math.sin(2*Math.PI*170*i/16000)+.07*Math.sin(2*Math.PI*310*i/16000));
        worker.postMessage({type:'analyze',pcm:pcm.buffer},[pcm.buffer]);
      }
      if(data.type==='result'){clearTimeout(timer);worker.terminate();resolve(data.result);}
    };worker.postMessage({type:'load'});
  }));
  assert.equal(result.windows,3);assert.equal(result.scores.length,3);assert.ok(result.scores.every(Number.isFinite));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('Packaged extension popup and 3-window WASM inference passed; zero external network requests.');
  console.log(JSON.stringify({model:result.model,windows:result.windows,finiteScores:true}));
  const capture=await context.newPage();
  await capture.addInitScript(()=>{
    const t=window.voiceTest={messages:[],tracks:[]};
    chrome.runtime.onMessage.addListener=fn=>{t.listener=fn;};
    chrome.runtime.sendMessage=async message=>{
      if(message.type==='voice-stream')return {streamId:'test-stream'};
      t.messages.push(message);return {ok:true};
    };
    navigator.mediaDevices.getUserMedia=async constraints=>{
      if(constraints.video!==false || constraints.audio.mandatory.chromeMediaSource!=='tab')throw Error('Unexpected capture constraints');
      const audio=t.audio=new AudioContext();await audio.resume();
      const osc=audio.createOscillator();osc.frequency.value=170;
      const gain=audio.createGain();gain.gain.value=.2;
      const sink=audio.createMediaStreamDestination();osc.connect(gain);gain.connect(sink);osc.start();
      t.tracks=sink.stream.getTracks();return sink.stream;
    };
    t.send=type=>t.listener({target:'voice-offscreen',type,token:'test'}, {id:chrome.runtime.id},()=>{});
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
