// Render our editable vector mark at toolbar sizes and on the store's small tile.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from '@playwright/test';

const mark = await fs.readFile('store/brand/mark.svg', 'utf8');
const manifest = JSON.parse(await fs.readFile('extension/manifest.json', 'utf8'));
const browser = await chromium.launch(process.env.SLOPLATCH_BROWSER
  ? {executablePath: process.env.SLOPLATCH_BROWSER}
  : {channel: 'chromium'});
try {
  const page = await browser.newPage({offline:true});
  await page.setContent('<style>body { margin:0 } img,canvas { position:absolute }</style><img alt=""><canvas hidden></canvas>');
  await page.evaluate(async svg => {
    const img = document.querySelector('img');
    img.src = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
    await img.decode();
  }, mark);
  for (const [key, file] of Object.entries(manifest.icons)) {
    const size = Number(key);
    const width = {16:16, 32:30, 48:44, 128:112}[size];
    const height = Math.round(width * 14 / 37) * 2;
    await page.setViewportSize({width:size, height:size});
    await page.evaluate(({size, width, height}) => {
      const img = document.querySelector('img');
      img.style.cssText = 'width:'+width+'px;height:'+height+'px;left:'+(size-width)/2+'px;top:'+(size-height)/2+'px';
    }, {size, width, height});
    const png = await page.screenshot({path:'extension/'+file, omitBackground:true});
    assert.equal(png[25], 6, 'Expected RGBA icon');
  }

  await page.setViewportSize({width:440,height:280});
  await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    canvas.hidden = false;
    canvas.width = 1760;
    canvas.height = 1120;
    canvas.style.cssText = 'width:440px;height:280px';
    const ctx = canvas.getContext('2d');
    ctx.scale(4,4);
    ctx.fillStyle = '#080922';
    ctx.fillRect(0,0,440,280);
    function light(x,y,r,color) {
      const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);
      g.addColorStop(1,color.slice(0,7)+'00');
      ctx.fillStyle = g;
      ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    light(16,63,202,'#5030ff96');
    light(413,240,198,'#c639a090');
    light(277,68,178,'#4231aec4');
    light(148,255,113,'#4034e2c4');
    light(54,178,115,'#628bff6b');

    // The same continuous waves as the popup, split around the fold.
    const ribbon = ctx.createLinearGradient(0,0,440,0);
    for (const [at, color] of [[0,'#92baff'],[.34,'#9387ff'],[.64,'#837aff'],[1,'#ff9ccf']]) {
      ribbon.addColorStop(at, color);
    }
    ctx.strokeStyle = ribbon;
    ctx.globalCompositeOperation = 'lighter';
    for (let i=0; i<=38; i++) {
      const t = i/38;
      ctx.globalAlpha = .16 + .37*t;
      ctx.lineWidth = .83;
      ctx.beginPath();
      ctx.moveTo(-20,32 + 163*t);
      ctx.bezierCurveTo(89,262 - 156*t,115,306 + 50*t,243,191 + 35*t);
      ctx.bezierCurveTo(321,118 + 68*t,365,-53 + 252*t,466,68 + 169*t);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    light(219,140,162,'#0b092de6');
    light(181,77,72,'#8466ff85');
    light(264,180,75,'#cc62a567');
    const img = document.querySelector('img');
    ctx.save();
    ctx.translate(127.5,64);
    ctx.shadowColor = '#050225eb';
    ctx.shadowBlur = 64;
    ctx.shadowOffsetY = 28;
    ctx.filter = 'brightness(48%)';
    ctx.drawImage(img,0,7,185,140);
    ctx.restore();
    ctx.translate(127.5,64);
    // Shallow bevel beneath the three folded surfaces, only for the tile.
    const side = ctx.createLinearGradient(0,0,185,0);
    ['#8985ff','#2813a6','#191266','#b33984','#5b288f','#9c8aff'].forEach((c,i)=>side.addColorStop(i/5,c));
    ctx.fillStyle = side;
    ctx.fill(new Path2D('M0 140h40l21-84-1 10-20 81H0Z M80 0l45 90v7L80 7Z M105 140h45L185 0v7l-35 140h-45Z'));
    ctx.filter = 'brightness(118%)';
    ctx.drawImage(img,0,0,185,140);
    ctx.filter = 'none';
    ctx.strokeStyle = '#fffaffaa';
    ctx.lineWidth = 1;
    ctx.stroke(new Path2D('M.5 140 35.5 .5H80L150 140 M145 1h39.5L150 140H105 M0 140H40'));
    ctx.strokeStyle = '#c3b6ff91';
    ctx.stroke(new Path2D('M35 0 105 140 M145 0 124.5 82'));
    // A grazing light runs along each outside edge of the fold.
    ctx.globalCompositeOperation = 'lighter';
    for (const [x,y,c] of [[58,0,'#b6beff'],[130,140,'#ff8ca9']]) {
      light(x,y,75,c+'2d');
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(1,.2);
      light(0,0,43,c+'4c');
      light(0,0,15,c+'80');
      ctx.restore();
    }
    // Resolve the fine wave lines before capturing the final 1× RGB artwork.
    const output = document.createElement('canvas');
    output.width = 440;
    output.height = 280;
    const target = output.getContext('2d');
    target.imageSmoothingQuality = 'high';
    target.drawImage(canvas,0,0,440,280);
    canvas.replaceWith(output);
    img.hidden = true;
  });
  const png = await page.screenshot({path:'store/brand/promo-440x280.png'});
  assert.equal(png[25], 2, 'Expected RGB promotional tile');
  console.log('Rendered four transparent icons and the 440×280 promotional tile.');
} finally {
  await browser.close();
}
