export const SAMPLE_RATE = 16000;
export const WINDOW_SAMPLES = 64000;
export const SPEECH = Object.freeze({
  revision:'446da2ad95fc90d67a3b12e12ea3f5410b9b3ec4',
  sha256:'f6f4407b41e05e277e7f5cfd9b9ae957b1dfe763c6076a934734c0b448e09b31',
  frame:512,
  context:64
});
export function speechCoverage(probabilities) {
  if (probabilities.length !== WINDOW_SAMPLES/SPEECH.frame ||
      !probabilities.every(p=>Number.isFinite(p) && p>=0 && p<=1)) throw Error('Invalid speech detector output.');
  return probabilities.filter(p=>p>=0.5).length * SPEECH.frame / SAMPLE_RATE;
}
export const MODEL = Object.freeze({
  name: 'Tamarillo/voice-deepfake-guard-tiny-en',
  revision: 'fee436a2d9eeac932364fd7a3d46ac1709db934c',
  sha256: 'a351401186c99be405c9570239dae219bcbffd2003c504e589e58d907aa4468e',
  temperature: 1.9134,
  threshold: 0.5274
});
export function prepareWindow(samples) {
  if (samples.length !== WINDOW_SAMPLES) throw Error('A complete four-second window is required.');
  let mean = 0, power = 0;
  for (const x of samples) {
    if (!Number.isFinite(x)) throw Error('Invalid audio samples.');
    mean += x; power += x*x;
  }
  mean /= samples.length;
  const variance = Math.max(0, power/samples.length - mean*mean);
  // Energy screening only, NOT speech recognition / VAD.
  if (Math.sqrt(variance) < 0.003) return null;
  const scale = Math.sqrt(variance + 1e-7);
  return Float32Array.from(samples, x=>(x-mean)/scale);
}
export function syntheticScore(logits) {
  if (logits.length !== 2 || ![...logits].every(Number.isFinite)) throw Error('Unexpected model output.');
  return 1/(1+Math.exp((logits[1]-logits[0])/MODEL.temperature));
}
export function summarize(scores) {
  if (!scores.every(x=>Number.isFinite(x) && x>=0 && x<=1)) throw Error('Invalid model scores.');
  const positive = scores.filter(x=>x >= MODEL.threshold).length;
  if (scores.length < 2) return {verdict:'inconclusive', text:'Not enough speech. Try a part with continuous narration and little background music.'};
  if (positive === scores.length) return {verdict:'possible-synthetic',text:'Possible synthetic voice — the analyzed samples agree.'};
  if (positive > 0) return {verdict:'inconclusive',text:'Mixed signals — samples disagree. Try another speech segment.'};
  return {verdict:'no-strong-signal',text:'No consistent synthetic-voice signal. This does not verify a human voice.'};
}
