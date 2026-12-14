import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const manifest=JSON.parse(fs.readFileSync('extension/manifest.json'));
for(const file of [manifest.background.service_worker,...manifest.content_scripts.flatMap(s=>s.js),'popup.js','popup-art.js','voice/background.js','voice/offscreen.js','voice/worker.js','voice/math.js','voice/cache.js','thumb/model.js','thumb/background.js']) execFileSync(process.execPath,['--check',`extension/${file}`]);
for(const file of [...manifest.content_scripts.flatMap(s=>s.css),manifest.action.default_popup]) if(!fs.existsSync(`extension/${file}`)) throw Error(`Missing ${file}`);
if(JSON.stringify(manifest.permissions)!=='["storage","activeTab","tabCapture","offscreen"]') throw Error('Unexpected permissions');
console.log('Manifest, packaged files, permissions and JavaScript syntax OK.');
