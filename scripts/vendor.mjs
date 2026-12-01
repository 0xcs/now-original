import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {MODEL} from '../extension/voice/math.js';
await fs.mkdir('extension/vendor',{recursive:true});
for(const name of ['ort.wasm.min.mjs','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'])await fs.copyFile(`node_modules/onnxruntime-web/dist/${name}`,`extension/vendor/${name}`);
for(const name of ['LICENSE','ThirdPartyNotices.txt']) {
  const response=await fetch(`https://cdn.jsdelivr.net/gh/microsoft/onnxruntime@v1.23.2/${name}`);
  if(!response.ok)throw Error(`Runtime license download failed: ${response.status}`);
  await fs.writeFile(`extension/vendor/${name==='LICENSE'?'ONNX-RUNTIME-LICENSE.txt':name}`,await response.text());
}
await fs.mkdir('extension/models',{recursive:true});
const path='extension/models/voice-tiny.onnx';
let data=await fs.readFile(path).catch(()=>null);
if(!data){
  const url=`https://huggingface.co/${MODEL.name}/resolve/${MODEL.revision}/onnx/model_quantized.onnx`;
  const response=await fetch(url);if(!response.ok)throw Error(`Model download failed: ${response.status}`);
  data=Buffer.from(await response.arrayBuffer());
}
if(crypto.createHash('sha256').update(data).digest('hex')!==MODEL.sha256)throw Error('Pinned model hash mismatch.');
await fs.writeFile(path,data);
console.log(`Vendored ONNX runtime and verified model (${(data.length/1e6).toFixed(1)} MB).`);
