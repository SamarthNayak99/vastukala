const sampleSize = 12;
const blockSize = 8;
export const rasterSize = sampleSize * blockSize;

export function colourGrid(rgba) {
 const pixels = [];
 for(let y = 0; y < rasterSize; y += blockSize) {
  for(let x = 0; x < rasterSize; x += blockSize) {
   const totals = [0,0,0];
   for(let row = 0; row < blockSize; row++) {
    for(let col = 0; col < blockSize; col++) {
     const at = ((y + row) * rasterSize + x + col) * 4;
     for(let channel = 0; channel < 3; channel++) totals[channel] += rgba[at + channel];
    }
   }
   pixels.push(...totals.map(total => Math.round(total / blockSize ** 2)));
  }
 }
 return pixels;
}

// Compare full-frame copies. The ratio rejects substantial crops, while the
// coarse colour grid tolerates resizing and ordinary compression.
export function rankPhotoMatches(pixels, ratio, index, decode) {
 const matches = [];
 for(const [key, referenceRatio, encoded] of index) {
  if(Math.abs(Math.log(ratio / referenceRatio)) > 0.035) continue;
  const reference = decode(encoded);
  let difference = 0;
  for(let i = 0; i < pixels.length; i++) difference += Math.abs(pixels[i] - reference[i]);
  const distance = difference / pixels.length;
  if(distance <= 7) matches.push({key, distance});
 }
 return matches.sort((a,b) => a.distance - b.distance || a.key.localeCompare(b.key)).slice(0, 6);
}
