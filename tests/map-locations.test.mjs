import test from 'node:test';
import assert from 'node:assert/strict';
import {mapLocations} from '../client/src/map-locations.mjs';

const site = {name:'Queen’s Bath', site:'Hampi', state:'Karnataka', map_latitude:'15.31444', map_longitude:'76.47167'};
const query = url => new URL(url).searchParams.get('query');

test('pin and record link use the complete monument point without rounding or mutating the catalogue', () => {
 const first = Object.freeze({...site, latitude:'15.320174', longitude:'76.470132'});
 const {records, groups} = mapLocations([first, {...first, latitude:'15.320175'}]);
 assert.equal(groups.length, 2);
 assert.deepEqual(groups[0].point, [15.320174, 76.470132]);
 assert.equal(groups[0].mapsUrl, 'https://www.google.com/maps/search/?api=1&query=15.320174%2C76.470132');
 assert.equal(records[0].mapsUrl, groups[0].mapsUrl);
 assert.equal(records[0].siteOnly, false);
});

test('shared pin opens the site while individual searches disambiguate names and escape special characters', () => {
 const {records, groups} = mapLocations([site, {...site, name:'A & B #1', latitude:'15.1200', longitude:null}]);
 assert.equal(groups.length, 1);
 assert.equal(groups[0].items.length, 2);
 assert.equal(query(groups[0].mapsUrl), '15.31444,76.47167');
 assert.equal(query(records[0].mapsUrl), 'Queen’s Bath, Hampi, Karnataka, India');
 assert.equal(query(records[1].mapsUrl), 'A & B #1, Hampi, Karnataka, India');
 assert.ok(records.every(record => record.siteOnly));
});

test('missing or invalid points never produce a fabricated pin', () => {
 const {records, groups} = mapLocations([
  {...site, map_latitude:null}, {...site, map_longitude:' '},
  {...site, latitude:91, longitude:0, map_longitude:181},
  {...site, map_latitude:'NaN'}, {...site, latitude:0, longitude:0}
 ]);
 assert.equal(groups.length, 1);
 assert.deepEqual(groups[0].point, [0,0]);
 assert.ok(records.slice(0,4).every(record=>record.position === null));
});
