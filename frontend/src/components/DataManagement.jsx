import { useMemo, useState } from 'react';
import { X, Pencil, Trash2, Calendar, Image as Images, ChevronDown, Search, RotateCcw, ArrowRight,
  Repeat2, Map as MapIcon, Plane, TrainFront, Ship, Car, SlidersHorizontal, Undo2 } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { timingLabel } from '../utils/journeyTime';
import './DataManagement.css';
import EditEventModal from './EditEventModal';
import { calculateDistance, formatDistance } from '../utils';

const TRANSPORT_LABELS = {
  plane: '비행기',
  train: '기차',
  car: '자동차',
  ground: '자동차',
  ship: '배',
  bus: '버스'
};

const icons = { plane: Plane, car: Car, ground: Car, bus: Car, train: TrainFront, ship: Ship };
const filters = [['all','전체',MapIcon], ['round','왕복',Repeat2], ['one_way','편도',ArrowRight], ['media','미디어',Images]];

function ConfirmChange({ action, cancel, submit }) {
  const dialog = useModalDialog();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <dialog ref={dialog} className="travel-admin admin-confirm" aria-labelledby="change-title"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); if (!busy) cancel(); }}>
    <h2 id="change-title">{action.title}</h2>
    <p>{action.description}</p>
    {error && <p role="alert">{error}</p>}
    <footer>
      <button disabled={busy} onClick={cancel}>취소</button>
      <button className={action.remove ? 'danger' : 'primary'} disabled={busy} onClick={async () => {
        setBusy(true);
        try { await submit(); } catch {
          setBusy(false);
          setError('변경하지 못했어요. 연결을 확인하고 다시 시도하세요.');
        }
      }}>{busy ? '처리 중…' : action.label}</button>
    </footer>
  </dialog>;
}

const DataManagement = ({ management, events = [], trips = [], onClose, onRefresh }) => {
  const dialog = useModalDialog();
  const [editingEvent, setEditingEvent] = useState(null);
  const [action, setAction] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [datesOpen, setDatesOpen] = useState(false);
  const [limit, setLimit] = useState(20);
  const [sortMode, setSortMode] = useState('date_desc');
  const [tripTypeFilter, setTripTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [managerNotice, setManagerNotice] = useState('');

  const handleSave = async ({ id, ...payload }) => {
    await management.updateEvent(id, payload);
    setEditingEvent(null);
    setManagerNotice('구간을 수정했습니다.');
    await onRefresh();
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString('ko-KR');
  };

  const formatTransport = (transport) => TRANSPORT_LABELS[transport] || transport || '이동수단 미지정';
  const normalizeCity = (city) => (city || '').trim().toLowerCase();
  const toTime = (dateStr) => {
    const time = dateStr ? new Date(dateStr).getTime() : 0;
    return Number.isNaN(time) ? 0 : time;
  };
  const toTripNumber = (tripId) => {
    const value = Number(tripId);
    return Number.isFinite(value) ? value : -1;
  };
  const formatEventTitle = (title, toName) => {
    if (!title) return '';

    const flightMatch = title.match(/^Flight to\s+(.+)$/i);
    if (flightMatch) return `${flightMatch[1]}행 비행`;

    const visitMatch = title.match(/^Visit to\s+(.+)$/i);
    if (visitMatch) return `${visitMatch[1]} 방문`;

    if (title === `Flight to ${toName}`) return `${toName}행 비행`;
    return title;
  };

  const baseTripGroups = useMemo(() => {
    const grouped = new Map();
    const byId = new Map(trips.map(trip => [String(trip.id), trip]));

    events.forEach((event) => {
      const key = event.trip_id ?? 'unassigned';
      if (!grouped.has(key)) {
        grouped.set(key, {
          id: key,
          label: byId.get(String(key))?.title || (event.trip_id ? `여행 ${event.trip_id}` : '미분류 여행'),
          events: []
        });
      }
      grouped.get(key).events.push(event);
    });

    return Array.from(grouped.values())
      .map((trip) => {
        const orderedEvents = [...trip.events].sort((a, b) => {
          return new Date(a.start_datetime || 0) - new Date(b.start_datetime || 0);
        });
        const firstEvent = orderedEvents[0];
        const lastEvent = orderedEvents[orderedEvents.length - 1];
        const origin = firstEvent?.from_name || '미지정';
        const finalStop = lastEvent?.to_name || '미지정';
        const isRoundTrip = trip.id !== 'unassigned' && firstEvent.from_name && lastEvent.to_name && orderedEvents.length > 1 && normalizeCity(origin) === normalizeCity(finalStop);
        const destinationStops = orderedEvents
          .map((event) => event.to_name)
          .filter((city) => city && normalizeCity(city) !== normalizeCity(origin));
        const uniqueStops = [...new Set(destinationStops)];
        const primaryStops = uniqueStops.slice(0, 2).join(' · ');
        const hiddenStopCount = Math.max(uniqueStops.length - 2, 0);
        const routeSummary = isRoundTrip && primaryStops
          ? `${origin} ↔ ${primaryStops}${hiddenStopCount ? ` +${hiddenStopCount}` : ''}`
          : `${origin} → ${finalStop}`;
        const mediaCount = orderedEvents.reduce((sum, event) => sum + (event.media_list?.length || 0), 0);
        const distance = orderedEvents.reduce((sum, event) => (
          sum + calculateDistance(event.from_lat, event.from_lng, event.to_lat, event.to_lng)
        ), 0);

        const searchable = [
          trip.label,
          ...(byId.get(String(trip.id))?.journal?.tags || []),
          ...(byId.get(String(trip.id))?.journal?.companions || []),
          routeSummary,
          ...orderedEvents.flatMap((event) => [
            event.id,
            event.title, event.note,
            formatEventTitle(event.title, event.to_name),
            event.from_name,
            event.to_name,
            formatTransport(event.transport),
            event.trip_id
          ])
        ].join(' ').toLowerCase();

        return {
          ...trip,
          searchable,
          startTime: toTime(firstEvent?.start_datetime),
          endTime: toTime(lastEvent?.start_datetime),
          events: orderedEvents,
          firstEvent,
          lastEvent,
          routeSummary,
          isRoundTrip,
          mediaCount,
          distance
        };
      })
  }, [events, trips]);

  const sortedTrips = useMemo(() => [...baseTripGroups].sort((a, b) => {
        switch (sortMode) {
          case 'date_asc':
            return a.startTime - b.startTime;
          case 'end_desc':
            return b.endTime - a.endTime;
          case 'trip_id_asc':
            return toTripNumber(a.id) - toTripNumber(b.id);
          case 'trip_id_desc':
            return toTripNumber(b.id) - toTripNumber(a.id);
          case 'legs_desc':
            return b.events.length - a.events.length;
          case 'media_desc':
            return b.mediaCount - a.mediaCount;
          case 'distance_desc':
            return b.distance - a.distance;
          case 'route_asc':
            return a.routeSummary.localeCompare(b.routeSummary);
          case 'date_desc':
          default:
            return b.startTime - a.startTime;
        }
      }), [baseTripGroups, sortMode]);

  const matches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const startTime = dateStart ? new Date(`${dateStart}T00:00:00`).getTime() : null;
    const endTime = dateEnd ? new Date(`${dateEnd}T23:59:59.999`).getTime() : null;
    if (startTime !== null && endTime !== null && startTime > endTime) return [];
    return sortedTrips.filter(trip => {
        const tripStartTime = trip.startTime;
        const tripEndTime = trip.endTime || tripStartTime;
        if (startTime && tripEndTime < startTime) return false;
        if (endTime && tripStartTime > endTime) return false;

        if (!query) return true;

        return trip.searchable.includes(query);
      });
  }, [sortedTrips, dateStart, dateEnd, searchQuery]);

  const groups = useMemo(() => ({
    all: matches,
    round: matches.filter(t => t.isRoundTrip),
    one_way: matches.filter(t => !t.isRoundTrip),
    media: matches.filter(t => t.mediaCount > 0)
  }), [matches]);
  const tripGroups = groups[tripTypeFilter];

  const hasActiveFilters = searchQuery || dateStart || dateEnd || tripTypeFilter !== 'all' || sortMode !== 'date_desc';

  const resetControls = () => {
    setSortMode('date_desc');
    setTripTypeFilter('all');
    setSearchQuery('');
    setDateStart('');
    setDateEnd('');
  };

  const removeLeg = (leg, returnLeg = false) => setAction({
    title: returnLeg ? '복귀 구간을 삭제할까요?' : '이 구간을 삭제할까요?',
    description: `${leg.from_name} → ${leg.to_name} · ${formatShortDate(leg.start_datetime)} 구간과 연결된 미디어 ${leg.media_list?.length || 0}개가 함께 삭제됩니다. 복구할 수 없습니다.`,
    label: '구간 삭제', remove: true, run: () => management.deleteEvent(leg.id)
  });

  const addReturn = ({ firstEvent: first, lastEvent: last }) => {
    const date = new Date(last.timing?.arrival_at || last.start_datetime || Date.now());
    date.setDate(date.getDate() + 1);
    setAction({
      title: '복귀 구간을 추가할까요?',
      description: `${last.to_name} → ${first.from_name} · ${formatShortDate(date)} · ${formatTransport(last.transport)}. 추가 후 날짜와 이동수단을 수정할 수 있습니다.`,
      label: '복귀 구간 추가',
      run: () => management.addEvent({
        trip_id: first.trip_id, start_datetime: date.toISOString(),
        from_name: last.to_name, to_name: first.from_name,
        from_lat: last.to_lat, from_lng: last.to_lng, to_lat: first.from_lat, to_lng: first.from_lng,
        transport: last.transport || 'plane', title: `${first.from_name} 복귀`
      })
    });
  };

  const invalidRange = dateStart && dateEnd && dateStart > dateEnd;
  const resetList = () => {
    setLimit(20);
    setManagerNotice('');
    const list = dialog.current?.querySelector('.admin-list');
    if (list) list.scrollTop = 0;
  };

  return (
    <dialog ref={dialog} className="travel-admin admin-main" aria-labelledby="admin-title"
      onCancel={e => { e.preventDefault(); if (e.target === e.currentTarget) onClose(); }}>
      <header>
        <h2 id="admin-title">여행 관리</h2>
        <span role="status">{tripGroups.length}개 여행</span>
        {hasActiveFilters && <button className="reset" onClick={() => { resetControls(); resetList(); }}>
          <RotateCcw size={15}/>초기화</button>}
        <button aria-label="여행 관리 닫기" onClick={onClose}><X size={21}/></button>
      </header>
      <div className="admin-tools">
        <label className="admin-search"><Search size={18}/>
          <input type="search" placeholder="여행명, 도시, 메모 검색" aria-label="여행 검색"
            value={searchQuery} onChange={e => { setSearchQuery(e.target.value); resetList(); }}/>
        </label>
        <select aria-label="여행 정렬" value={sortMode} onChange={e => { setSortMode(e.target.value); resetList(); }}>
          <option value="date_desc">최신순</option><option value="date_asc">오래된순</option>
          <option value="end_desc">종료일순</option><option value="distance_desc">이동 거리순</option>
          <option value="legs_desc">구간 많은 순</option><option value="media_desc">미디어 많은 순</option>
          <option value="route_asc">경로 가나다순</option>
          <option value="trip_id_desc">여행 번호 내림차순</option><option value="trip_id_asc">여행 번호 오름차순</option>
        </select>
        <button className="date-toggle" aria-expanded={datesOpen} aria-controls="admin-dates"
          onClick={() => setDatesOpen(open => !open)}>
          <Calendar size={16}/>{dateStart || dateEnd ? '기간 적용' : '기간'}<ChevronDown size={14}/>
        </button>
      </div>
      <div hidden={!datesOpen} id="admin-dates">
        <label>시작일<input type="date" value={dateStart} max={dateEnd || undefined}
          onChange={e => { setDateStart(e.target.value); resetList(); }}/></label>
        <label>종료일<input type="date" value={dateEnd} min={dateStart || undefined}
          onChange={e => { setDateEnd(e.target.value); resetList(); }}/></label>
        {invalidRange && <span role="alert">종료일을 시작일 이후로 지정하세요.</span>}
      </div>
      <div className="admin-tabs" role="group" aria-label="여행 유형">
        {filters.map(([key, label, Icon]) => (
          <button key={key} aria-pressed={tripTypeFilter === key}
            onClick={() => { setTripTypeFilter(key); resetList(); }}>
            <Icon size={16}/>{label}<small>{groups[key].length}</small>
          </button>
        ))}
      </div>
      {managerNotice && <div role="status" className="admin-notice">{managerNotice}
        <button aria-label="안내 닫기" onClick={() => setManagerNotice('')}><X size={16}/></button></div>}
      <div className="admin-list">
        {tripGroups.slice(0,limit).map(trip => {
          const open = expanded[trip.id] ?? (tripGroups.length === 1);
          const first = formatShortDate(trip.firstEvent.start_datetime);
          const last = formatShortDate(trip.lastEvent.start_datetime);
          return <section key={trip.id}>
            <button className="admin-summary" aria-expanded={open} aria-controls={`legs-${trip.id}`}
              onClick={() => setExpanded(current => ({ ...current, [trip.id]: !open }))}>
              <span className="admin-route"><strong>{trip.label}</strong><span>{trip.routeSummary}</span></span>
              <span className="admin-period">{first}{last !== first && ' – ' + last}</span>
              <span className="admin-meta">{trip.isRoundTrip ? '왕복' : '편도'} · {trip.events.length}구간 · {formatDistance(trip.distance)} km
                {trip.mediaCount > 0 && <span><Images size={14}/>{trip.mediaCount}</span>}</span>
              <ChevronDown size={18}/>
            </button>
            <div hidden={!open} id={`legs-${trip.id}`} className="admin-legs">
              {open && trip.events.map((leg,index) => {
                const Icon = icons[leg.transport] || MapIcon;
                const time = leg.timing ? timingLabel(leg) : '';
                const route = `${leg.from_name} → ${leg.to_name}`;
                const details = [leg.title !== route && formatEventTitle(leg.title, leg.to_name), leg.note].filter(Boolean).join(' · ');
                return <div className="admin-leg"  key={leg.id}>
                  <span className="admin-icon"><Icon size={18}/>{index+1}</span>
                  <div className="admin-segment">
                    <strong>{route}</strong>
                    <span>{formatTransport(leg.transport)} · {formatShortDate(leg.start_datetime)} {time}</span>
                    {details && <small>{details}</small>}
                  </div>
                  {leg.media_list?.length > 0 && <span className="leg-media"><Images size={15}/> {leg.media_list.length}</span>}
                  <button aria-label={route + ' 수정'} onClick={() => setEditingEvent(leg)}><Pencil size={16}/><span>수정</span></button>
                  <button aria-label={route + ' 삭제'} className="remove" onClick={() => removeLeg(leg)}><Trash2 size={17}/></button>
                </div>;
              })}
              {open && trip.id !== 'unassigned' && <button className="admin-return"
                onClick={() => trip.isRoundTrip ? removeLeg(trip.lastEvent,true) : addReturn(trip)}>
                <Undo2 size={16}/>{trip.isRoundTrip ? '복귀 구간 삭제 · 편도로 변경' : '복귀 구간 추가 · 왕복으로 변경'}
              </button>}
            </div>
          </section>;
        })}
        {tripGroups.length > limit && <button className="admin-more" onClick={() => setLimit(limit + 20)}>여행 더 보기 <ChevronDown size={16}/></button>}
        {!tripGroups.length && <div className="admin-empty">
          <SlidersHorizontal size={28}/>
          <p>{events.length ? '조건에 맞는 여행이 없어요.' : '아직 등록된 여행이 없어요.'}</p>
          {hasActiveFilters && <button onClick={() => { resetControls(); resetList(); }}>검색 조건 초기화</button>}
        </div>}
      </div>
      {editingEvent && <EditEventModal event={editingEvent} onSave={handleSave} onClose={() => setEditingEvent(null)}/>}
      {action && <ConfirmChange action={action} cancel={() => setAction(null)} submit={async () => {
        await action.run();
        setAction(null);
        setManagerNotice(action.remove ? '구간을 삭제했습니다.' : '복귀 구간을 추가했습니다.');
        await onRefresh();
      }}/>}
    </dialog>
  );
};
export default DataManagement;
