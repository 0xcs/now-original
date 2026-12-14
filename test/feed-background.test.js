import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../extension/core.js';

const first = 'mix-test_01', second = 'mix-test_02';
const worker = fs.readFileSync('extension/background.js','utf8').replace(/^import .*$/gm,'');
function setup(reply) {
  const calls = [], delays = [], store = {settings:{enabled:true,deepCheck:true}};
  let listener;
  const local = {
    get: async key => ({[key]:store[key]}),
    set: async obj => Object.assign(store,obj)
  };
  const chrome = {
    runtime:{id:'test',onMessage:{addListener:fn=>listener=fn},onStartup:{addListener(){}}},
    storage:{local,onChanged:{addListener(){}}}
  };
  vm.runInNewContext(worker,{
    chrome, SlopLatch:globalThis.SlopLatch, AbortSignal,
    setTimeout(fn,ms){delays.push(ms);queueMicrotask(fn);},
    async fetch(url,options){
      const id = new URL(url).searchParams.get('v');
      calls.push([id,options.credentials,options.redirect]);
      return reply(id,calls.length,store);
    }
  });
  const check = id => new Promise(resolve => {
    const sender = {id:'test',url:'https://www.youtube.com/'};
    assert.equal(listener({type:'check',id},sender,resolve),true);
  });
  return {check,calls,delays,store};
}
function disclosed(id) {
  const player = {videoDetails:{videoId:id},playabilityStatus:{status:'OK'}};
  const item = {howThisWasMadeSectionViewModel:{bodyHeader:{content:'Made with AI'}}};
  const data = {engagementPanels:[{engagementPanelSectionListRenderer:{content:{structuredDescriptionContentRenderer:{items:[item]}}}}]};
  return new Response(`var ytInitialPlayerResponse = ${JSON.stringify(player)}; var ytInitialData = ${JSON.stringify(data)};`);
}
test('a transient failure retries after the next card, coalesces requests and caches success',async()=>{
  const {check,calls,delays,store} = setup((id,n)=>{
    if(n===1)throw new DOMException('Timed out','TimeoutError');
    return disclosed(id);
  });
  const results = await Promise.all([check(first),check(second),check(first)]);
  assert.ok(results.every(r=>r.status==='disclosed'));
  assert.equal(store['video:'+first].status,'disclosed');
  assert.equal((await check(first)).status,'disclosed');
  assert.deepEqual(calls,[first,second,first].map(id=>[id,'omit','error']));
  assert.deepEqual(delays.slice(0,2),[800,800]);
});
test('one retry at most on network or server failure, no retry on invalid pages',async()=>{
  for (const [reply,count] of [
    [()=>{throw new TypeError('Failed to fetch');},2],
    [()=>new Response('',{status:503}),2],
    [()=>new Response('',{status:404}),1],
    [()=>new Response('Consent page'),1]
  ]) {
    const {check,calls} = setup(reply);
    assert.equal((await check(first)).status,'unknown');
    assert.equal((await check(first)).status,'unknown');
    assert.equal(calls.length,count);
  }
});
test('access denials and rate limits pause checks, including a queued retry',async()=>{
  for (const status of [403,429]) {
    const {check,calls} = setup((id,n)=>new Response('',{status:n===1 ? 503 : status}));
    const results = await Promise.all([check(first),check(second)]);
    assert.ok(results.every(r=>r.status==='unknown'));
    assert.deepEqual(calls.map(c=>c[0]),[first,second]);
  }
});
test('turning page checks off prevents the second request',async()=>{
  const {check,calls} = setup((id,n,store)=>{
    store.settings.deepCheck = false;
    throw new TypeError('Connection interrupted');
  });
  assert.equal((await check(first)).status,'unknown');
  assert.equal(calls.length,1);
});
