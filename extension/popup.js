const C = globalThis.SlopLatch;
const $ = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('[role=tab]')];
const toggles = ['enabled','deepCheck'];
const choices = ['homeMode','mode','thumbnailMode'];
const active = state=>['loading','recording','analyzing'].includes(state?.status);
let interval, saveTimer;
function status(text,error=false) {
  clearTimeout(saveTimer);
  $('status').classList.toggle('error',error);
  $('status').lastChild.textContent=text;
  if(!error) saveTimer=setTimeout(()=>$('status').lastChild.textContent='Saved on device',3500);
}
function selectTab(tab) {
  for(const item of tabs) {
    const current=item===tab;
    item.tabIndex=current ? 0 : -1;
    item.setAttribute('aria-selected',current);
    $(item.getAttribute('aria-controls')).hidden=!current;
  }
}
for(const [i,tab] of tabs.entries()) {
  tab.onclick=()=>selectTab(tab);
  tab.onkeydown=e=>{
    const index={ArrowRight:(i+1)%3,ArrowLeft:(i+2)%3,Home:0,End:2}[e.key];
    if(index===undefined) return;
    e.preventDefault();selectTab(tabs[index]);tabs[index].focus();
  };
}
function protection(enabled) {
  $('protection').textContent=enabled?'Protection on':'Protection off';
  $('summary').textContent=enabled?'Filtering AI-labeled videos':'YouTube filters paused';
}
function explainArtwork() {
  const help={
    frame:'Replace suspected AI artwork with a YouTube frame. If unavailable, only the thumbnail is hidden.',
    mask:'Hide suspected AI artwork on Home. The title and video link stay visible.',
    cover:'Cover suspected matches with a notice. You can reveal the video at any time.',
    hide:'Hide Home videos with suspected AI artwork. Turn this off to bring them back.'
  };
  $('art-help').textContent=help[$('thumbnailMode').value] || 'Checks Home thumbnails for AI-generated artwork on your device. It can flag human-made art by mistake.';
}
function syncControls(s) {
  for(const id of toggles) $(id).checked=s[id];
  for(const id of choices) $(id).value=s[id];
  protection(s.enabled);
  explainArtwork();
}
let writes=Promise.resolve();
function save(patch,notice) {
  writes=writes.then(async()=>{
    const {settings}=await chrome.storage.local.get('settings');
    await chrome.storage.local.set({settings:{...C.defaults,...settings,...patch}});
    status(notice);
  }).catch(async()=>{
    status('Could not save. Try again.',true);
    const {settings}=await chrome.storage.local.get('settings');
    syncControls({...C.defaults,...settings});
  });
}
for(const id of [...toggles,...choices]) $(id).onchange=()=>{
  const patch={[id]:toggles.includes(id)?$(id).checked:$(id).value};
  if(id==='enabled')protection(patch.enabled);
  if(id==='thumbnailMode')explainArtwork();
  save(patch,'Saved on device');
};
$('save').onclick=()=>{
  const rules={};
  for(const k of ['blocked','allowed']){
    const lines=$(k).value.split('\n').map(x=>x.trim()).filter(Boolean);
    const invalid=lines.findIndex(x=>!C.channel(x));
    if(lines.length>500 || invalid!==-1) {
      $(k).focus();
      status(lines.length>500?'Limit each list to 500 channels.':'Use @handles, channel IDs or YouTube channel URLs.',true);
      return;
    }
    rules[k]=[...new Set(lines.map(C.channel))];
    $(k).value=rules[k].join('\n');
  }
  save(rules,'Channel rules saved');
};
async function counts() {
  const all=await chrome.storage.local.get(null);
  const art=Object.entries(all).filter(([k,v])=>k.startsWith('art:')&&C.freshArt(v));
  const checks=Object.entries(all).filter(([k,v])=>k.startsWith('video:')&&C.fresh(v));
  $('cache-count').textContent=checks.length+' video checks · '+art.length+' thumbnail checks. Visible videos may be checked again after clearing.';
  $('voice-count').textContent=(all.voiceCache?.length||0)+' saved results. Kept on this device for up to 7 days. No audio is saved.';
}
function preferences(open) {
  $('settings').setAttribute('aria-expanded',open);
  $('preferences').hidden=!open;
  $('dashboard').hidden=open;
  if(open){ void counts(); $('back').focus(); }
  else $('settings').focus();
}
$('settings').onclick=()=>preferences($('preferences').hidden);
$('back').onclick=()=>preferences(false);
$('clear').onclick=async()=>{
  try {
    const all=await chrome.storage.local.get(null);
    await chrome.storage.local.remove(Object.keys(all).filter(k=>/^(video|art):/.test(k)));
    await counts();status('Cached checks cleared');
  } catch {status('Could not clear checks.',true);}
};
function time(seconds) {
  const n=Math.floor(seconds||0);
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
function renderVoice(s) {
  clearInterval(interval);
  const busy=active(s), done=s?.status==='done', result=s?.result;
  $('voice-start').hidden=busy||done;
  $('voice-recheck').hidden=!done;
  $('voice-cancel').hidden=!busy;
  $('voice-forget').disabled=busy;
  $('voice-start').disabled=false;
  $('voice-recheck').disabled=false;
  const labels={
    loading:['Preparing the local models','Keep the video playing at normal speed.'],
    recording:['Listening to tab audio','Keep playing clear speech. You can close this menu while the check runs.'],
    analyzing:['Analyzing speech on this device','Checking which sections contain enough speech to analyze.'],
    cancelled:['Check cancelled','Audio discarded. Play another section to try again.'],
    error:['Couldn’t check this clip',s?.error],
    ready:['Ready to listen','Play clear English speech at normal speed. Only this tab’s audio is checked. Nothing is uploaded.']
  };
  const [title,detail]=labels[s?.status]||labels.ready;
  const verdict={'possible-synthetic':'Possible synthetic voice','no-strong-signal':'No strong AI signal',inconclusive:result?.windows<2?'Not enough speech':'Mixed signals'};
  $('voice-status').textContent=done?verdict[result.verdict]||'Inconclusive':title;
  const explanation={
    'possible-synthetic':'The samples agree, but editing, noise or music can mislead the model. This is an estimate.',
    'no-strong-signal':'The model can miss synthetic voices. This result can’t confirm that a person is speaking.',
    inconclusive:result?.windows<2?'Try a section with steady narration and little background music.':'The samples disagree. Try another section with clear narration.'
  };
  $('voice-detail').textContent=done?explanation[result.verdict]||result.text:detail;
  $('voice-note').textContent=done?
    (s.cached?'Cached · ':'')+'From '+time(s.sampleStart)+' · '+result.windows+' usable sample'+(result.windows===1?'':'s')+' · '+new Date(s.checkedAt||s.createdAt).toLocaleDateString()
    :'No microphone access · Audio discarded after analysis';
  function progress(){
    const elapsed=s?.status==='recording'?Math.max(0,Math.min(12,(Date.now()-s.startedAt)/1000)):12;
    $('clock').textContent=done&&Number.isFinite(result.speechSeconds)?result.speechSeconds.toFixed(1)+'s speech':busy&&s.status!=='recording'?'…':Math.ceil(12-(busy?elapsed:0))+' s';
    const bars=$('bars').children;
    for(let i=0;i<bars.length;i++) bars[i].classList.toggle('future',i/bars.length>=elapsed/12);
  }
  progress();if(s?.status==='recording')interval=setInterval(progress,150);
}
async function checkVoice(force=false) {
  $('voice-start').disabled=$('voice-recheck').disabled=true;
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    const result=await chrome.runtime.sendMessage({type:'voice-start',tabId:tab?.id,force});
    if(!result?.ok)throw Error(result?.error||'Could not start the check.');
  } catch(error){renderVoice({status:'error',error:error.message});}
}
$('voice-start').onclick=()=>checkVoice();
$('voice-recheck').onclick=()=>checkVoice(true);
for(const action of ['cancel','forget']) $('voice-'+action).onclick=async()=>{
  try {
    const result=await chrome.runtime.sendMessage({type:'voice-'+action});
    if(!result?.ok) throw Error('Action failed.');
    if(action==='forget'){await counts();status('Voice history cleared');}
  } catch {status('Action failed. Try again.',true);}
};
async function load() {
  const {settings}=await chrome.storage.local.get('settings');
  const s={...C.defaults,...settings};
  syncControls(s);
  for(const k of ['blocked','allowed']) $(k).value=s[k].join('\n');
  const {voiceCheck}=await chrome.storage.session.get('voiceCheck');
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const relevant=voiceCheck&&(active(voiceCheck)||voiceCheck.videoId===C.videoId(tab?.url));
  if(relevant&&active(voiceCheck)) selectTab($('tab-voice'));
  renderVoice(relevant?voiceCheck:null);
}
$('version').textContent='v'+chrome.runtime.getManifest().version;
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='session'&&changes.voiceCheck)renderVoice(changes.voiceCheck.newValue);
});
load().catch(()=>status('Could not load settings. Reopen the menu.',true));
