import { borders, iso1A2Code } from '@rapideditor/country-coder';
import { calculateDistance } from '../utils.js';

const names = new Intl.DisplayNames(['ko'], { type: 'region' });
const regionName = code => code === 'CQ' ? '사크섬' : names.of(code);
const parents = new Map(borders.features.map(({properties:p}) => [p.iso1A2,p.country])
  .filter(([code,parent]) => code && parent));
export const countries = [...new Set(borders.features.map(f => f.properties.iso1A2)
  .filter(code => /^[A-Z]{2}$/.test(code)))].map(code => ({ code, name: regionName(code) }))
  .sort((a,b) => a.name.localeCompare(b.name, 'ko'));

export function locate(lat, lng, level = 'territory') {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) return null;
  return iso1A2Code([lng, lat], {level}) || null;
}

export function buildPassport(events, today = new Date()) {
  const stamps = new Map();
  const cities = new Map();
  const trips = new Set();
  const moments = [];
  let km = 0, missing = 0, abroad = false, files = 0, longest = null;
  const visits = events.filter(e => e.start_datetime && new Date(e.start_datetime) <= today)
    .sort((a,b) => new Date(a.start_datetime) - new Date(b.start_datetime));
  for (const e of visits) {
    const code = e.journal?.country || locate(e.to_lat, e.to_lng);
    if (!abroad && code) {
      const origin = locate(e.from_lat, e.from_lng, 'country');
      const destination = parents.get(code) || code;
      if (origin && destination !== origin) abroad = true;
    }
    if (e.trip_id != null) trips.add(e.trip_id);
    const distance = calculateDistance(e.from_lat,e.from_lng,e.to_lat,e.to_lng);
    if (Number.isFinite(distance) && distance > 0) {
      km += distance;
      if (!longest || distance > longest.distance) longest = { event:e, distance };
    }
    files += e.media_list?.length || 0;
    const picks = (e.media_list || []).filter(m => m.favorite);
    if (picks.length || e.journal?.favorite) moments.push({ event:e, picks });
    const city = e.to_name?.trim() || '이름 없는 도착지';
    const cityKey = [code || '-', city.normalize().toLowerCase()].join('/');
    if (!cities.has(cityKey)) cities.set(cityKey, {
      key:cityKey, code, name:city, region:code ? regionName(code) : '국가 미확인', first:e, visits:[]
    });
    cities.get(cityKey).visits.push(e);
    if (!code) { missing++; continue; }
    if (!stamps.has(code)) stamps.set(code, { code, name:regionName(code), first:e, visits:[] });
    stamps.get(code).visits.push(e);
  }
  const awards = [
    ['첫 발자국', visits.length, 1, '구간'],
    ['국경을 넘어', Number(abroad), 1, '회'],
    ['열 나라 여행자', stamps.size, 10, '개국'],
    ['지구 한 바퀴', km, 40075, 'km'],
    ['추억 수집가', files, 50, '개']
  ];
  return { cities:[...cities.values()], stamps:[...stamps.values()], visits:visits.length, trips:trips.size, files, longest, moments, km, missing, awards };
}
