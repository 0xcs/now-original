import test from 'node:test';import assert from 'node:assert/strict';
import {publicationPlan,publishStore} from '../scripts/publish-store.mjs';
const rev=(state,v)=>({state,distributionChannels:[{crxVersion:v}]});
test('release preserves existing review and rejects stale versions',()=>{
 assert.equal(publicationPlan({submittedItemRevisionStatus:rev('PENDING_REVIEW','0.2.5')},'0.2.5'),'already-submitted');
 assert.throws(()=>publicationPlan({submittedItemRevisionStatus:rev('PENDING_REVIEW','0.2.5')},'0.2.6'),/not be cancelled/);
 assert.throws(()=>publicationPlan({submittedItemRevisionStatus:rev('REJECTED','0.2.5')},'0.2.5'),/REJECTED/);
 assert.equal(publicationPlan({publishedItemRevisionStatus:rev('PUBLISHED','0.2.5')},'0.2.5'),'already-published');
 assert.throws(()=>publicationPlan({publishedItemRevisionStatus:rev('PUBLISHED','0.2.5')},'0.2.4'),/newer/);
 assert.throws(()=>publicationPlan({warned:true},'0.2.6'),/policy/);
});
const env={CWS_ACCESS_TOKEN:'test-only',CWS_PUBLISHER_ID:'publisher',CWS_ITEM_ID:'item'};
test('status-only verifies authentication without any mutation',async()=>{
 const calls=[];const result=await publishStore({env:{...env,CWS_STATUS_ONLY:'true'},read:()=>'{"version":"0.2.5"}',log:()=>{},fetcher:async url=>{calls.push(url);return {ok:true,json:async()=>({})};}});
 assert.equal(result,'status-only');assert.equal(calls.length,1);assert.match(calls[0],/:fetchStatus$/);
});
test('publish waits for successful upload and blocks validation warnings',async()=>{
 const calls=[],replies=[{},{uploadState:'IN_PROGRESS'},{lastAsyncUploadState:'SUCCEEDED'},{}];
 await publishStore({env,read:p=>p.endsWith('.json')?'{"version":"0.2.6"}':Buffer.from('zip'),sleep:async()=>{},log:()=>{},fetcher:async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>replies.shift()};}});
 assert.equal(calls.length,4);assert.match(calls[1].url,/\/upload\/v2\/.+:upload$/);assert.match(calls[3].url,/:publish$/);assert.equal(JSON.parse(calls[3].options.body).blockOnWarnings,true);
});
test('failed upload never publishes',async()=>{
 const calls=[],replies=[{},{uploadState:'FAILED'}];
 await assert.rejects(publishStore({env,read:()=>'{"version":"0.2.6"}',log:()=>{},fetcher:async url=>{calls.push(url);return {ok:true,json:async()=>replies.shift()};}}),/Upload did not succeed/);assert.equal(calls.length,2);
});
