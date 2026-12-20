import { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search, Trash2, X, Route, BookOpen } from 'lucide-react';
import { indexTrips, searchTrips } from '../utils/journeyLog';
import { useModalDialog } from '../hooks/useModalDialog';
import './EventManager.css';

const PAGE_SIZE = 12;

export default function EventManager({ voyage, trips, status, onClose, onRefresh, onSelectTrip, onAdd }) {
  const dialog = useModalDialog();
  const list = useRef(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('start');
  const [ascending, setAscending] = useState(false);
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => indexTrips(trips), [trips]);
  const results = useMemo(() => searchTrips(rows, query, sort, ascending), [rows, query, sort, ascending]);
  const pages = Math.ceil(results.length / PAGE_SIZE);
  const current = Math.max(0, Math.min(page, pages - 1));
  const visible = results.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);
  const go = next => {
    setPage(next);
    if (list.current) list.current.scrollTop = 0;
  };

  const remove = async trip => {
    const name = trip ? `‘${trip.title}’ 여행을` : `여행 기록 ${trips.length}개를 모두`;
    if (busy || !window.confirm(`${name} 삭제할까요? 이 작업은 되돌릴 수 없어요.`)) return;
    setBusy(true);
    setNotice('');
    try {
      if (trip) await voyage.management.deleteTrip(trip.id);
      else await voyage.management.clearAll();
      await onRefresh();
    } catch {
      setNotice('삭제하지 못했어요. 연결 상태를 확인한 뒤 다시 시도하세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={dialog} className="manager-overlay" aria-labelledby="log-heading"
      onCancel={e => { e.preventDefault(); onClose(); }}>
      <header>
        <BookOpen size={22} />
        <h2 id="log-heading">여행 기록</h2>
        <span>{trips.length}개</span>
        <button type="button" className="close-btn" aria-label="여행 기록 닫기" onClick={onClose}><X /></button>
      </header>
      <div className="manager-actions">
        <label className="manager-search">
          <Search size={18} />
          <input type="search" value={query} placeholder="여행, 도시, 날짜, 태그, 동행인 검색" aria-label="여행 기록 검색"
            onChange={e => { setQuery(e.target.value); go(0); }} />
        </label>
        <select aria-label="정렬 기준" value={sort} onChange={e => { setSort(e.target.value); go(0); }}>
          <option value="start">여행 날짜</option>
          <option value="created">등록 날짜</option>
          <option value="distance">이동 거리</option>
          <option value="legs">구간 수</option>
          <option value="title">여행 이름</option>
        </select>
        <button type="button" className="log-direction" onClick={() => { setAscending(!ascending); go(0); }}>
          {ascending ? <ArrowUp size={15}/> : <ArrowDown size={15}/>}
          {sort === 'start' || sort === 'created' ? (ascending ? '오래된 순' : '최신순') : (ascending ? '오름차순' : '내림차순')}
        </button>
        <small role="status">{query && `검색 결과 ${results.length}개`}</small>
      </div>
      {notice && <p role="alert">{notice}</p>}
      {status === 'error' && <p role="alert">목록을 갱신하지 못했어요. <button onClick={onRefresh}>다시 시도</button></p>}
      <div className="event-list" ref={list} aria-busy={status === 'loading'}>
        {!visible.length && (status === 'loading' ? <p role="status">여행 기록을 불러오는 중…</p> :
          status !== 'error' && <div className="log-empty">
            <p>{query ? '검색 결과가 없어요.' : '첫 여행을 기록해 보세요.'}</p>
            <button onClick={() => query ? setQuery('') : onAdd()}>{query ? '검색 초기화' : '여행 추가'}</button>
          </div>)}
        {visible.map(trip => (
          <div key={trip.id} className="manager-table-row">
            <button className="open-trip-btn" type="button" onClick={() => onSelectTrip(trip)}>
              <span className="log-place">
                <strong>{trip.title}</strong>
                <span title={trip.route}><Route size={15}/>{trip.route}</span>
              </span>
              <span className="log-period">{trip.period}</span>
              <span className="log-length">{trip.distance.toLocaleString('ko-KR')} km · {trip.legs}구간</span>
              <ChevronRight size={18}/>
            </button>
            <button className="delete-trip-btn" disabled={busy} aria-label={`${trip.title} 삭제`} onClick={() => remove(trip)}>
              <Trash2 size={16}/>
            </button>
          </div>
        ))}
      </div>
      <footer>
        {trips.length > 0 && <button className="log-clear" disabled={busy || status !== 'ready'} onClick={() => remove(null)}>전체 삭제</button>}
        {pages > 1 && <>
          <button disabled={!current} aria-label="이전 페이지" onClick={() => go(current - 1)}><ChevronLeft size={18}/></button>
          <span>{current + 1} / {pages}</span>
          <button disabled={current === pages - 1} aria-label="다음 페이지" onClick={() => go(current + 1)}><ChevronRight size={18}/></button>
        </>}
      </footer>
    </dialog>
  );
}
