let job=null;
function releaseCapture(j) {
  clearTimeout(j.captureTimer);
  if(j.recorder?.state==='recording') {j.recorder.onstop=null;j.recorder.stop();}
  j.stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});
  j.source?.disconnect();void j.audioContext?.close().catch(()=>{});
  j.stream=null;j.chunks=[];
}
function dispose(j) {clearTimeout(j.deadline);releaseCapture(j);j.worker?.terminate();job=null;}
async function report(j,status,detail={}) {
  await chrome.runtime.sendMessage({type:'voice-progress',token:j.token,status,...detail});
}
async function fail(j,error) {
  if(job!==j) return;
  dispose(j);await report(j,'error',{error:String(error?.message||error)});
}
async function start(message) {
  if(job) throw Error('A local check is already running.');
  const j={token:message.token,chunks:[]};job=j;
  j.deadline=setTimeout(()=>void fail(j,'Local check timed out. Please try again.'),90000);
  try {
    j.worker=new Worker('worker.js',{type:'module'});
    j.worker.onerror=()=>void fail(j,'Local model worker failed to load.');
    const ready=new Promise((resolve,reject)=>{
      j.worker.onmessage=({data})=>data.type==='ready'?resolve():data.type==='error'?reject(Error(data.error)):null;
    });
    j.worker.postMessage({type:'load'});
    await ready;if(job!==j)return;
    // Obtain a fresh one-time stream ID only AFTER model initialization.
    const permission=await chrome.runtime.sendMessage({type:'voice-stream',token:j.token});
    if(!permission?.streamId) throw Error(permission?.error||'Could not start tab audio capture.');
    j.stream=await navigator.mediaDevices.getUserMedia({audio:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:permission.streamId}},video:false});
    if(job!==j){releaseCapture(j);return;}
    j.audioContext=new AudioContext();j.source=j.audioContext.createMediaStreamSource(j.stream);j.source.connect(j.audioContext.destination);
    await j.audioContext.resume();
    j.stream.getAudioTracks().forEach(t=>{t.onended=()=>void fail(j,'Audio capture ended. Check cancelled.');});
    j.recorder=new MediaRecorder(j.stream,{mimeType:'audio/webm;codecs=opus'});
    j.recorder.ondataavailable=e=>{if(e.data.size)j.chunks.push(e.data);};
    j.recorder.onerror=()=>void fail(j,'Could not record the selected tab.');
    j.recorder.onstop=async()=>{
      if(job!==j)return;
      try {
        const blob=new Blob(j.chunks,{type:'audio/webm'});
        releaseCapture(j);await report(j,'analyzing');
        const decoder=new AudioContext();
        let decoded;try{decoded=await decoder.decodeAudioData(await blob.arrayBuffer());}finally{await decoder.close();}
        if(decoded.duration<8) throw Error('Too little audio. Play the video and try again.');
        const length=Math.min(192000,Math.floor(decoded.duration*16000));
        const resampler=new OfflineAudioContext(1,length,16000);
        const source=resampler.createBufferSource();source.buffer=decoded;source.connect(resampler.destination);source.start();
        const mono=(await resampler.startRendering()).getChannelData(0);
        if(job!==j)return;
        j.worker.onmessage=async({data})=>{
          if(job!==j)return;
          if(data.type==='error'){await fail(j,data.error);return;}
          if(data.type==='result'){dispose(j);await report(j,'done',{result:data.result});}
        };
        const pcm=mono.slice(0,Math.floor(mono.length/64000)*64000);
        j.worker.postMessage({type:'analyze',pcm:pcm.buffer},[pcm.buffer]);
      }catch(error){await fail(j,error);}
    };
    j.recorder.start();await report(j,'recording',{startedAt:Date.now()});
    j.captureTimer=setTimeout(()=>{if(job===j && j.recorder.state==='recording')j.recorder.stop();},12200);
  }catch(error){await fail(j,error);}
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if(sender.id!==chrome.runtime.id || message.target!=='voice-offscreen')return;
  if(message.type==='voice-begin'){void start(message).catch(()=>{});respond({ok:true});}
  if(message.type==='voice-stop'){if(job)dispose(job);respond({ok:true});}
});
