import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import '../extension/core.js';
const C=globalThis.SlopLatch;
const id='U7946HEEC4U', other='abcdefghijk';
const evidence=html=>C.domEvidence(new JSDOM(html).window.document);
test('recognizes official accessible badge',()=>assert.ok(evidence('<yt-badge-shape aria-label="AI: Content was made with AI">AI</yt-badge-shape>')));
test('recognizes text badge and disclosure section',()=>{
  assert.ok(evidence('<yt-badge-shape>Made with AI</yt-badge-shape>'));
  assert.ok(evidence('<yt-badge-shape><span class="ytBadgeShapeText">AI</span></yt-badge-shape>'));
  assert.ok(evidence('<div class="ytwHowThisWasMadeSectionViewModelHost"><h3>Altered or synthetic content</h3><p>Other text</p></div>'));
});
test('recognizes language independent help link only in disclosure section',()=>{
  assert.ok(evidence('<ytd-video-attribute-view-model><a href="https://support.google.com/youtube/answer/15447836?hl=ja">情報</a></ytd-video-attribute-view-model>'));
  assert.equal(evidence('<p><a href="https://support.google.com/youtube/answer/15447836">Made with AI</a></p>'),null);
});
test('does not label titles, comments, generic AI text or own notices',()=>{
  for(const html of ['<a id="video-title" title="Made with AI">Made with AI</a>','<h1>Made with AI</h1>','<ytd-comments><yt-badge-shape>Made with AI</yt-badge-shape></ytd-comments>','<div>AI tutorial</div>','<yt-badge-shape>AI</yt-badge-shape>','<div data-sloplatch-ui><yt-badge-shape>Made with AI</yt-badge-shape></div>']) assert.equal(evidence(html),null);
});
test('matches exact channel identities, allows take precedence',()=>{
  assert.equal(C.channel('https://www.youtube.com/@SomeCreator'),'@somecreator');
  assert.equal(C.channel('https://evil.example/@SomeCreator'),'');
  assert.equal(C.channel('Some Creator'),'');
  assert.equal(C.decide({...C.defaults,blocked:['@abc'],allowed:['@abc']},['@abc'],'YouTube disclosure'),null);
  assert.equal(C.decide({...C.defaults,blocked:['@abc']},['@abcd'],null),null);
});
test('validates IDs and origins',()=>{
  assert.equal(C.videoId(`/watch?v=${id}`),id);assert.equal(C.videoId(`/shorts/${id}`),id);
  assert.equal(C.videoId(`https://evil.example/watch?v=${id}`),null);assert.equal(C.videoId('/watch?v=bad'),null);
});
const page=(data,video=id)=>`<script>var ytInitialPlayerResponse = ${JSON.stringify({videoDetails:{videoId:video},playabilityStatus:{status:'OK'}})};</script><script>var ytInitialData = ${JSON.stringify(data)};</script>`;
test('reads scoped metadata without executing script',()=>{
  const html=page({engagementPanels:[{engagementPanelSectionListRenderer:{content:{structuredDescriptionContentRenderer:{items:[{howThisWasMadeSectionViewModel:{bodyHeader:{content:'Made with AI'}}}]}}}}]});
  assert.equal(C.parseWatch(html,id).status,'disclosed');
  assert.equal(C.parseWatch(html,other).status,'unknown');
});
test('does not classify recommendations or creator text as the current video',()=>{
  assert.equal(C.parseWatch(page({description:'Made with AI',secondaryResults:{howThisWasMadeSectionViewModel:{bodyHeader:{content:'Made with AI'}}}}),id).status,'not-detected');
});
test('errors, consent pages and unsupported structures are unknown',()=>{
  for(const html of ['<h1>Consent</h1>','var ytInitialData = {};','var ytInitialData = {broken;']) assert.equal(C.parseWatch(html,id).status,'unknown');
});
test('JSON braces inside strings cannot break extraction',()=>assert.deepEqual(C.extract('var ytInitialData = {"title":"a } \\" b","x":1};','ytInitialData'),{title:'a } " b',x:1}));
test('negative cache expires quickly; no human classification',()=>{
  assert.equal(C.fresh({status:'not-detected',checkedAt:1000},301001),false);
  assert.equal(C.fresh({status:'disclosed',checkedAt:1000},301001),true);
  assert.equal(C.fresh({status:'unknown',checkedAt:1000},61001),false);
});
const core=fs.readFileSync('extension/core.js','utf8'), content=fs.readFileSync('extension/content.js','utf8');
async function harness(html,url='https://www.youtube.com/results?search_query=test') {
  const dom=new JSDOM(html,{url,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window, store={settings:{...C.defaults}}, listeners=[];
  w.IntersectionObserver=class {observe(){} unobserve(){} disconnect(){}};
  w.chrome={storage:{local:{get:async()=>({...store}),set:async obj=>{Object.assign(store,obj);for(const fn of listeners)fn(Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,{newValue:v}])),'local');}},onChanged:{addListener:fn=>listeners.push(fn)}},runtime:{sendMessage:async()=>({status:'unknown',checkedAt:Date.now()})}};
  w.eval(core);w.eval(content);await new Promise(r=>setTimeout(r,140));return {dom,w,store};
}
const wait=()=>new Promise(r=>setTimeout(r,170));
test('late accessibility label is detected, then recycled card is restored',async()=>{
  const {dom,w}=await harness(`<ytd-rich-item-renderer><a href="/watch?v=${id}">Video</a><yt-badge-shape aria-label=""></yt-badge-shape></ytd-rich-item-renderer>`);
  try {
    const card=w.document.querySelector('ytd-rich-item-renderer'), badge=card.querySelector('yt-badge-shape');
    assert.equal(card.classList.contains('sloplatch-covered'),false);
    badge.setAttribute('aria-label','AI: Content was made with AI');await wait();assert.ok(card.classList.contains('sloplatch-covered'));
    card.querySelector('a').href=`/watch?v=${other}`;badge.remove();await wait();assert.equal(card.classList.contains('sloplatch-covered'),false);assert.equal(card.querySelector('[data-sloplatch-ui]'),null);
  } finally {dom.window.close();}
});
test('text-node changes trigger detection; reveal restores the original card',async()=>{
  const {dom,w}=await harness(`<ytd-video-renderer><a href="/watch?v=${id}">Video</a><yt-badge-shape>Pending</yt-badge-shape></ytd-video-renderer>`);
  try {
    const card=w.document.querySelector('ytd-video-renderer');card.querySelector('yt-badge-shape').firstChild.data='Made with AI';await wait();assert.ok(card.classList.contains('sloplatch-covered'));
    card.querySelector('[data-sloplatch-ui]').shadowRoot.querySelector('button').click();await wait();assert.equal(card.classList.contains('sloplatch-covered'),false);
  } finally {dom.window.close();}
});
test('a Shorts shelf does not hide unrelated sibling videos',async()=>{
  const {dom,w}=await harness(`<ytd-rich-item-renderer><ytm-shorts-lockup-view-model><a href="/shorts/${id}">One</a><yt-badge-shape>Made with AI</yt-badge-shape></ytm-shorts-lockup-view-model><ytm-shorts-lockup-view-model><a href="/shorts/${other}">Two</a></ytm-shorts-lockup-view-model></ytd-rich-item-renderer>`);
  try {const items=w.document.querySelectorAll('ytm-shorts-lockup-view-model');assert.ok(items[0].classList.contains('sloplatch-covered'));assert.equal(items[1].classList.contains('sloplatch-covered'),false);assert.equal(w.document.querySelector('ytd-rich-item-renderer').classList.contains('sloplatch-covered'),false);}finally{dom.window.close();}
});
test('related video label never pauses current watch video',async()=>{
  const {dom,w}=await harness(`<ytd-watch-flexy video-id="${id}"><div id="player"><div id="movie_player"></div></div><ytd-watch-metadata></ytd-watch-metadata><div id="related"><yt-badge-shape>Made with AI</yt-badge-shape></div></ytd-watch-flexy>`,`https://www.youtube.com/watch?v=${id}`);
  try{assert.equal(w.document.querySelector('#player [data-sloplatch-ui]'),null);}finally{dom.window.close();}
});

for (const tag of ['ytd-reel-video-renderer-cow','ytd-reel-video-renderer']) test(`Shorts extracted overlay blocks ${tag} and reveal releases it`,async()=>{
  const {dom,w,store}=await harness(`<ytd-shorts><div id="shorts-inner-container"><div><${tag}><div id="player-container"><div id="shorts-player"><video></video></div></div></${tag}></div><div id="experiment-overlay"><button aria-label=""></button></div></div></ytd-shorts>`,`https://www.youtube.com/shorts/${id}`);
  try {
    let paused=0,played=0;w.document.querySelector('video').pause=()=>paused++;w.document.querySelector('video').play=async()=>{played++;};
    w.document.querySelector('#experiment-overlay button').setAttribute('aria-label','AI: Content was made with AI');await wait();
    const panel=w.document.querySelector('#player-container > [data-sloplatch-ui]');
    assert.ok(panel);assert.ok(paused>0);assert.equal(panel.style.position,'absolute');assert.equal(store[`video:${id}`].status,'disclosed');
    panel.shadowRoot.querySelector('button').click();await wait();assert.equal(panel.isConnected,false);assert.equal(played,1);
    const count=paused;w.document.querySelector('video').dispatchEvent(new w.Event('play'));assert.equal(paused,count);
  }finally{dom.window.close();}
});
test('new Shorts does not borrow disclosures from prefetched reels',async()=>{
  const {dom,w}=await harness(`<ytd-shorts><div id="shorts-inner-container"><ytd-reel-video-renderer-cow><div id="player-container"><div id="shorts-player"><video></video></div></div></ytd-reel-video-renderer-cow><ytd-reel-video-renderer-cow><button aria-label="AI: Content was made with AI"></button></ytd-reel-video-renderer-cow><div id="experiment-overlay"><span>No disclosure</span></div></div></ytd-shorts>`,`https://www.youtube.com/shorts/${id}`);
  try{assert.equal(w.document.querySelector('#player-container [data-sloplatch-ui]'),null);}finally{dom.window.close();}
});

test('home hides detected cards without placeholders and restores recycled cards',async()=>{
 const {dom,w}=await harness(`<style>${fs.readFileSync('extension/content.css','utf8')}</style><ytd-rich-item-renderer><a href="/watch?v=${id}">AI</a><yt-badge-shape>Made with AI</yt-badge-shape></ytd-rich-item-renderer><ytd-rich-item-renderer><a href="/watch?v=${other}">Other</a></ytd-rich-item-renderer>`,'https://www.youtube.com/');
 try {
  const [card,otherCard]=w.document.querySelectorAll('ytd-rich-item-renderer');
  assert.equal(w.getComputedStyle(card).display,'none');assert.equal(card.querySelector('[data-sloplatch-ui]'),null);assert.notEqual(w.getComputedStyle(otherCard).display,'none');
  card.querySelector('a').href=`/watch?v=${other}`;card.querySelector('yt-badge-shape').remove();await wait();assert.notEqual(w.getComputedStyle(card).display,'none');
 }finally{dom.window.close();}
});

test('home setting restores cards, respects allow rules, and follows SPA navigation',async()=>{
 const {dom,w,store}=await harness(`<ytd-rich-item-renderer><a href="/watch?v=${id}">AI</a><a href="/@creator">Creator</a><yt-badge-shape>Made with AI</yt-badge-shape></ytd-rich-item-renderer>`,'https://www.youtube.com/');
 try {
  const card=w.document.querySelector('ytd-rich-item-renderer');assert.ok(card.classList.contains('sloplatch-hidden'));
  await w.chrome.storage.local.set({settings:{...store.settings,homeMode:'cover'}});await wait();assert.ok(card.classList.contains('sloplatch-covered'));assert.equal(card.classList.contains('sloplatch-hidden'),false);
  await w.chrome.storage.local.set({settings:{...store.settings,homeMode:'hide',allowed:['@creator']}});await wait();assert.equal(card.classList.contains('sloplatch-hidden'),false);
  await w.chrome.storage.local.set({settings:{...store.settings,allowed:[]}});await wait();assert.ok(card.classList.contains('sloplatch-hidden'));
  w.history.pushState({},'', '/results?search_query=test');w.document.dispatchEvent(new w.Event('yt-navigate-finish'));await wait();assert.equal(card.classList.contains('sloplatch-hidden'),false);assert.ok(card.classList.contains('sloplatch-covered'));
  w.history.pushState({},'', '/');w.document.dispatchEvent(new w.Event('yt-navigate-finish'));await wait();assert.ok(card.classList.contains('sloplatch-hidden'));
  await w.chrome.storage.local.set({settings:{...store.settings,enabled:false}});await wait();assert.equal(card.classList.contains('sloplatch-hidden'),false);
 }finally{dom.window.close();}
});

test('direct watch retains Watch anyway with default home hiding',async()=>{
 const {dom,w}=await harness(`<ytd-watch-flexy video-id="${id}"><div id="player"><div id="movie_player"><video></video></div></div><ytd-watch-metadata></ytd-watch-metadata></ytd-watch-flexy>`,`https://www.youtube.com/watch?v=${id}`);
 try {
  let paused=0,played=0;const video=w.document.querySelector('video');video.pause=()=>paused++;video.play=async()=>played++;
  w.document.querySelector('ytd-watch-metadata').innerHTML='<yt-badge-shape>Made with AI</yt-badge-shape>';await wait();
  const panel=w.document.querySelector('#player > [data-sloplatch-ui]');assert.ok(panel);assert.ok(paused>0);assert.equal(w.document.querySelector('.sloplatch-hidden'),null);
  const button=panel.shadowRoot.querySelector('button');assert.equal(button.textContent,'Watch anyway');button.click();await wait();assert.equal(panel.isConnected,false);assert.equal(played,1);
 }finally{dom.window.close();}
});

test('metadata ignores prefetched disclosures and help links without current-video heading',()=>{
 const section={howThisWasMadeSectionViewModel:{bodyHeader:{content:'Made with AI'}}};
 for(const data of [{frameworkUpdates:{entityBatchUpdate:{mutations:[section]}}},{onResponseReceivedEndpoints:[section]},{engagementPanels:[{engagementPanelSectionListRenderer:{content:{structuredDescriptionContentRenderer:{items:[{howThisWasMadeSectionViewModel:{bodyHeader:{content:'Captured with a camera'},helpUrl:'https://support.google.com/youtube/answer/15447836'}}]}}}}]}])assert.equal(C.parseWatch(page(data),id).status,'not-detected');
 const old={status:'disclosed',reason:'YouTube disclosure in video metadata',checkedAt:Date.now()};
 assert.equal(C.fresh(old),false);assert.equal(C.fresh({...old,metadataRevision:2}),true);
 assert.equal(C.fresh({...old,reason:'YouTube AI badge'}),true);
});

test('recycled sidebar card removes old warning while thumbnail and title links disagree',async()=>{
 const {dom,w}=await harness(`<ytd-compact-video-renderer><a id="thumbnail" href="/watch?v=${id}">Old</a><a id="video-title" href="/watch?v=${id}">Old</a></ytd-compact-video-renderer>`,`https://www.youtube.com/watch?v=${other}`);
 try {
  await w.chrome.storage.local.set({[`video:${id}`]:{status:'disclosed',reason:'YouTube disclosure in video metadata',metadataRevision:2,checkedAt:Date.now()}});await wait();
  const card=w.document.querySelector('ytd-compact-video-renderer');assert.ok(card.querySelector('[data-sloplatch-ui]'));
  card.querySelector('#video-title').href='/watch?v=-vcLAuqQlFs';card.querySelector('#video-title').textContent='Brian Recruits Roman';await wait();
  assert.equal(card.querySelector('[data-sloplatch-ui]'),null);assert.equal(card.classList.contains('sloplatch-covered'),false);
  card.querySelector('#thumbnail').href='/watch?v=-vcLAuqQlFs';await wait();assert.equal(card.querySelector('[data-sloplatch-ui]'),null);
 }finally{dom.window.close();}
});
