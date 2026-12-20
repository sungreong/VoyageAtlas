import { useMemo, useState } from 'react';
import { Award, Star, Check, ArrowUpRight, Footprints, Plane, Map, Globe2, Camera } from 'lucide-react';
import { buildPassport } from '../utils/passport';
import './Passport.css';
import StampBook from './StampBook';

const medals = [Footprints, Plane, Map, Globe2, Camera];
const date = event => event.start_datetime.slice(0,10).replaceAll('-', '.');
export default function Passport({ events, onVisit, onTrip }) {
  const [year, setYear] = useState('');
  const years = useMemo(() => [...new Set(events.filter(e => e.start_datetime && new Date(e.start_datetime) <= new Date())
    .map(e => e.start_datetime.slice(0,4)))].sort().reverse(), [events]);
  const all = useMemo(() => buildPassport(events), [events]);
  const book = useMemo(() => year ? buildPassport(events.filter(e => e.start_datetime?.startsWith(year))) : all, [events, year, all]);
  const longest = book.longest?.event;
  return <div className="passport">
    <div className="passport-title">
      <h3>{year ? year+'년 여행 결산' : '나의 여행 여권'}</h3>
      <select aria-label="여행 결산 연도" value={year} onChange={e => setYear(e.target.value)}>
        <option value="">전체 기간</option>
        {years.map(y => <option value={y} key={y}>{y}년</option>)}
      </select>
    </div>
    <div className="passport-totals">
      {[[book.stamps.length,'방문 국가·지역'],[book.trips,'여행'],[book.km.toLocaleString()+' km','이동 거리'],[book.files,'사진·영상']].map(([value,label]) =>
        <div key={label}><small>{label}</small><strong>{value}</strong></div>)}
    </div>
    {longest && <button className="passport-longest" onClick={() => onVisit(longest)}>
      가장 긴 구간 · {longest.from_name} → {longest.to_name} · {book.longest.distance.toLocaleString()} km <ArrowUpRight size={15}/>
    </button>}
    <StampBook key={year} book={book} onVisit={onVisit} onTrip={onTrip}/>
    {!!book.missing && <p>국가 미확인 {book.missing}구간 · 여행 경로의 메모에서 국가를 지정해 주세요.</p>}
    <h4><Award size={18}/>누적 성취 배지</h4>
    <div className="passport-awards">{all.awards.map(([label,value,goal,unit],i) => {
      const Medal = medals[i];
      return (
      <div key={label} data-earned={value>=goal}>
        <span className="award-icon"><Medal size={24}/></span>
        <strong>{value>=goal && <Check size={15}/>}{label}</strong>
        <progress aria-label={label} max={goal} value={Math.min(goal,value)}/>
        <small>{Math.min(value,goal).toLocaleString()} / {goal.toLocaleString()}{unit}</small>
      </div>); })}</div>
    <h4><Star size={18}/>베스트 순간</h4>
    {!book.moments.length && <p>경유지나 사진에 별을 표시하면 이곳에 모입니다.</p>}
    <div className="passport-picks">
      {book.moments.map(({event,picks}) => <button key={event.id} onClick={() => onTrip(event)}>
        {picks.find(m => m.media_type !== 'video') && <img alt="" loading="lazy" src={picks.find(m => m.media_type !== 'video').url}/>}
        <strong>{event.to_name}</strong><small>{date(event)} · {picks.length ? '사진·영상 '+picks.length+'개' : '장소'}</small>
      </button>)}
    </div>
  </div>;
}
