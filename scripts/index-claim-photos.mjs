import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import manifest from '../research/media-manifest.json' with {type:'json'};
import {colourGrid,rasterSize} from '../shared/claim-photos.mjs';

const index = [];
for(const {storage_key: key} of manifest.filter(photo => photo.approved).sort((a,b) => a.storage_key.localeCompare(b.storage_key))) {
 const image = sharp(fileURLToPath(new URL(`../media/display/${key}-480.webp`, import.meta.url)));
 const {width, height} = await image.metadata();
 const rgba = await image.flatten({background:'#ffffff'}).toColourspace('srgb')
  .resize(rasterSize, rasterSize, {fit:'fill'}).ensureAlpha().raw().toBuffer();
 index.push([key, Number((width / height).toFixed(5)), Buffer.from(colourGrid(rgba)).toString('base64')]);
}
await writeFile(new URL('../research/claim-photo-index.json', import.meta.url),
 `[\n${index.map(row => JSON.stringify(row)).join(',\n')}\n]\n`);
console.log(`Indexed ${index.length} approved archive photographs.`);
