import test from 'node:test';
import assert from 'node:assert/strict';
import {experimentInputs} from '../client/src/demo-examples.mjs';
import {experiments} from '../client/src/construction.mjs';
import {loadDataset} from '../research/dataset.mjs';

const [screen,quake,tank,arch]=experiments;
test('screen flow stops when closed and scales with both area and airspeed',()=>{
 assert.equal(screen.run(0,2).value,0);
 assert.equal(screen.run(50,0).value,0);
 assert.equal(screen.run(50,2).value,2);
});
test('positive damping limits displacement at the natural frequency',()=>{
 assert.equal(quake.run(2,5).value,100);
 assert.ok(quake.run(2,35).value<quake.run(2,5).value);
 assert.ok(quake.run(1,5).value<quake.run(2,5).value);
});
test('storm runoff is conserved before and after spill',()=>{
 for(const rain of [0,4,50,100]){
  const {value,spill}=tank.run(rain,20);
  assert.ok(value<=20 && spill>=0);
  assert.equal(value+spill,rain*.75);
 }
 assert.equal(tank.run(40,25).spill,5);
});
test('doubling arch rise halves thrust at fixed span and loading',()=>{
 assert.equal(arch.run(2,8).value,50);
 assert.equal(arch.run(4,8).value,25);
});
test('lab examples reference sources and actual monument slugs and all endpoints are finite',async()=>{
 const {buildings}=await loadDataset();
 for(const experiment of experiments){
  if(experiment.slug) assert.ok(buildings.some(b=>b.slug===experiment.slug));
  assert.ok(experiment.source[1].startsWith('https://'));
  const [a,b]=experiment.controls;
  for(const x of [a[1],a[2],a[4]])for(const y of [b[1],b[2],b[4]])
   assert.ok(Number.isFinite(experiment.run(x,y).value));
 }
});

test('each construction demo changes one valid control and shows a different result',()=>{
 for(const experiment of experiments){
  const baseline=experiment.controls.map(row=>row[4]);
  const values=experimentInputs[experiment.id];
  assert.equal(values.length,baseline.length);
  assert.equal(values.filter((v,i)=>v!==baseline[i]).length,1);
  experiment.controls.forEach(([,min,max,step],i)=>{
   assert.ok(values[i]>=min&&values[i]<=max);
   assert.ok(Number.isInteger((values[i]-min)/step));
  });
  const result=experiment.run(...values).value;
  assert.ok(Number.isFinite(result));
  assert.notEqual(result,experiment.run(...baseline).value);
 }
});
