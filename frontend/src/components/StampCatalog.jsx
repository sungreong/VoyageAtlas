import { useMemo, useState } from 'react';
import { useModalDialog } from '../hooks/useModalDialog';
import { X, ChevronLeft, ChevronRight, Check, Search } from 'lucide-react';
import { buildPassport, countries } from '../utils/passport';
import { landmarks } from '../utils/stampLandmarks';
import { sceneNames } from '../utils/stampScenes';
import Seal from './Seal';
import './StampCatalog.css';

const pageSize = 12;
const sample = ['KR','JP','CN','TW','FR','GB','IN','AU','US','EG','BR','CA'];
const collection = countries.map(c => ({ ...c, motif:landmarks[c.code]?.[0] || sceneNames[c.code] }))
  .sort((a,b) => (sample.indexOf(a.code)<0 ? Infinity : sample.indexOf(a.code)) -
    (sample.indexOf(b.code)<0 ? Infinity : sample.indexOf(b.code)));

function StampPreview({ country, visit, onClose }) {
  const ref = useModalDialog();
  return <dialog ref={ref} className="stamp-preview" aria-label={country.name+' 도장 확대'}
    onKeyDown={e => e.stopPropagation()} onCancel={e => {e.preventDefault();onClose();}}
    onClick={e => {if (e.target===e.currentTarget) onClose();}}>
    <div className="stamp-paper">
      <button aria-label="확대 닫기" onClick={onClose}><X size={20}/></button>
      <Seal stamp={visit || country} country/>
      <strong>{country.name}</strong>
      <span>{country.motif}</span>
      <small>{visit ? visit.first.to_name+' · '+visit.visits.length+'회 도착' : '아직 방문하지 않은 곳이에요.'}</small>
    </div>
  </dialog>;
}

export default function StampCatalog({ events }) {
  const [selected,setSelected] = useState(null);
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('all');
  const [page,setPage] = useState(0);
  const visited = useMemo(() => new Map(buildPassport(events).stamps.map(s => [s.code,s])),[events]);
  const text = query.trim().toLowerCase();
  const matches = collection.filter(c =>
    (filter==='all' || visited.has(c.code)===(filter==='visited')) &&
    [c.code,c.name,c.motif].some(value => value.toLowerCase().includes(text)));
  const pages = Math.ceil(matches.length/pageSize);
  const current = Math.min(page, Math.max(0,pages-1));
  return <section className="stamp-catalog" aria-label="도장 도감">
    {selected && <StampPreview country={selected} visit={visited.get(selected.code)} onClose={() => setSelected(null)}/>}
    <div className="catalog-tools">
      <label><Search size={17}/><input type="search" placeholder="나라, 코드, 문양 검색" aria-label="도장 검색"
        value={query} onChange={e => {setQuery(e.target.value);setPage(0);}}/></label>
      <div className="catalog-filters">
        {[['all','전체 '+countries.length],['visited','방문 '+visited.size],['other','미방문']].map(([key,label]) =>
          <button key={key} aria-pressed={filter===key} onClick={() => {setFilter(key);setPage(0);}}>{label}</button>)}
      </div>
      <div className="catalog-pager">
        <button aria-label="이전 도감 페이지" disabled={!current} onClick={() => setPage(current-1)}><ChevronLeft size={18}/></button>
        <span aria-live="polite">{pages ? current+1 : 0} / {pages}</span>
        <button aria-label="다음 도감 페이지" disabled={current+1>=pages} onClick={() => setPage(current+1)}><ChevronRight size={18}/></button>
      </div>
    </div>
    <p>방문한 곳에는 첫 도착일이 찍혀요. 미리보기는 여행 기록에 포함되지 않아요.</p>
    <div className="stamp-paper">
      {!matches.length && <p role="status">조건에 맞는 도장이 없어요.</p>}
      {matches.slice(current*pageSize,current*pageSize+pageSize).map(c =>
        <figure key={c.code}>
          <button type="button" aria-label={c.name+' 도장 확대'} onClick={() => setSelected(c)}>
            <Seal stamp={visited.get(c.code) || c} country/>
          </button>
          <figcaption>{visited.has(c.code) && <Check size={15} aria-label="방문"/>}{c.name}</figcaption>
          <small>{c.motif}</small>
        </figure>)}
    </div>
  </section>;
}
