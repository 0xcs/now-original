import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {JSDOM} from 'jsdom';
import '../extension/core.js';
const C=globalThis.SlopLatch;
const id='U7946HEEC4U', other='abcdefghijk';
const evidence=html=>C.domEvidence(new JSDOM(html).window.document);
test('recognizes official accessible badge',()=>assert.ok(evidence('<yt-badge-shape aria-label="AI: Content was made with AI">AI</yt-badge-shape>')));
test('recognizes current badge-shape markup but ignores bare AI text',()=>{
  assert.ok(evidence('<badge-shape role="img" aria-label="AI: Content was made with AI">AI</badge-shape>'));
  assert.equal(evidence('<badge-shape role="img">AI</badge-shape>'),null);
});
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
test('only an explicit primary video badge counts, including on a radio link',()=>{
  const video='mix-test_02';
  assert.equal(C.videoId(`/watch?v=${video}&list=RD${video}&start_radio=1`),video);
  const primary={videoPrimaryInfoRenderer:{badges:[{metadataBadgeRenderer:{label:'AI',accessibilityData:{label:'AI: Content was made with AI'}}}]}};
  const results={results:{contents:[primary]}};
  const data={contents:{twoColumnWatchNextResults:{results}}};
  assert.equal(C.parseWatch(page(data,video),video).status,'disclosed');
  assert.equal(C.parseWatch(page({...data,currentVideoEndpoint:{watchEndpoint:{videoId:other}}},video),video).status,'unknown');
  assert.equal(C.parseWatch(page({contents:{twoColumnWatchNextResults:{secondaryResults:results}}}),id).status,'not-detected');
  delete primary.videoPrimaryInfoRenderer.badges[0].metadataBadgeRenderer.accessibilityData;
  assert.equal(C.parseWatch(page(data),id).status,'not-detected');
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
  w.IntersectionObserver=class {constructor(fn){w.intersect=fn;} observe(){} unobserve(){} disconnect(){}};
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

test('Home checks follow the viewport instead of queueing the entire previous screen',async()=>{
 const ids=[id,other,'-BG4oFL-rOw','mix-test_01','mix-test_02'];
 const html=ids.map(v=>`<ytd-rich-item-renderer><yt-lockup-view-model><a href="/watch?v=${v}">Video</a></yt-lockup-view-model></ytd-rich-item-renderer>`).join('');
 const {dom,w,store}=await harness(html,'https://www.youtube.com/');
 try {
  const cards=[...w.document.querySelectorAll('ytd-rich-item-renderer')],requests=[];
  w.chrome.runtime.sendMessage=({id})=>new Promise(resolve=>requests.push({id,resolve}));
  const viewport=indices=>w.intersect(cards.map((target,i)=>({target,isIntersecting:indices.includes(i)})));
  viewport([0,1,2]);await wait();
  assert.equal(requests.length,0,'page checks are opt-in');
  await w.chrome.storage.local.set({settings:{...store.settings,deepCheck:true}});await wait();
  assert.deepEqual(requests.map(r=>r.id),ids.slice(0,2));
  viewport([3,4]);
  for(const r of requests) r.resolve({status:'not-detected',checkedAt:Date.now()});
  await wait();
  assert.deepEqual(requests.map(r=>r.id),[ids[0],ids[1],ids[3],ids[4]]);
  for(const r of requests.slice(2)) r.resolve({status:'disclosed',reason:'YouTube disclosure in video metadata',metadataRevision:2,checkedAt:Date.now()});
  await wait();
  assert.deepEqual(cards.map(c=>c.classList.contains('sloplatch-hidden')),[false,false,false,true,true]);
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

test('suspected artwork is optional, Home-only, reversible and separate from video labels',async()=>{
 const {w,dom,store}=await harness(`<ytd-rich-item-renderer><a href="/watch?v=${id}">Video</a><a href="/@artist">Artist</a></ytd-rich-item-renderer>`,'https://www.youtube.com/');
 try {
  const card=w.document.querySelector('ytd-rich-item-renderer');
  const configure=async value=>{await w.chrome.storage.local.set({settings:{...store.settings,...value}});await wait();};
  const requests=[];
  w.chrome.runtime.sendMessage=async message=>{
   requests.push(message.type);
   return {status:'suspected',checkedAt:Date.now(),revision:1};
  };
  w.intersect([{target:card,isIntersecting:true}]);await wait();
  assert.deepEqual(requests,[]);
  await configure({thumbnailMode:'hide',allowed:['@artist']});
  assert.deepEqual(requests,[]);
  await configure({allowed:[]});await wait();
  assert.deepEqual(requests,['check-art']);
  assert.ok(card.classList.contains('sloplatch-hidden'));
  assert.equal(store['video:'+id],undefined);
  await configure({thumbnailMode:'off'});
  assert.equal(card.classList.contains('sloplatch-hidden'),false);
  await configure({thumbnailMode:'cover'});
  const panel=card.querySelector('[data-sloplatch-ui]').shadowRoot;
  assert.match(panel.querySelector('p').textContent,/Possibly AI-generated thumbnail/);
  panel.querySelector('button').click();await wait();
  assert.equal(card.classList.contains('sloplatch-covered'),false);
  card.insertAdjacentHTML('beforeend','<badge-shape aria-label="AI: Content was made with AI"></badge-shape>');await wait();
  assert.ok(card.classList.contains('sloplatch-hidden'),'an artwork override cannot suppress a real disclosure');
 }finally{dom.window.close();}
});

test('thumbnail prediction cannot block playback, appear on related cards or trigger a check outside Home',async()=>{
 const {w,dom,store}=await harness(`<ytd-watch-flexy video-id="${id}"><div id="player"></div><ytd-watch-metadata></ytd-watch-metadata></ytd-watch-flexy><ytd-compact-video-renderer><a href="/watch?v=${other}">Video</a></ytd-compact-video-renderer>`,`https://www.youtube.com/watch?v=${id}`);
 try{
  const card=w.document.querySelector('ytd-compact-video-renderer');
  const requests=[];
  w.chrome.runtime.sendMessage=async m=>requests.push(m.type);
  await w.chrome.storage.local.set({settings:{...store.settings,thumbnailMode:'hide'},['art:'+id]:{status:'suspected',revision:1,checkedAt:Date.now()}});
  w.intersect([{target:card,isIntersecting:true}]);await wait();
  assert.deepEqual(requests,[]);
  assert.equal(w.document.querySelector('[data-sloplatch-ui],.sloplatch-hidden'),null);
 }finally{dom.window.close();}
});

test('artwork-only modes keep the link and avatar, restore original sources and survive recycling',async()=>{
 const url='/watch?v='+id+'&list=RD'+id;
 const {dom,w,store}=await harness(`<ytd-rich-item-renderer><a href="/@artist"><img id="avatar" src="avatar.png"></a><a id="thumbnail" href="${url}"><picture><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" srcset="hero.webp 2x"></picture><span>4:12</span></a></ytd-rich-item-renderer>`,'https://www.youtube.com/');
 try {
  const card=w.document.querySelector('ytd-rich-item-renderer'), image=card.querySelector('picture'), link=card.querySelector('#thumbnail');
  const set=async patch=>{await w.chrome.storage.local.set({settings:{...store.settings,...patch}});await wait();};
  w.intersect([{target:card,isIntersecting:true}]);
  await w.chrome.storage.local.set({['art:'+id]:{status:'suspected',revision:1,checkedAt:Date.now()}});
  await set({thumbnailMode:'mask'});
  assert.equal(card.querySelector('.sloplatch-art')?.textContent,'Thumbnail hidden');
  assert.ok(image.classList.contains('sloplatch-original'));
  assert.equal(card.querySelector('#avatar').className,'');
  assert.equal(card.className,'');
  assert.equal(link.getAttribute('href'),url);
  assert.equal(image.querySelector('img').getAttribute('srcset'),'hero.webp 2x');
  await set({allowed:['@artist']});
  assert.equal(card.querySelector('.sloplatch-art'),null);
  assert.equal(image.className,'');
  await set({allowed:[],thumbnailMode:'frame'});
  assert.ok(card.querySelector('.sloplatch-art'));
  link.href='/watch?v='+other;await wait();
  assert.equal(card.querySelector('.sloplatch-art'),null);
  assert.equal(image.className,'');
 }finally{dom.window.close();}
});

test('Home disclosure rules take priority and image-only choices never override a blocked channel',async()=>{
 const {dom,w,store}=await harness(`<ytd-rich-item-renderer><a href="/@artist">Artist</a><a id="thumbnail" href="/watch?v=${id}"><img src="orig.jpg"></a><badge-shape aria-label="AI: Content was made with AI"></badge-shape></ytd-rich-item-renderer>`,'https://www.youtube.com/');
 try{
  const card=w.document.querySelector('ytd-rich-item-renderer');
  const set=async patch=>{await w.chrome.storage.local.set({settings:{...store.settings,...patch}});await wait();};
  w.intersect([{target:card,isIntersecting:true}]);
  await set({thumbnailMode:'mask'});
  assert.ok(card.classList.contains('sloplatch-hidden'));
  await set({homeMode:'mask'});
  assert.ok(card.querySelector('.sloplatch-art'));
  await set({blocked:['@artist']});
  assert.ok(card.classList.contains('sloplatch-hidden'));
  assert.equal(card.querySelector('.sloplatch-art'),null);
  await set({enabled:false});
  assert.equal(card.className,'');
 }finally{dom.window.close();}
});

test('direct watch retains Watch anyway with default home hiding',async()=>{
 const {dom,w}=await harness(`<ytd-watch-flexy video-id="${id}"><div id="player"><div id="movie_player"><video></video></div></div><ytd-watch-metadata></ytd-watch-metadata></ytd-watch-flexy>`,`https://www.youtube.com/watch?v=${id}`);
 try {
  let paused=0,played=0;const video=w.document.querySelector('video');video.pause=()=>paused++;video.play=async()=>played++;
  w.document.querySelector('ytd-watch-metadata').innerHTML='<yt-badge-shape>Made with AI</yt-badge-shape>';await wait();
  const panel=w.document.querySelector('#player > [data-sloplatch-ui]');assert.ok(panel);assert.ok(paused>0);assert.equal(w.document.querySelector('.sloplatch-hidden'),null);
  const button=panel.shadowRoot.querySelector('button');assert.equal(button.textContent,'Watch anyway');button.click();await wait();assert.equal(panel.isConnected,false);assert.equal(played,1);
  w.history.pushState({},'', '/');
  w.document.body.innerHTML=`<ytd-rich-item-renderer><a href="/watch?v=${id}">Video</a></ytd-rich-item-renderer>`;
  w.document.dispatchEvent(new w.Event('yt-navigate-finish'));await wait();
  assert.ok(w.document.querySelector('ytd-rich-item-renderer.sloplatch-hidden'),'Watch anyway must not unhide the cached video on Home');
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
