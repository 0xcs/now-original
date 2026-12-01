import {chromium} from '@playwright/test';import path from 'node:path';import fs from 'node:fs/promises';
const browser=await chromium.launchPersistentContext(path.resolve('.research/voice-evaluation-profile'),{executablePath:'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',headless:true,args:[`--disable-extensions-except=${path.resolve('extension')}`,`--load-extension=${path.resolve('extension')}`,'--autoplay-policy=no-user-gesture-required']});
try{
const sw=browser.serviceWorkers()[0]||await browser.waitForEvent('serviceworker');const ext=new URL(sw.url()).hostname;
const page=await browser.newPage();await page.goto('https://www.youtube.com/watch?v=U7946HEEC4U',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.querySelector('video')?.readyState>=2,{},{timeout:30000});
const sample=await page.evaluate(async()=>{
 const video=document.querySelector('video');if(document.querySelector('.ad-showing'))throw Error('Ad is playing; refusing sample.');
 video.pause();video.currentTime=0;video.playbackRate=1;await new Promise(r=>video.addEventListener('seeked',r,{once:true}));
 const stream=video.captureStream();if(!stream.getAudioTracks().length)throw Error('No audio track');
 const audio=new MediaStream(stream.getAudioTracks());const recorder=new MediaRecorder(audio,{mimeType:'audio/webm;codecs=opus'});const chunks=[];recorder.ondataavailable=e=>chunks.push(e.data);
 const done=new Promise(r=>recorder.onstop=r);const start=video.currentTime;recorder.start();await video.play();await new Promise(r=>setTimeout(r,10200));recorder.stop();await done;const end=video.currentTime;video.pause();stream.getTracks().forEach(t=>t.stop());
 const ctx=new AudioContext();const decoded=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer());await ctx.close();const offline=new OfflineAudioContext(1,160000,16000);const src=offline.createBufferSource();src.buffer=decoded;src.connect(offline.destination);src.start();const pcm=(await offline.startRendering()).getChannelData(0);
 return {start,end,duration:decoded.duration,title:document.title,pcm:Array.from(pcm)};
});
console.log('Captured',JSON.stringify({...sample,pcm:sample.pcm.length}));
const inference=await browser.newPage();await inference.goto(`chrome-extension://${ext}/popup.html`);
const result=await inference.evaluate(pcm=>new Promise((resolve,reject)=>{const w=new Worker('voice/worker.js',{type:'module'});w.onerror=e=>reject(Error(e.message));w.onmessage=({data})=>{if(data.type==='error')reject(Error(data.error));if(data.type==='ready'){const windows=new Float32Array(192000);for(const [i,start] of [0,48000,96000].entries())windows.set(pcm.slice(start,start+64000),i*64000);w.postMessage({type:'analyze',pcm:windows.buffer},[windows.buffer]);}if(data.type==='result'){w.terminate();resolve(data.result);}};w.postMessage({type:'load'});}),sample.pcm);
const report={videoId:'U7946HEEC4U',label:'User identifies opening male voice as synthetic; provenance not independently verified',start:sample.start,end:sample.end,recordedDuration:sample.duration,windowsSeconds:[[0,4],[3,7],[6,10]],result};await fs.writeFile('.research/voice-evaluation.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
