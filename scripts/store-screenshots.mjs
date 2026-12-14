// Capture the actual extension popup inside a 1280 x 800 presentation.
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
  headless:true,viewport:{width:1280,height:800},deviceScaleFactor:1,
  args:['--disable-extensions-except='+dir,'--load-extension='+dir]
});
const slides=[
  ['01-filters','Filters','Filter AI-labeled','videos.','Hide them on YouTube Home or decide what to watch when you open a video.'],
  ['02-thumbnails','Thumbnail controls','Keep the video.','Swap the art.','Replace suspected AI artwork with a video frame, hide the thumbnail, or hide the video.'],
  ['03-voice','Voice check','Check a voice','on your device.','Check 12 seconds of English speech for signs of a synthetic voice. No microphone or uploads.'],
  ['04-channels','Channel rules','Your feed,','your rules.','Always allow favorite channels or block the ones you don’t want to see.']
];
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
    await page.evaluate(([i,slide])=>{
      const original=document.body;
      const wrapper=document.createElement('div');
      wrapper.id='capture';
      wrapper.append(...original.childNodes);
      original.append(wrapper);
      const bg=document.createElement('canvas');bg.width=1280;bg.height=800;bg.style.cssText='position:absolute;inset:0;z-index:-1';
      original.append(bg);
      const light=i%2;
      const ink=light?'#171937':'#f9f9ff';
      const accent=light?'#534bcf':'#afbbff';
      const paper=light?'#f1f2ff':'#0b0d1d';
      const c=bg.getContext('2d');
      c.fillStyle=paper;c.fillRect(0,0,1280,800);
      function glow(x,y,r,color) {
        const g=c.createRadialGradient(x,y,1,x,y,r);
        g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
        c.fillStyle=g;c.fillRect(0,0,1280,800);
      }
      glow(980,328,650,light?'#aba9ff92':'#494398c4');
      glow(1220,755,575,light?'#ffbbcf93':'#4a2b62a4');
      glow(240,930,425,light?'#c0c9ffbb':'#21256dbb');
      const ribbon=c.createLinearGradient(0,0,1280,0);
      ribbon.addColorStop(0,light?'#766fdf':'#9eabff');ribbon.addColorStop(.5,light?'#817ce6':'#777dff');ribbon.addColorStop(1,light?'#ee87ae':'#ffc8db');
      c.strokeStyle=ribbon;
      for(let j=0;j<=80;j++){
        const t=j/80;
        c.globalAlpha=.11+t*.28;c.lineWidth=.8;c.beginPath();
        c.moveTo(-10,645+155*t);
        c.bezierCurveTo(249,902-230*t,417,510+370*t,690,684-48*t);
        c.bezierCurveTo(977,845-418*t,1120,19+409*t,1290,140+440*t);
        c.stroke();
      }
      c.globalAlpha=1;
      const brand=document.querySelector('.logo').cloneNode(true);
      brand.style.cssText='position:absolute;top:72px;left:84px;transform-origin:top left;transform:scale(1.3)';
      brand.querySelector('h1').style.color=ink;
      original.append(brand);
      const title=document.createElement('div');
      title.style.cssText='position:absolute;left:84px;top:225px;width:638px;line-height:1.035;font-weight:680;letter-spacing:-3.8px;font-size:76px;color:'+ink;
      const line2=document.createElement('div');line2.textContent=slide[3];line2.style.color=accent;
      title.append(slide[2],line2);original.append(title);
      const text=document.createElement('div');
      text.style.cssText='position:absolute;left:87px;top:417px;font-size:26px;line-height:1.42;letter-spacing:-.55px;width:547px;color:'+(light?'#424767':'#c2cae3');
      text.textContent=slide[4];original.append(text);
      const tag=document.createElement('div');
      tag.style.cssText='position:absolute;left:87px;top:576px;color:'+accent+';font-size:17px;font-weight:600;letter-spacing:1.5px';
      tag.textContent='0'+(i+1)+'   /   '+slide[1].toUpperCase();original.append(tag);
      original.style.cssText='position:relative;width:1280px;height:800px;overflow:hidden;background:transparent;isolation:isolate';
      wrapper.style.cssText='position:absolute;right:105px;top:50%;width:420px;transform:translateY(-50%) scale(1.15);border-radius:18px;background:var(--paper);overflow:hidden;box-shadow:0 28px 80px #090c2940,0 0 0 1px '+(light?'#7477ac33':'#b2bafa52');
      if(title.offsetHeight>180)throw Error('Heading wraps: '+slide[2]);
    },[i,slide]);
    await page.screenshot({path:path.join(out,slide[0]+'.png'),animations:'disabled'});
    await page.close();
  }
  console.log('Created four 1280x800 popup screenshots in '+out);
}finally{await ctx.close()}
