import test from 'node:test';import assert from 'node:assert/strict';import {lookup,remember,prune,CACHE_TTL,CACHE_LIMIT} from '../extension/voice/cache.js';
const now=1000000000;const entry={videoId:'U7946HEEC4U',start:0,result:{verdict:'possible-synthetic'}};
test('older results without speech screening cannot mask a fresh check',()=>{
 const [saved]=remember([],entry,now);
 assert.equal(lookup([{...saved,policy:1}],entry.videoId,0,now+1),undefined);
});
test('voice cache separates video, segment, revision and expiry',()=>{const a=remember([],entry,now);assert.ok(lookup(a,entry.videoId,1,now));assert.equal(lookup(a,entry.videoId,10,now),undefined);assert.equal(lookup(a,'abcdefghijk',0,now),undefined);assert.equal(lookup(a,entry.videoId,0,now+CACHE_TTL),undefined);assert.equal(prune([{...a[0],revision:'old'}],now).length,0);assert.equal(prune([{...a[0],policy:0}],now).length,0);});
test('rechecked segment replaces old result; cache has bounded retention',()=>{let a=remember([],entry,now);a=remember(a,{...entry,result:{verdict:'inconclusive'}},now+1);assert.equal(a.length,1);assert.equal(a[0].result.verdict,'inconclusive');for(let i=1;i<=CACHE_LIMIT;i++)a=remember(a,{...entry,start:i*12},now+i+1);assert.equal(a.length,CACHE_LIMIT);assert.equal(lookup(a,entry.videoId,0,now+1000),undefined);});
