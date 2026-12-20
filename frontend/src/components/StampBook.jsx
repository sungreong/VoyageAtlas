import { useState } from 'react';
import { ChevronLeft, ChevronRight, Globe2, BookOpen } from 'lucide-react';
import Seal from './Seal';
import { landmarks } from '../utils/stampLandmarks';
import './StampBook.css';

const date = event => event.start_datetime.slice(0,10).replaceAll('-', '.');
const PAGE = 6;
export default function StampBook({ book, onVisit, onTrip }) {
  const [country,setCountry] = useState(false);
  const [page,setPage] = useState(0);
  const [choice,setChoice] = useState(0);
  const [visit,setVisit] = useState(0);
  const list = country ? book.stamps : book.cities;
  const pages = Math.ceil(list.length/PAGE);
  const current = list[choice] || list[0];
  const event = current?.visits[visit] || current?.first;
  const photo = event?.media_list?.find(m => m.favorite && m.media_type !== 'video')
    || event?.media_list?.find(m => m.media_type !== 'video');
  const weather = [event?.journal?.weather, event?.journal?.temperature != null && event.journal.temperature+'°C'].filter(Boolean).join(' · ');
  function flip(next) {
    setPage(next);
    setChoice(next*PAGE);
    setVisit(0);
  }
  function press(e, index) {
    setChoice(index);
    setVisit(0);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const seal = e.currentTarget.querySelector('svg');
    seal.getAnimations().forEach(a => a.cancel());
    seal.animate([{scale:'1.28',opacity:.15},{scale:'.93',opacity:1,offset:.44},
      {scale:'1.04',offset:.71},{scale:'1'}], {duration:350,easing:'ease-out'});
  }
  if (!book.visits) return <p>여행 날짜가 되면 첫 스탬프가 찍혀요.</p>;
  return <section className="stamp-book" aria-label="방문 스탬프">
    <div className="stamp-paper">
      <div className="stamp-heading">
        <div role="group" aria-label="스탬프 종류">
          {[false,true].map(region => <button key={String(region)} aria-pressed={country===region}
            onClick={() => {setCountry(region); flip(0);}}>
            {region ? '국가·지역 '+book.stamps.length : '도시 '+book.cities.length}
          </button>)}
        </div>
        <span>VOYAGE ATLAS</span>
      </div>
      <div className="passport-stamps" data-count={Math.min(PAGE,list.length-page*PAGE)} key={country+'-'+page}>
        {list.slice(page*PAGE,page*PAGE+PAGE).map((stamp,i) => {
          const index = page*PAGE+i;
          return <button key={stamp.key || stamp.code} type="button" aria-pressed={stamp===current}
            aria-label={stamp.name+' 스탬프 · '+stamp.visits.length+'회 방문'} onClick={e => press(e,index)}>
            <Seal stamp={stamp} country={country} selected={stamp===current ? event : null}/>
            <span>{country ? (stamp===current ? event : stamp.first).to_name : stamp.region} · {stamp.visits.length}회</span>
          </button>;
        })}
      </div>
      {!list.length && <p>경유지 메모에서 국가를 선택하면 스탬프가 생겨요.</p>}
      <div className="stamp-foot">
        <span>도장을 눌러 방문 기록 보기</span>
        {pages>1 && <div><button disabled={!page} aria-label="이전 스탬프" onClick={() => flip(page-1)}><ChevronLeft size={18}/></button>
          <b>{page+1} / {pages}</b>
          <button disabled={page+1>=pages} aria-label="다음 스탬프" onClick={() => flip(page+1)}><ChevronRight size={18}/></button></div>}
      </div>
    </div>
    {event && <div className="stamp-detail">
      {photo && <img className="stamp-photo" src={photo.url} alt={event.to_name+' 여행 사진'} decoding="async"/>}
      <div aria-live="polite">
        <small>{country ? current.name : current.region} · {date(event)}</small>
        <strong>{event.from_name} → {event.to_name}</strong>
        {country && landmarks[current.code] && <small className="seal-name">도장 문양 · {landmarks[current.code][0]}</small>}
        {weather && <small>{weather}</small>}
        {event.note && <p>{event.note}</p>}
      </div>
      {current.visits.length>1 && <select aria-label="방문 차수" value={visit} onChange={e => setVisit(Number(e.target.value))}>
        {current.visits.map((v,i) => <option key={v.id} value={i}>{i+1}번째 · {date(v)}</option>)}
      </select>}
      <div className="stamp-actions">
        {event.trip_id!=null && <button onClick={() => onTrip(event)}><BookOpen size={16}/>여행 기록</button>}
        <button onClick={() => onVisit(event)}><Globe2 size={16}/>지구본</button>
      </div>
    </div>}
  </section>;
}
