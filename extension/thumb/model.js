export const THUMB_MODEL = Object.freeze({
  name:'TensorFold/detectra-v1',
  revision:'2bbc31161daa46932e05ee6f96e7016ee817bbde',
  sha256:'1414b9aafaa01a644ed706224973f09b53a1388282104409862df9893b1b962b',
  file:'detectra-v3.onnx'
});
export const SIDE = 384;

// Center, then each side of a wide composition. Require a second nearby
// crop to agree. These are correlated model scores, not verified labels.
export async function suspectArtwork(score,small=false) {
  const cutoff=small ? 0.95 : 0.85;
  for (const position of [0.5,0,1]) {
    const first = await score(position,false);
    if (!Number.isFinite(first) || first < cutoff) continue;
    const second = await score(position === 0.5 ? 0.5 : position === 0 ? 0.16 : 0.84,position === 0.5);
    if (Number.isFinite(second) && second >= cutoff) return true;
  }
  return false;
}

export function normalizePixels(rgba) {
  const plane = SIDE * SIDE;
  if (rgba.length !== plane*4) throw Error('Unexpected thumbnail size');
  const input = new Float32Array(3*plane);
  for (let i=0; i<plane; i++) {
    input[i] = (rgba[4*i]/255 - .485)/.229;
    input[plane+i] = (rgba[4*i+1]/255 - .456)/.224;
    input[2*plane+i] = (rgba[4*i+2]/255 - .406)/.225;
  }
  return input;
}
