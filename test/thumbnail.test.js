import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizePixels,SIDE,suspectArtwork} from '../extension/thumb/model.js';
import '../extension/core.js';

test('thumbnail filtering defaults off and caches expire independently of disclosures',()=>{
  const C=globalThis.SlopLatch;
  assert.equal(C.defaults.thumbnailMode,'off');
  const entry={revision:1,status:'suspected',checkedAt:100};
  assert.ok(C.freshArt(entry,101));
  assert.equal(C.freshArt(entry,100+6*3600000),false);
  assert.equal(C.freshArt({...entry,status:'unknown'},100+600000),false);
  assert.equal(C.freshArt({...entry,revision:0},101),false);
  assert.equal(C.freshArt(entry,99),false);
});
test('artwork needs strong agreement across two overlapping crops',async()=>{
  const predict=(...scores)=>suspectArtwork(async()=>scores.shift());
  assert.equal(await predict(.99,.4,.1,.1),false);
  assert.equal(await predict(NaN,.4,.1),false);
  assert.equal(await predict(.90,.88),true);
  assert.equal(await predict(.1,.94,.92),true);
  assert.equal(await predict(.1,.4,.9,.91),true);
  assert.equal(await predict(.84,.84,.84),false);
});
test('thumbnail model receives ImageNet-normalized planar RGB without alpha',()=>{
  const area=SIDE*SIDE;
  const rgba=new Uint8ClampedArray(4*area);
  rgba.set([255,128,0,255]);
  const input=normalizePixels(rgba);
  assert.equal(input.length,area*3);
  assert.ok(Math.abs(input[0]-(1-.485)/.229)<1e-5);
  assert.ok(Math.abs(input[area]-(128/255-.456)/.224)<1e-5);
  assert.ok(Math.abs(input[2*area]+.406/.225)<1e-5);
  assert.throws(()=>normalizePixels(rgba.slice(4)));
});
test('lower resolution artwork needs stronger agreement',async()=>{
  assert.equal(await suspectArtwork(async()=>.91,false),true);
  assert.equal(await suspectArtwork(async()=>.91,true),false);
  assert.equal(await suspectArtwork(async()=>.97,true),true);
});
