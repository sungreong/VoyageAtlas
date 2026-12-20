import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPassport, locate } from '../src/utils/passport.js';
import { journalData } from '../src/utils/tripJournal.js';

const leg = { trip_id:1, from_lat:37.56, from_lng:126.98, to_lat:35.68, to_lng:139.69, start_datetime:'2024-01-01' };

test('offline country, future legs, repeated stops and awards', () => {
  assert.equal(locate(37.56,126.98),'KR');
  const book = buildPassport([{...leg,start_datetime:'2024-03-01'},leg,
    {...leg,start_datetime:'2030-01-01'}],new Date('2025-01-01'));
  assert.equal(book.stamps.length,1);
  assert.equal(book.stamps[0].code,'JP');
  assert.equal(book.stamps[0].first,leg);
  assert.equal(book.stamps[0].visits.length,2);
  assert.equal(book.trips,1);
  assert.equal(book.awards[1][1],1);
  assert.ok(book.km>2000);
});
test('manual overrides, unknown location, favorite photos and weather', () => {
  const unknown = {...leg,to_lat:0,to_lng:0};
  const book = buildPassport([unknown, {...unknown,journal:{country:'KR',temperature:0},media_list:[{id:42,favorite:true}]}]);
  assert.equal(book.stamps[0].code,'KR');
  assert.equal(book.missing,1);
  assert.equal(book.moments[0].picks[0].id,42);
  assert.equal(book.awards[1][1],0);
});
test('journal normalization and expenses', () => {
  const data = journalData({tags:' 맛집, 맛집 , ,가족',companions:'준， 민',expenses:{food:'2400'}});
  assert.deepEqual(data.tags,['맛집','가족']);
  assert.deepEqual(data.companions,['준','민']);
  assert.equal(data.expenses.food,2400);
  assert.throws(()=>journalData({expenses:{food:-1}}));
});

test('group repeated city stamps by country and maintain first visit order', () => {
  const same = {...leg,to_name:'도쿄'};
  const result = buildPassport([same,{...same,start_datetime:'2024-03-01'}, {...same,to_name:'오사카'},
    {...same,journal:{country:'KR'}}]);
  assert.equal(result.cities.length,3);
  assert.equal(result.cities[0].visits.length,2);
  assert.equal(result.cities[0].first,same);
  assert.equal(result.stamps[0].visits.length,3);
});

test('distinct regional stamps do not grant a border crossing within one country', () => {
  const hongKong = { ...leg, from_lat:39.9, from_lng:116.4, to_lat:22.28, to_lng:114.16 };
  const macau = {...hongKong,to_lat:22.19,to_lng:113.54};
  const result = buildPassport([hongKong,macau]);
  assert.deepEqual(result.stamps.map(s => s.code),['HK','MO']);
  assert.equal(result.awards[1][1],0);
});
