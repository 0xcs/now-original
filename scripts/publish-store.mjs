import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const versions = r => (r?.distributionChannels || []).map(c => c.crxVersion);
const compare = (a,b) => {const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<4;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d;}return 0;};
export function publicationPlan(status,version) {
 if(status.takenDown||status.warned)throw Error('Resolve store policy status before publishing.');
 const published=versions(status.publishedItemRevisionStatus),submitted=status.submittedItemRevisionStatus;
 if(published.includes(version))return 'already-published';
 if(submitted?.state==='PENDING_REVIEW'&&versions(submitted).includes(version))return 'already-submitted';
 if(submitted&&!['CANCELLED','PUBLISHED','PUBLISHED_TO_TESTERS'].includes(submitted.state))throw Error(`Existing submission is ${submitted.state||'unknown'}; resolve it in Developer Dashboard, then rerun Release. It will not be cancelled automatically.`);
 if(published.some(v=>compare(version,v)<=0))throw Error('Manifest version must be newer than the published version.');
 return 'upload';
}
export async function publishStore({env=process.env,fetcher=fetch,read=fs.readFileSync,sleep=ms=>new Promise(r=>setTimeout(r,ms)),log=console.log}={}) {
 for(const key of ['CWS_ACCESS_TOKEN','CWS_PUBLISHER_ID','CWS_ITEM_ID'])if(!env[key])throw Error(`Missing ${key}`);
 const version=JSON.parse(read('extension/manifest.json')).version;
 const name=`publishers/${encodeURIComponent(env.CWS_PUBLISHER_ID)}/items/${encodeURIComponent(env.CWS_ITEM_ID)}`;
 const base=`https://chromewebstore.googleapis.com/v2/${name}`,headers={Authorization:`Bearer ${env.CWS_ACCESS_TOKEN}`};
 async function request(url,options={}){const r=await fetcher(url,{...options,headers:{...headers,...options.headers},signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error(`Store request failed (${r.status}); inspect Developer Dashboard. Credentials and response bodies are not logged.`);return r.json();}
 const status=await request(base+':fetchStatus');
 if(env.CWS_STATUS_ONLY==='true'){log(`Store connection verified. Published: ${versions(status.publishedItemRevisionStatus).join(', ')||'none'}; submitted: ${versions(status.submittedItemRevisionStatus).join(', ')||'none'} (${status.submittedItemRevisionStatus?.state||'none'}). No changes made.`);return 'status-only';}
 const plan=publicationPlan(status,version);if(plan!=='upload'){log(`Version ${version}: ${plan}; no changes made.`);return plan;}
 const upload=await request(`https://chromewebstore.googleapis.com/upload/v2/${name}:upload`,{method:'POST',headers:{'Content-Type':'application/zip'},body:read(`dist/now-original-${version}.zip`)});let state=upload.uploadState;
 for(let i=0;state==='IN_PROGRESS'&&i<60;i++){await sleep(5000);state=(await request(base+':fetchStatus')).lastAsyncUploadState;}
 if(state!=='SUCCEEDED')throw Error(`Upload did not succeed: ${state}`);
 await request(base+':publish',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({publishType:'DEFAULT_PUBLISH',blockOnWarnings:true})});
 log(`Submitted ${version} for Chrome Web Store review. Google approval is still required.`);return 'submitted';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)publishStore().catch(e=>{console.error(e.message);process.exitCode=1;});
