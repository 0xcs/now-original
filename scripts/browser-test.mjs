import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
await fs.mkdir('.research/browser-tests',{recursive:true});
// A fresh temporary profile prevents Brave from restoring an earlier test tab.
const context=await chromium.launchPersistentContext('',{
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
  await page.locator('#version:not(:empty)').waitFor({state:'attached'});
  await page.evaluate(()=>document.fonts.ready);
  async function snapshot(name) {
    const box=await page.locator('body').boundingBox();
    assert.ok(box.width===420 && box.height<=600,JSON.stringify(box));
    assert.equal(await page.evaluate(()=>document.body.scrollWidth),420);
    await page.locator('body').screenshot({path:'.research/browser-tests/'+name+'.png',animations:'disabled'});
  }
  await snapshot('popup');
  const thumbnail=page.getByRole('combobox',{name:'Filter AI thumbnails on YouTube Home'});
  assert.equal(await thumbnail.inputValue(),'off');
  assert.match(await page.locator('#art-help').innerText(),/AI-generated artwork/);
  await page.locator('#enabled').uncheck();
  assert.equal(await page.locator('#protection').textContent(),'Protection off');
  await page.locator('#enabled').check();
  await page.selectOption('#homeMode','cover');
  await page.selectOption('#thumbnailMode','frame');
  await snapshot('frame-option');
  await page.check('#deepCheck');
  await page.click('#theme');
  await page.click('#tab-channels');
  await page.fill('#allowed','@FavoriteCreator');
  await page.fill('#blocked','@blocks');
  await page.click('#save');
  await page.getByText('Channel rules saved').waitFor();
  await snapshot('channels');
  await page.reload();
  await page.locator('#deepCheck:checked').waitFor();
  assert.equal(await page.locator('#thumbnailMode').inputValue(),'frame');
  assert.equal(await page.locator('#homeMode').inputValue(),'cover');
  assert.ok(await page.locator('body.light').count());
  await snapshot('light');
  await page.click('#settings');await snapshot('settings');await page.click('#back');
  await page.click('#theme');
  await page.click('#tab-channels');
  assert.equal(await page.locator('#allowed').inputValue(),'@favoritecreator');
  await page.keyboard.press('ArrowLeft');
  await page.getByRole('heading',{name:'Local voice check'}).waitFor();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'tab-voice');
  await page.locator('#tab-voice').blur();
  await snapshot('voice');
  await page.evaluate(()=>chrome.storage.session.set({voiceCheck:{status:'recording',startedAt:Date.now()-6000}}));
  await page.locator('#voice-cancel:visible').waitFor();
  await snapshot('recording');
  await page.evaluate(()=>chrome.storage.session.remove('voiceCheck'));
  await page.evaluate(()=>chrome.storage.local.remove('settings'));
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
  assert.equal(result.windows,0);assert.equal(result.verdict,'inconclusive');assert.ok(result.speechSeconds<2);
  await page.evaluate(result=>chrome.storage.session.set({voiceCheck:{status:'done',sampleStart:0,checkedAt:Date.now(),result}}),result);
  await page.locator('#voice-recheck:visible').waitFor();
  await snapshot('voice-result');
  await page.evaluate(()=>chrome.storage.session.remove('voiceCheck'));
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('Popup controls, theme, saved rules, voice progress and non-speech rejection passed offline.');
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
  assert.equal(captured.messages.at(-1).result.verdict,'inconclusive');assert.equal(captured.stopped,true);
  await capture.evaluate(async()=>{await window.voiceTest.audio.close();window.voiceTest.messages=[];window.voiceTest.send('voice-begin');});
  await capture.waitForFunction(()=>window.voiceTest.messages.some(m=>m.status==='recording'),{},{timeout:30000});
  await capture.evaluate(()=>window.voiceTest.send('voice-stop'));
  assert.equal(await capture.evaluate(()=>window.voiceTest.tracks.every(t=>t.readyState==='ended')),true);
  await capture.evaluate(()=>window.voiceTest.audio.close());
  assert.deepEqual(external,[]);
  console.log('Offscreen recording, Opus decode, resampling, inference and cancellation passed with a generated tab-stream fixture (not a real tabCapture grant).');
  // Exercise the packaged service-worker model offline. Supply a generated
  // JPEG in place of the thumbnail and a single local fixture at the Home URL.
  const home=await context.newPage();
  await home.route('**/*',route=>route.request().url()==='https://www.youtube.com/'
    ? route.fulfill({contentType:'text/html',body:'<ytd-rich-item-renderer style="display:block"><a href="/watch?v=abcdefghijk">Card</a></ytd-rich-item-renderer><ytd-rich-item-renderer style="display:block"><a href="/watch?v=abc123def45">Fallback</a></ytd-rich-item-renderer>'})
    : route.abort());
  const background=context.serviceWorkers()[0];
  await background.evaluate(async()=>{
    const canvas=new OffscreenCanvas(800,450);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='blue';ctx.fillRect(0,0,800,450);
    const jpg=await canvas.convertToBlob({type:'image/jpeg'});
    const original=globalThis.fetch;
    globalThis.artTest=[];
    globalThis.fetch=async(url,options)=>{
      if(String(url).startsWith('chrome-extension://'))return original(url,options);
      artTest.push([String(url),options?.credentials,options?.redirect]);
      if(String(url).endsWith('/abc123def45/maxresdefault.jpg'))return new Response(null,{status:404});
      return new Response(jpg);
    };
    await chrome.storage.local.remove('art:abcdefghijk');
    await chrome.storage.local.set({settings:{...globalThis.SlopLatch.defaults,thumbnailMode:'cover'}});
  });
  await home.goto('https://www.youtube.com/');
  await background.evaluate(async()=>{
    const start=Date.now();
    while(!(await chrome.storage.local.get('art:abc123def45'))['art:abc123def45']) {
      if(Date.now()-start>30000) throw Error('Timed out waiting for thumbnail prediction: '+JSON.stringify(globalThis.artTest));
      await new Promise(resolve=>setTimeout(resolve,100));
    }
  });
  const art=await background.evaluate(async()=>{
    const keys=['art:abcdefghijk','art:abc123def45'];
    const entries=await chrome.storage.local.get(keys);
    await chrome.storage.local.remove(['settings',...keys]);
    return {statuses:keys.map(k=>entries[k]?.status),requests:globalThis.artTest};
  });
  assert.ok(art.statuses.every(s=>['clear','suspected'].includes(s)),JSON.stringify(art));
  assert.deepEqual(art.requests,['abcdefghijk/maxresdefault','abc123def45/maxresdefault','abc123def45/sddefault'].map(path=>['https://i.ytimg.com/vi/'+path+'.jpg','omit','error']));
  console.log('Thumbnail inference passed with a generated JPEG and a simulated Home card.');
  // A local response simulates YouTube's middle frame, followed by a missing frame.
  const frames=[];
  await home.route('https://i.ytimg.com/vi/*/hq2.jpg',async route=>{
    const request=route.request();
    frames.push({url:request.url(),cookie:request.headers().cookie,referer:request.headers().referer});
    if(request.url().includes('abc123def45'))return route.abort();
    return route.fulfill({contentType:'image/svg+xml',headers:{'Access-Control-Allow-Origin':'*'},body:'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="100%" height="100%" fill="blue"/></svg>'});
  });
  await home.evaluate(()=>{
    for(const link of document.querySelectorAll('a')){
      link.id='thumbnail'; link.style.cssText='position:relative;width:320px;height:180px;display:block';
      link.innerHTML='<img width="320" height="180" alt="Artwork"><span>Duration</span>';
    }
  });
  await background.evaluate(()=>chrome.storage.local.set({
    settings:{...globalThis.SlopLatch.defaults,thumbnailMode:'frame'},
    'art:abcdefghijk':{status:'suspected',revision:1,checkedAt:Date.now()},
    'art:abc123def45':{status:'suspected',revision:1,checkedAt:Date.now()}
  }));
  await home.locator('.sloplatch-art img').waitFor({timeout:6000});
  await home.getByText('Thumbnail hidden',{exact:true}).waitFor({timeout:6000});
  assert.equal(frames.length,2);
  assert.ok(frames.every(entry=>!entry.cookie&&!entry.referer));
  assert.equal(await home.evaluate(()=>document.elementFromPoint(40,80).closest('a').search),'?v=abcdefghijk');
  await background.evaluate(()=>chrome.storage.local.set({settings:{...globalThis.SlopLatch.defaults,thumbnailMode:'mask'}}));
  await home.locator('.sloplatch-art img').waitFor({state:'detached'});
  assert.equal(await home.getByText('Thumbnail hidden',{exact:true}).count(),2);
  assert.equal(frames.length,2);
  await background.evaluate(()=>chrome.storage.local.set({settings:globalThis.SlopLatch.defaults}));
  await home.locator('.sloplatch-art').first().waitFor({state:'detached'});
  assert.equal(await home.locator('.sloplatch-original').count(),0);
  console.log('Frame replacement, missing-frame fallback, click-through and restoration passed.');
}finally{await context.close();}
