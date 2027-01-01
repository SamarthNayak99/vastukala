import test from 'node:test';
import assert from 'node:assert/strict';
import {distanceKm,itinerary,searchLink,directions,nearbyAttractions} from '../shared/travel.mjs';

const a={slug:'a',site_id:1,position:[15,76]},b={...a,slug:'b'};
const c={slug:'c',site_id:2,position:[15.1,76]},d={slug:'d',site_id:3,position:[17,76]};
test('nearby sights use stable IDs, sort by distance and skip duplicates or distant pins',()=>{
 const places=['Museum','Gallery','museum','Other','Anchor'].map((name,i)=>({
  name,kind:'museum',ref:'node/'+i,lat:[15.3,15.1,15.2,17,15.05][i],lon:76
 }));
 const sights=nearbyAttractions({...a,name:'Anchor'},places);
 assert.deepEqual(sights.map(x=>x.slug),['osm-node-1','osm-node-2']);
 assert.deepEqual(nearbyAttractions({},places),[]);
 assert.deepEqual(itinerary([a],a,'osm-node-3',sights).stops,[a]);
});
test('plans keep the chosen order, deduplicate stops and discard unavailable or distant selections',()=>{
 const places=[a,b,c,d];
 assert.deepEqual(itinerary(places,b,null).stops.map(r=>r.slug),['b','a']);
 assert.deepEqual(itinerary(places,a,'c,d,b,b,unknown').stops.map(r=>r.slug),['c','b']);
 assert.deepEqual(itinerary(places,a,'unknown').stops,[a]);
 assert.deepEqual(itinerary(places,a,null).nearby.map(r=>r.slug),['c']);
 assert.equal(distanceKm(a.position,b.position),0);
 assert.ok(Math.abs(distanceKm(a.position,c.position)-11.12)<.01);
});
test('hotel lookup and directions use the selected point and fall back to names',()=>{
 assert.equal(new URL(searchLink(a,'Hotels')).searchParams.get('query'),'Hotels near 15,76');
 assert.equal(new URL(directions(c)).searchParams.get('destination'),'15.1,76');
 const item={name:'A & B',site:'City',state:'Region',siteOnly:true};
 assert.equal(new URL(directions(item)).searchParams.get('destination'),'A & B, City, Region, India');
 assert.equal(itinerary([item],item,null).nearby.length,0);
});
