import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';

// Use the same folded N as the popup. The store tile has brighter highlights.
const mark = await fs.readFile('extension/mark.svg', 'utf8');
const manifest = JSON.parse(await fs.readFile('extension/manifest.json', 'utf8'));
const browser = await chromium.launch(process.env.SLOPLATCH_BROWSER
  ? {executablePath: process.env.SLOPLATCH_BROWSER}
  : {channel: 'chromium'});
try {
  const page = await browser.newPage({offline:true});
  await page.setContent(`<style>body{margin:0;display:grid;height:100vh;place-items:center}</style>
    <img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(mark)}">`);
  await page.evaluate(() => document.querySelector('img').decode());
  for (const [key, file] of Object.entries(manifest.icons)) {
    const size = Number(key);
    const width = {16:16, 32:30, 48:44, 128:112}[size];
    await page.setViewportSize({width:size, height:size});
    await page.locator('img').evaluate((img, w) => img.style.width = w+'px', width);
    const png = await page.screenshot({path:'extension/'+file, omitBackground:true});
    assert.equal(png[25], 6, 'Expected RGBA icon');
  }

  await page.setViewportSize({width:440,height:280});
  await page.setContent(`<style>
    body {
      margin:0;overflow:hidden;height:280px;
      background:
        radial-gradient(ellipse 354px 221px at 281px 203px,transparent 12%,#07040621 65%,#07040677 100%),
        radial-gradient(circle at 281px 701px,
          #070406 402px,#10070b 420px,#300b16 434px,#42121e 460px,#601b29 474px,#822739 489px,
          #962d40 493px,#bc394f 495.5px,#ff8395 497px,#ffdce2 498.65px 501.4px,#ff8395 503px,
          #bd3a52 506px,#bc394f 511px,#962d40 524px,#822739 536px,#601b29 557px,#42121e 590px,
          #2b0e16 635px,#1a090e 684px,#10070b 740px,#070406 790px);
    }
    div{position:absolute;left:136.75px;top:48px;width:166.5px;height:126px;isolation:isolate}
    svg{position:absolute;display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 7px 7px #300b16ba)}
    div:before,div:after {
      content:'';width:100px;height:30px;position:absolute;z-index:1;mix-blend-mode:screen;
      background:radial-gradient(ellipse closest-side,#ffdce28c,#ff839528 33%,transparent 95%),
        radial-gradient(ellipse 27px 2px,white,#ffdce255 40%,transparent);
    }
    div:before{top:-15px;left:2px}
    div:after{bottom:-15px;right:3px;opacity:.46}
  </style><div>${mark}</div>`);
  await page.evaluate(() => {
    const highlights = {
      left: ['#780620','#da143d','#ff4c60'],
      right: ['#ff6275','#db1238','#7b091d'],
      fold: ['#ee2043','#ff7284','#ffe3e5','#ff909b','#fe3457']
    };
    for (const [id, colors] of Object.entries(highlights)) {
      const stops = document.querySelectorAll('#'+id+' stop');
      if (stops.length !== colors.length) throw Error('Check tile colors for '+id);
      stops.forEach((stop,i) => stop.setAttribute('stop-color',colors[i]));
    }
    document.querySelectorAll('svg path').forEach(path => {
      path.setAttribute('stroke','#fff8f5');
      path.setAttribute('stroke-opacity','.33');
      path.setAttribute('stroke-width','.15');
    });
  });
  const png = await page.screenshot({path:'store/brand/promo-440x280.png'});
  assert.equal(png[25], 2, 'Expected RGB promotional tile');
  console.log('Rendered four transparent icons and the 440×280 Crimson Orbit tile.');
} finally {
  await browser.close();
}
