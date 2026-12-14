import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWindow,syntheticScore,summarize,WINDOW_SAMPLES,MODEL,speechCoverage} from '../extension/voice/math.js';
test('speech screening counts only voiced frames in each four-second sample',()=>{
  const frames=Array(125).fill(.01);
  assert.equal(speechCoverage(frames),0);
  frames.fill(.8,0,62);assert.ok(speechCoverage(frames)<2);
  frames[62]=.5;assert.ok(speechCoverage(frames)>2);
  assert.equal(speechCoverage(frames.fill(1)),4);
  assert.throws(()=>speechCoverage(frames.fill(NaN)));
  assert.throws(()=>speechCoverage([]));
  assert.equal(summarize([]).verdict,'inconclusive');
});
test('silence and DC are inconclusive before inference',()=>{
  assert.equal(prepareWindow(new Float32Array(WINDOW_SAMPLES)),null);
  assert.equal(prepareWindow(new Float32Array(WINDOW_SAMPLES).fill(.4)),null);
});
test('model normalization has zero mean and unit variance',()=>{
  const x=Float32Array.from({length:WINDOW_SAMPLES},(_,i)=>.1+.3*Math.sin(i/11));
  const y=prepareWindow(x);assert.ok(Math.abs(y.reduce((a,b)=>a+b,0)/y.length)<1e-6);
  assert.ok(Math.abs(y.reduce((a,b)=>a+b*b,0)/y.length-1)<1e-5);
});
test('malformed audio is rejected',()=>{
  assert.throws(()=>prepareWindow(new Float32Array(20)));
  const x=new Float32Array(WINDOW_SAMPLES);x[0]=NaN;assert.throws(()=>prepareWindow(x));
});
test('class zero is synthetic and temperature matches model card',()=>{
  assert.equal(MODEL.temperature,1.9134);assert.equal(syntheticScore([0,0]),.5);
  assert.ok(syntheticScore([4,-4])>.98);assert.ok(syntheticScore([-4,4])<.02);
  assert.throws(()=>syntheticScore([NaN,0]));
});
test('agreement, uncertainty, and insufficient audio remain distinct',()=>{
  assert.equal(summarize([.9,.8,.7]).verdict,'possible-synthetic');
  assert.equal(summarize([.9,.1,.9]).verdict,'inconclusive');
  assert.equal(summarize([.1,.2,.3]).verdict,'no-strong-signal');
  assert.equal(summarize([.99]).verdict,'inconclusive');
  assert.throws(()=>summarize([Infinity]));
});
