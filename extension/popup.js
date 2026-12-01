const C = globalThis.SlopLatch;
const $ = id => document.getElementById(id);
async function load() {
  const s = {...C.defaults,...(await chrome.storage.local.get('settings')).settings};
  for (const k of ['enabled','deepCheck']) $(k).checked=s[k];
  for (const k of ['mode','homeMode']) $(k).value=s[k];
  for (const k of ['blocked','allowed']) $(k).value=s[k].join('\n');
}
$('save').addEventListener('click',async()=>{
  try {
    const s={enabled:$('enabled').checked, deepCheck:$('deepCheck').checked,mode:$('mode').value,homeMode:$('homeMode').value};
    for (const k of ['blocked','allowed']) {
      const lines=$(k).value.split('\n').map(x=>x.trim()).filter(Boolean);
      if (lines.length>500) throw new Error('Please keep each list below 500 channels.');
      if (lines.some(x=>!C.channel(x))) throw new Error('Use @handles, UC channel IDs, or YouTube channel URLs.');
      s[k]=[...new Set(lines.map(C.channel))];
    }
    await chrome.storage.local.set({settings:s}); $('status').textContent='Saved. Open YouTube tabs update automatically.';
  } catch(e) {$('status').textContent=e.message;}
});
$('clear').addEventListener('click',async()=>{
  const all=await chrome.storage.local.get(null);
  await chrome.storage.local.remove(Object.keys(all).filter(k=>k.startsWith('video:')));
  $('status').textContent='Cached checks cleared. Visible labels may be detected again.';
});
load().catch(()=>{$('status').textContent='Could not load preferences. Reopen the popup.';});
let voiceState;
function renderVoice(s) {
  voiceState=s;
  const busy=['loading','recording','analyzing'].includes(s?.status);
  $('voice-start').disabled=busy;$('voice-recheck').disabled=busy;$('voice-cancel').hidden=!busy;$('voice-forget').hidden=busy;
  const labels={loading:'Loading local model… Keep the video playing.',recording:'Listening to 12 seconds of tab audio…',analyzing:'Analyzing on your computer…',cancelled:'Cancelled. Audio discarded.'};
  $('voice-status').textContent=s?.status==='done'?s.result.text:s?.error||labels[s?.status]||'Ready. Model bundled for offline analysis.';
  $('voice-detail').textContent=s?.status==='done'?` ${s.cached?'Cached locally · ':''}Video ${s.videoId} · from ${Math.floor(s.sampleStart||0)}s · checked ${new Date(s.checkedAt||s.createdAt).toLocaleDateString()} · ${s.result.windows} samples. This is an experimental model signal, not proof. Music, effects, accents and compression can mislead it.`:'';
}
async function checkVoice(force=false){
  $('voice-start').disabled=true;
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const result=await chrome.runtime.sendMessage({type:'voice-start',tabId:tab?.id,force});
    if(!result?.ok)throw Error(result?.error||'Could not start the check.');
  }catch(error){$('voice-status').textContent=error.message;$('voice-start').disabled=false;}
}
$('voice-start').addEventListener('click',()=>checkVoice());
$('voice-recheck').addEventListener('click',()=>checkVoice(true));
for(const action of ['cancel','forget'])$(`voice-${action}`).addEventListener('click',async()=>{
  const result=await chrome.runtime.sendMessage({type:`voice-${action}`});
  if(!result?.ok)$('voice-status').textContent=result?.error||'Could not complete the action.';
});
chrome.storage.session.get('voiceCheck').then(({voiceCheck})=>renderVoice(voiceCheck));
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='session'&&changes.voiceCheck)renderVoice(changes.voiceCheck.newValue);});

$('version').textContent='v'+chrome.runtime.getManifest().version;
