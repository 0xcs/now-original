import fs from 'node:fs';
const env=process.env;for(const k of ['CWS_CLIENT_ID','CWS_CLIENT_SECRET','CWS_REFRESH_TOKEN','CWS_PUBLISHER_ID','CWS_ITEM_ID'])if(!env[k])throw Error(`Missing ${k}`);
const version=JSON.parse(fs.readFileSync('extension/manifest.json')).version;
async function json(url,options){const r=await fetch(url,{...options,signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error(`Store request failed (${r.status}); inspect Developer Dashboard.`);return r.json();}
const auth=await json('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',client_id:env.CWS_CLIENT_ID,client_secret:env.CWS_CLIENT_SECRET,refresh_token:env.CWS_REFRESH_TOKEN})});if(!auth.access_token)throw Error('No access token returned');
const headers={Authorization:`Bearer ${auth.access_token}`};const name=`publishers/${encodeURIComponent(env.CWS_PUBLISHER_ID)}/items/${encodeURIComponent(env.CWS_ITEM_ID)}`;const base=`https://chromewebstore.googleapis.com/v2/${name}`;
const current=await json(base+':fetchStatus',{headers});if(current.takenDown||current.warned)throw Error('Resolve store policy status before publishing.');
const versions=[current.publishedItemRevisionStatus,current.submittedItemRevisionStatus].flatMap(s=>s?.distributionChannels||[]).map(s=>s.crxVersion);
if(versions.includes(version)){console.log(`Version ${version} already published or submitted; no-op.`);process.exit(0);}
let upload=await json(`https://chromewebstore.googleapis.com/upload/v2/${name}:upload`,{method:'POST',headers:{...headers,'Content-Type':'application/zip'},body:fs.readFileSync(`dist/now-original-${version}.zip`)});let state=upload.uploadState;
for(let i=0;state==='IN_PROGRESS'&&i<60;i++){await new Promise(r=>setTimeout(r,5000));state=(await json(base+':fetchStatus',{headers})).lastAsyncUploadState;}
if(state!=='SUCCESS')throw Error(`Upload did not succeed: ${state}`);
await json(base+':publish',{method:'POST',headers});console.log(`Submitted ${version} for Chrome Web Store review. This does not mean the update is live.`);
