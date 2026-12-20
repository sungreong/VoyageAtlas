import { countries, locate } from '../utils/passport';

export default function CountryField({ event, value, onChange }) {
  const detected = locate(event.to_lat, event.to_lng);
  const country = countries.find(c => c.code === detected);
  return <label>여권에 찍을 국가·지역
    <select value={value || ''} onChange={e => onChange(e.target.value || null)}>
      <option value="">자동 · {country?.name || '국가 미확인'}</option>
      {countries.map(c => <option value={c.code} key={c.code}>{c.name}</option>)}
    </select>
  </label>;
}
