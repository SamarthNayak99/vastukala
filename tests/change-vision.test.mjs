import assert from 'node:assert/strict';
import {test} from 'node:test';
import cv from '@techstark/opencv-js';
import sharp from 'sharp';
import {comparePhotos,differences,sharedFrame,summarize} from '../client/src/change/vision.mjs';

await new Promise(done=>cv.then(()=>done()));
async function frame(name) {
  const {data,info:{width,height}}=await sharp('client/public/changes/'+name+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  return {data,width,height};
}

test('shared frame never includes invalid padding',()=>{
  const mask=Uint8Array.from([0,255,255,0,255,255,255,0,0,255,255,255]);
  assert.deepEqual(sharedFrame(mask,4,3),{x:1,y:0,w:2,h:3,area:6});
});

test('local contrast ignores uniform exposure shifts and detects missing texture',()=>{
  const width=200,height=160;
  const a=Uint8Array.from({length:width*height},(_,i)=>((i*129+i*i)%173)+10);
  const b=a.map(v=>v+30);
  const analyze=()=>summarize({...differences(a,b,width,height),width,height},.5);
  assert.equal(analyze().flags.length,0);
  for(let y=40;y<100;y++) b.fill(100,y*width+45,y*width+130);
  const {flags,focus}=analyze();
  assert.ok(flags.length>80 && focus.length);
  assert.ok(flags.every(({x,y})=>x>=40 && x<=135 && y>=35 && y<=105));
});

test('unchanged photograph has no flagged samples',async()=>{
  const a=await frame('taj-feb');
  const result=comparePhotos(cv,a,a);
  assert.equal(result.coverage,100);
  assert.equal(summarize(result,.52).flags.length,0);
});

test('different buildings and featureless images fail closed',async()=>{
  const a=await frame('taj-apr');
  for (const b of [await frame('badami-2013'),{...a,data:Buffer.alloc(a.data.length,255)}])
    assert.throws(()=>comparePhotos(cv,a,b),/Too few reliable landmarks/);
});

import {studies,chronology} from '../client/src/change/studies.mjs';
for (const study of studies) test(study.subject+' • every dated pair registers on the actual WebPs',async()=>{
  assert.deepEqual(study.photos,chronology(study.photos.toReversed()));
  for (const [i,a] of study.photos.entries()) {
    assert.ok(a.author && a.license && a.note && new URL(a.source).protocol==='https:');
    for (const b of study.photos.slice(i+1)) {
      assert.ok(a.date<b.date);
      const source=await frame(a.id);
      const r=comparePhotos(cv,source,await frame(b.id));
      for (const y of [0,Math.floor(r.height/2),r.height-1]){
        const offset=((r.crop.y+y)*source.width+r.crop.x)*4;
        assert.ok(source.data.subarray(offset,offset+4*r.width).equals(r.before.subarray(y*r.width*4,(y+1)*r.width*4)));
      }
      assert.ok(r.matched>=14 && r.error<3.5 && r.coverage>=25);
      assert.ok(summarize(r,.52).flags.length>0);
    }
  }
});

test('practice files have unique digests for local date and attribution lookup',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {createHash}=await import('node:crypto');
  const known=JSON.parse(await readFile('client/src/change/known-photos.json'));
  const images=studies.flatMap(study=>study.photos);
  assert.equal(new Set(Object.values(known)).size,images.length);
  for (const photo of images)
    assert.equal(createHash('sha256').update(await readFile('client/public'+photo.src)).digest('hex'),known[photo.id]);
});
