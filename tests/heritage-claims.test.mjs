import {test} from 'node:test';
import assert from 'node:assert/strict';
import {captionSuggestions,mentionedMonuments,parsePeriod} from '../shared/heritage-claims.mjs';
import {colourGrid,rankPhotoMatches,rasterSize} from '../shared/claim-photos.mjs';
import index from '../research/claim-photo-index.json' with {type:'json'};
import manifest from '../research/media-manifest.json' with {type:'json'};

test('caption suggestions isolate simple claims and leave questions, negations and vicinity for review',()=>{
 assert.deepEqual(captionSuggestions('“Vittala Temple is in Belur and was built around 1500 CE.”'),{location:'Belur',date:'around 1500 CE'});
 assert.deepEqual(captionSuggestions('Is Vittala Temple in Belur?'),{});
 assert.deepEqual(captionSuggestions('Vittala Temple is not in Belur and was built around 1500 CE.'),{});
 assert.deepEqual(captionSuggestions('Vittala Temple stands near Hampi.'),{});
 assert.deepEqual(captionSuggestions('Dholavira was founded in c. 3000 BCE.'),{date:'c. 3000 BCE'});
 assert.deepEqual(captionSuggestions('Taj Mahal was built after 1600 CE.'),{});
});

test('monument mentions resolve aliases and longer names without guessing among shared names',()=>{
 const records=[
  {name:'Cave 1',slug:'cave-1',aliases:[]},
  {name:'Badami Cave 1',slug:'badami-cave-1',aliases:['Badami Cave One']},
  {name:'Pampapati Temple',slug:'temple-a',aliases:['Virupaksha Temple']},
  {name:'Virupaksha Temple',slug:'temple-b',aliases:[]}
 ];
 assert.deepEqual(mentionedMonuments('Badami Cave 1',records).map(record=>record.slug),['badami-cave-1']);
 assert.deepEqual(mentionedMonuments('Badami Cave 10',records),[]);
 assert.deepEqual(mentionedMonuments('Badami Cave One and Virupaksha Temple',records).map(record=>record.slug),['badami-cave-1','temple-a','temple-b']);
});

test('periods handle BCE, CE, centuries, ages and unsupported input',()=>{
 assert.deepEqual(parsePeriod('100 BCE–100 CE',2026),{from:-100,to:100,approximate:false});
 assert.deepEqual(parsePeriod('3000–1500 BCE',2026),{from:-3000,to:-1500,approximate:false});
 assert.deepEqual(parsePeriod('3rd century BC',2026),{from:-300,to:-201,approximate:false});
 assert.deepEqual(parsePeriod('16th century CE',2026),{from:1501,to:1600,approximate:false});
 assert.deepEqual(parsePeriod('AD 1117',2026),{from:1117,to:1117,approximate:false});
 assert.deepEqual(parsePeriod('about 2,026 years ago',2026),{from:-1,to:-1,approximate:true,referenceYear:2026});
 for(const value of ['0 CE','after 1500','100–200 BCE','sometime','2000 and 1970']) assert.equal(parsePeriod(value,2026),null);
});

test('the photo index covers approved archive assets and each sample retrieves its own asset without false pairs',()=>{
 assert.deepEqual(index.map(row=>row[0]).sort(),manifest.filter(photo=>photo.approved).map(photo=>photo.storage_key).sort());
 assert.equal(new Set(index.map(row=>row[0])).size,index.length);
 const blank = colourGrid(Buffer.alloc(rasterSize * rasterSize * 4));
 const decode = value => Buffer.from(value,'base64');
 for(const [key,ratio,sample] of index){
  const pixels = decode(sample);
  assert.equal(pixels.length,blank.length);
  assert.deepEqual(rankPhotoMatches(pixels,ratio,index,decode),[{key,distance:0}]);
 }
 const [key,ratio,sample] = index[0];
 const changed = decode(sample).map(value=>Math.min(255,value+3));
 assert.equal(rankPhotoMatches(changed,ratio,index,decode)[0].key,key);
 assert.ok(!rankPhotoMatches(changed,ratio*1.4,index,decode).some(match=>match.key===key));
 assert.deepEqual(rankPhotoMatches(blank,ratio,index,decode),[]);
});
