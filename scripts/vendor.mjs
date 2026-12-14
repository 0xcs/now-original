import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {MODEL,SPEECH} from '../extension/voice/math.js';
import {THUMB_MODEL} from '../extension/thumb/model.js';
await fs.mkdir('extension/vendor',{recursive:true});
for(const name of ['ort.wasm.min.mjs','ort.wasm.bundle.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])await fs.copyFile(`node_modules/onnxruntime-web/dist/${name}`,`extension/vendor/${name}`);
for(const name of ['LICENSE','ThirdPartyNotices.txt']) {
  const response=await fetch(`https://cdn.jsdelivr.net/gh/microsoft/onnxruntime@v1.23.2/${name}`);
  if(!response.ok)throw Error(`Runtime license download failed: ${response.status}`);
  await fs.writeFile(`extension/vendor/${name==='LICENSE'?'ONNX-RUNTIME-LICENSE.txt':name}`,await response.text());
}
await fs.mkdir('extension/models',{recursive:true});
for (const [model,local,remote] of [[MODEL,'voice-tiny.onnx','onnx/model_quantized.onnx'],[THUMB_MODEL,THUMB_MODEL.file,'model.onnx']]) {
  const path='extension/models/'+local;
  let data=await fs.readFile(path).catch(()=>null);
  if(!data){
    const url=`https://huggingface.co/${model.name}/resolve/${model.revision}/${remote}`;
    const response=await fetch(url);if(!response.ok)throw Error(`Model download failed: ${response.status}`);
    data=Buffer.from(await response.arrayBuffer());
  }
  if(crypto.createHash('sha256').update(data).digest('hex')!==model.sha256)throw Error('Pinned model hash mismatch: '+local);
  await fs.writeFile(path,data);
  console.log(`Verified ${local} (${(data.length/1e6).toFixed(1)} MB).`);
}
const geist='https://cdn.jsdelivr.net/npm/@fontsource-variable/geist@5.2.8/';
for (const [file,url,hash] of [
  ['models/silero.onnx',`https://raw.githubusercontent.com/snakers4/silero-vad/${SPEECH.revision}/src/silero_vad/data/silero_vad.onnx`,SPEECH.sha256],
  ['vendor/geist.woff2',geist+'files/geist-latin-wght-normal.woff2','0cbbe6286a00f356e98980783cc950a9b693751e04aedfb97d9526ff6dc2b316'],
  ['vendor/GEIST-LICENSE.txt',geist+'LICENSE','cc27b0f563500a9e0658866241d06d05ef20a9efbf8bac47fe0499a65ede5952']
]) {
  const path='extension/'+file;
  let bytes=await fs.readFile(path).catch(()=>null);
  if(!bytes) {
    const response=await fetch(url);
    if(!response.ok) throw Error('Could not download '+file);
    bytes=Buffer.from(await response.arrayBuffer());
  }
  if(crypto.createHash('sha256').update(bytes).digest('hex')!==hash)throw Error('Hash mismatch: '+file);
  await fs.writeFile(path,bytes);
}
