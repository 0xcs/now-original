import * as ort from '../vendor/ort.wasm.min.mjs';
import {MODEL, SPEECH, SAMPLE_RATE, WINDOW_SAMPLES, prepareWindow, speechCoverage, syntheticScore, summarize} from './math.js';
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
let session, detector;
async function verifiedModel(file,sha256) {
  const bytes = await (await fetch(new URL('../models/'+file,import.meta.url))).arrayBuffer();
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if (hash !== sha256) throw Error('Model integrity check failed. Rebuild or reinstall Now Original.');
  return ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
}
async function load() {
  if (!detector) detector = await verifiedModel('silero.onnx',SPEECH.sha256);
  if (!session) {
    session = await verifiedModel('voice-tiny.onnx',MODEL.sha256);
    if (session.inputNames.length !== 1 || session.inputNames[0] !== 'input_values') throw Error('Unsupported model input.');
  }
}
async function speechByWindow(pcm) {
  // Keep the recurrent state across boundaries within this recording only.
  const samples = new Float32Array(SPEECH.context+SPEECH.frame);
  const input = new ort.Tensor('float32',samples,[1,samples.length]);
  const sr = new ort.Tensor('int64',BigInt64Array.of(BigInt(SAMPLE_RATE)),[]);
  let state = new ort.Tensor('float32',new Float32Array(256),[2,1,128]);
  const coverage=[];
  try {
    for(let start=0;start+WINDOW_SAMPLES<=pcm.length;start+=WINDOW_SAMPLES){
      const probabilities=[];
      for(let i=start;i<start+WINDOW_SAMPLES;i+=SPEECH.frame) {
        samples.copyWithin(0,SPEECH.frame);
        samples.set(pcm.subarray(i,i+SPEECH.frame),SPEECH.context);
        const {output,stateN}=await detector.run({input,sr,state});
        probabilities.push(output.data[0]);
        output.dispose();state.dispose();state=stateN;
      }
      coverage.push(speechCoverage(probabilities));
    }
    return coverage;
  } finally {samples.fill(0);input.dispose();sr.dispose();state.dispose();}
}
self.onmessage = async ({data}) => {
  try {
    if (data.type === 'load') { await load(); self.postMessage({type:'ready'}); return; }
    if (data.type !== 'analyze') return;
    await load();
    const pcm = new Float32Array(data.pcm);
    if (pcm.length < WINDOW_SAMPLES*2 || pcm.length > WINDOW_SAMPLES*3) throw Error('Expected 8–12 seconds of audio.');
    const speech = await speechByWindow(pcm);
    const scores=[];
    for(let offset=0;offset+WINDOW_SAMPLES<=pcm.length;offset+=WINDOW_SAMPLES) {
      if(speech[offset/WINDOW_SAMPLES]<2) continue;
      const window=prepareWindow(pcm.subarray(offset,offset+WINDOW_SAMPLES));
      if(!window) continue;
      const input=new ort.Tensor('float32',window,[1,window.length]);
      const outputs=await session.run({input_values:input});
      scores.push(syntheticScore(outputs[session.outputNames[0]].data));
      input.dispose();for(const t of Object.values(outputs)) t.dispose();
    }
    pcm.fill(0);
    self.postMessage({type:'result',result:{...summarize(scores),scores,windows:scores.length,speechSeconds:speech.reduce((a,b)=>a+b,0),model:MODEL.name,revision:MODEL.revision}});
  } catch(error) { self.postMessage({type:'error',error:error.message || 'Local analysis failed.'}); }
};
