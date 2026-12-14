import {MODEL} from './math.js';
export const CACHE_TTL=7*24*3600000;
export const CACHE_LIMIT=200;
const POLICY=2; // Only use results that passed through the speech detector.
export function prune(entries,now=Date.now()) {
  return (Array.isArray(entries)?entries:[]).filter(e=>e && /^[\w-]{11}$/.test(e.videoId) && e.revision===MODEL.revision && e.policy===POLICY && Number.isFinite(e.start) && e.start>=0 && e.result && now>=e.checkedAt && now-e.checkedAt<CACHE_TTL).sort((a,b)=>b.checkedAt-a.checkedAt).slice(0,CACHE_LIMIT);
}
export function lookup(entries,videoId,start,now=Date.now()) {
  return prune(entries,now).find(e=>e.videoId===videoId && Math.abs(e.start-start)<=2);
}
export function remember(entries,entry,now=Date.now()) {
  return prune([{...entry,revision:MODEL.revision,policy:POLICY,checkedAt:now},...prune(entries,now).filter(e=>e.videoId!==entry.videoId || Math.abs(e.start-entry.start)>2)],now);
}
