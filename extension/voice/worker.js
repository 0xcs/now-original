import * as ort from '../vendor/ort.wasm.min.mjs';
import {MODEL, WINDOW_SAMPLES, prepareWindow, syntheticScore, summarize} from './math.js';
ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
let session;
async function load() {
  if (!session) {
    const bytes = await (await fetch(new URL('../models/voice-tiny.onnx',import.meta.url))).arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if (hash !== MODEL.sha256) throw Error('Model integrity check failed. Rebuild or reinstall Now Original.');
    session = await ort.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});
    if (session.inputNames.length !== 1 || session.inputNames[0] !== 'input_values') throw Error('Unsupported model input.');
  }
}
self.onmessage = async ({data}) => {
  try {
    if (data.type === 'load') { await load(); self.postMessage({type:'ready'}); return; }
    if (data.type !== 'analyze') return;
    await load();
    const pcm = new Float32Array(data.pcm);
    if (pcm.length < WINDOW_SAMPLES*2 || pcm.length > WINDOW_SAMPLES*3) throw Error('Expected 8–12 seconds of audio.');
    const scores=[];
    for(let offset=0;offset+WINDOW_SAMPLES<=pcm.length;offset+=WINDOW_SAMPLES) {
      const window=prepareWindow(pcm.subarray(offset,offset+WINDOW_SAMPLES));
      if(!window) continue;
      const input=new ort.Tensor('float32',window,[1,window.length]);
      const outputs=await session.run({input_values:input});
      scores.push(syntheticScore(outputs[session.outputNames[0]].data));
      input.dispose();for(const t of Object.values(outputs)) t.dispose();
    }
    pcm.fill(0);
    self.postMessage({type:'result',result:{...summarize(scores),scores,windows:scores.length,model:MODEL.name,revision:MODEL.revision}});
  } catch(error) { self.postMessage({type:'error',error:error.message || 'Local analysis failed.'}); }
};
