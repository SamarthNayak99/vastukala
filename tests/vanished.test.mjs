import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {lostPlaces,archiveUrl} from '../client/src/vanished.mjs';

test('every vanished landmark has a credited photograph, period map and bounded reconstruction',async()=>{
 assert.equal(new Set(lostPlaces.map(p=>p.id)).size,3);
 for(const place of lostPlaces){
  assert.ok(place.visible && place.inferred && place.credit && place.alt);
  assert.ok(place.events.length>=3 && place.sources.length);
  for(const [,source] of place.sources) assert.equal(new URL(source).protocol,'https:');
  for(const map of [true,false]){
   const path='client/public/vanished/'+(map?place.map:place.photo)+'.jpg';
   const {width,height,format}=await sharp(path).metadata();
   assert.equal(format,'jpeg');
   assert.match(archiveUrl(place,map),/^https:\/\/commons.wikimedia.org\/wiki\/File:/);
   if(map) {
    assert.deepEqual(place.dimensions,[width,height]);
    assert.ok(place.centre.every((point,i)=>point>0 && point<place.dimensions[i]));
   }
  }
 }
});
