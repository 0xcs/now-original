// Capture the actual popup and playback warning inside a 1280 x 800 presentation.
// No browsing history, personal accounts, customer data or remote assets.
import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
const dir=path.resolve('extension');
const out=path.resolve('dist/store-screenshots');
await fs.mkdir(out,{recursive:true});
const ctx=await chromium.launchPersistentContext('',{
  ...(process.env.SLOPLATCH_BROWSER?{executablePath:process.env.SLOPLATCH_BROWSER}:{channel:'chromium'}),
  offline:true,headless:true,viewport:{width:1280,height:800},deviceScaleFactor:1,
  args:['--disable-lcd-text','--disable-extensions-except='+dir,'--load-extension='+dir]
});
const slides=[
  ['01-filters','Filters','Filter AI-labeled','videos.','Hide them on YouTube Home or decide what to watch when you open a video.'],
  ['02-thumbnails','Thumbnail controls','Keep the video.','Swap the art.','Replace suspected AI artwork with a video frame, hide the thumbnail, or hide the video.'],
  ['03-voice','Voice check','Check a voice','on your device.','Check 12 seconds of English speech for signs of a synthetic voice. No microphone or uploads.'],
  ['04-channels','Channel rules','Your feed,','your rules.','Always allow favorite channels or block the ones you don’t want to see.'],
  ['05-watch','Videos & Shorts','Opened a link?','You still decide.','Pause AI-labeled videos and Shorts. Watch anyway or return to YouTube Home.']
];
// Run the packaged content script on an offline Shorts fixture. Capture just
// the actual player cover, so no video or creator appears in the store image.
async function captureWarning() {
  const player=await ctx.newPage();
  const url='https://www.youtube.com/shorts/abcdefghijk';
  await player.route('**/*',route=>route.request().url()===url
    ? route.fulfill({contentType:'text/html',body:`<!doctype html>
      <ytd-shorts><ytd-reel-video-renderer is-active>
        <div id="player-container" style="width:420px;height:584px;transform:scale(1.15);transform-origin:top left">
          <div id="shorts-player"><video></video></div>
          <yt-badge-shape>Made with AI</yt-badge-shape>
        </div>
      </ytd-reel-video-renderer></ytd-shorts>`})
    : route.abort());
  await player.goto(url);
  const cover=player.locator('[data-watch-cover]');
  await cover.getByRole('button',{name:'Watch anyway'}).waitFor({timeout:5000});
  const png=await cover.screenshot();
  await cover.getByRole('button',{name:'Watch anyway'}).click();
  await cover.waitFor({state:'detached',timeout:3000});
  await player.close();
  return 'data:image/png;base64,'+png.toString('base64');
}

try{
  const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker');
  const url='chrome-extension://'+new URL(sw.url()).hostname+'/popup.html';
  for(const [i,slide] of slides.entries()){
    const page=await ctx.newPage();
    await sw.evaluate(async i=>chrome.storage.local.set({settings:{...globalThis.SlopLatch.defaults,deepCheck:i<=1,homeMode:i===1?'frame':'hide',thumbnailMode:i===1?'frame':'off'}}),i);
    await page.goto(url);
    await page.locator('#version:not(:empty)').waitFor({state:'attached'});
    await page.evaluate(()=>document.fonts.ready);
    if(await page.locator('body.light').count()!==i%2)await page.click('#theme');
    if(i===2)await page.click('#tab-voice');
    if(i===3)await page.click('#tab-channels');
    await page.mouse.move(1000,750);
    assert.ok((await page.locator('body').boundingBox()).height<=600);
    const warning=slide[0]==='05-watch' ? await captureWarning() : null;
    await page.evaluate(async ([i,slide,warning])=>{
      const original=document.body;
      const wrapper=document.createElement('div');
      wrapper.id='capture';
      wrapper.append(...original.childNodes);
      original.append(wrapper);
      const light=i%2;
      const ink=light?'#300711':'#fff6f8';
      const accent=light?'#ba1c3d':'#ff8395';
      const paper=light?'#fff8f9':'#0c070a';
      const stops=light
        ? '#f8c8d0 85%,#ef94a5 96%,#e45f79 99%,#fffafa 100%,#fbbac5 101%,#ffe3e9 105%,#fff8f9 115%'
        : '#070406 85%,#300b16 94%,#822739 98%,#bd3a52 99.4%,#ffdce2 100%,#bd3a52 100.8%,#601b29 104%,#300b16 112%,#0c070a 131%';
      const sky='radial-gradient(circle 1900px at 843px 2555px,'+stops+')';
      const brand=document.querySelector('.logo').cloneNode(true);
      brand.style.cssText='position:absolute;top:72px;left:84px;transform-origin:top left;transform:scale(1.3)';
      brand.querySelector('h1').style.color=ink;
      original.append(brand);
      const title=document.createElement('div');
      title.style.cssText='position:absolute;left:84px;top:225px;width:638px;line-height:1.035;font-weight:680;letter-spacing:-3.8px;font-size:76px;color:'+ink;
      const line2=document.createElement('div');line2.textContent=slide[3];line2.style.color=accent;
      title.append(slide[2],line2);original.append(title);
      const text=document.createElement('div');
      text.style.cssText='position:absolute;left:87px;top:417px;font-size:26px;line-height:1.42;letter-spacing:-.55px;width:547px;color:'+(light?'#704e5a':'#e5cdd3');
      text.textContent=slide[4];original.append(text);
      const tag=document.createElement('div');
      tag.style.cssText='position:absolute;left:87px;top:576px;color:'+accent+';font-size:17px;font-weight:600;letter-spacing:1.5px';
      tag.textContent='0'+(i+1)+'   /   '+slide[1].toUpperCase();original.append(tag);
      original.style.cssText='position:relative;width:1280px;height:800px;overflow:hidden;background:'+sky+' '+paper+';isolation:isolate';
      wrapper.style.cssText='position:absolute;right:105px;top:50%;width:420px;transform:translateY(-50%) scale(1.15);border-radius:18px;background:var(--paper);overflow:hidden;box-shadow:0 28px 80px #24071145,0 0 0 1px '+(light?'#a8395633':'#fba8b952');
      if(warning) {
        // The player is already captured at presentation size. Keep the text crisp.
        wrapper.style.transform='translateY(-50%)';
        wrapper.style.width='483px';
        const img=document.createElement('img');
        img.style.display='block';img.src=warning;
        wrapper.replaceChildren(img);
        await img.decode();
      }
      await Promise.all([...document.images].map(img=>img.decode()));
      if(title.offsetHeight>180)throw Error('Heading wraps: '+slide[2]);
    },[i,slide,warning]);
    await page.screenshot({path:path.join(out,slide[0]+'.png'),animations:'disabled'});
    await page.close();
  }
  console.log('Created five 1280x800 store screenshots in '+out);
}finally{await ctx.close()}
