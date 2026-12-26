import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeHeritageName,resolveHeritageName} from '../client/src/name-resolver.mjs';

test('normalization keeps Kannada signs distinct and folds punctuation, Latin accents and digits',()=>{
 assert.notEqual(normalizeHeritageName('ಹಂಪಿ'),normalizeHeritageName('ಹಂಪೆ'));
 assert.notEqual(normalizeHeritageName('ಕ'),normalizeHeritageName('ಕ್'));
 assert.equal(normalizeHeritageName('ವಿರೂಪಾಕ್ಷ'),normalizeHeritageName('ವಿರೂಪಾಕ್ಷ'.normalize('NFD')));
 assert.equal(normalizeHeritageName('  QUEEN’S   Bāth '),'queens bath');
 assert.equal(normalizeHeritageName('ಗುಹೆ ೩'),'ಗುಹೆ 3');
});

test('a shared alias ties with a canonical name, ahead of partial matches and without duplicates',()=>{
 const entry={site:'Example',siteKannada:[],kannada:[],aliases:[]};
 const items=[
  {...entry,name:'Old Temple Complex'},
  {...entry,name:'Temple',aliases:['Old Temple East','Old Temple']},
  {...entry,name:'Old Temple',aliases:['Old Temple West']}
 ];
 const hits=resolveHeritageName(items,'old temple');
 assert.deepEqual(hits.map(hit=>[hit.match.kind,hit.match.strength]),[
  ['alias','exact'],['name','exact'],['name','partial']
 ]);
 assert.equal(hits[0].match.text,'Old Temple');
 assert.deepEqual(resolveHeritageName([{...entry,name:'Cave 10'}],'Cave 1'),[]);
});
