import TripLabels from './TripLabels';
import { journalData } from '../utils/tripJournal';
import { useEffect, useLayoutEffect, useState, useRef } from 'react';
import { X, MapPin, Plus, Camera, ArrowRight, ArrowLeftRight, Search, Globe, AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import FilePreview from './FilePreview';
import { fileKey, selectNewMedia } from '../utils/mediaSelection';
import LegTiming from './LegTiming';
import { buildTiming } from '../utils/journeyTime';
import TransportPicker from './TransportPicker';
import './CreateOdysseyModal.layout.css';
import './CreateOdysseyModal.form.css';
import './CreateOdysseyModal.itinerary.css'; 

const FREQUENT_CITIES = ['서울', '제주', '부산', '인천', '강릉', '여수', '도쿄', '오사카', '후쿠오카', '방콕', '다낭', '싱가포르'];

// City Coordinates for Distance Calculation
const CITY_COORDINATES = {
    '서울': { lat: 37.5665, lng: 126.9780 },
    'seoul': { lat: 37.5665, lng: 126.9780 },
    '인천': { lat: 37.4563, lng: 126.7052 },
    'incheon': { lat: 37.4563, lng: 126.7052 },
    '부산': { lat: 35.1796, lng: 129.0756 },
    'busan': { lat: 35.1796, lng: 129.0756 },
    '제주': { lat: 33.4996, lng: 126.5312 },
    '제주도': { lat: 33.4996, lng: 126.5312 },
    '제주시': { lat: 33.4996, lng: 126.5312 },
    'jeju': { lat: 33.4996, lng: 126.5312 },
    'jeju-do': { lat: 33.4996, lng: 126.5312 },
    'jeju city': { lat: 33.4996, lng: 126.5312 },
    '강릉': { lat: 37.7519, lng: 128.8761 },
    'gangneung': { lat: 37.7519, lng: 128.8761 },
    '여수': { lat: 34.7604, lng: 127.6622 },
    'yeosu': { lat: 34.7604, lng: 127.6622 },
    'tokyo': { lat: 35.6762, lng: 139.6503 },
    '도쿄': { lat: 35.6762, lng: 139.6503 },
    'osaka': { lat: 34.6937, lng: 135.5023 },
    '오사카': { lat: 34.6937, lng: 135.5023 },
    '후쿠오카': { lat: 33.5904, lng: 130.4017 },
    'fukuoka': { lat: 33.5904, lng: 130.4017 },
    'new york': { lat: 40.7128, lng: -74.0060 },
    '뉴욕': { lat: 40.7128, lng: -74.0060 },
    'paris': { lat: 48.8566, lng: 2.3522 },
    '파리': { lat: 48.8566, lng: 2.3522 },
    'london': { lat: 51.5074, lng: -0.1278 },
    '런던': { lat: 51.5074, lng: -0.1278 },
    'bangkok': { lat: 13.7563, lng: 100.5018 },
    '방콕': { lat: 13.7563, lng: 100.5018 },
    '다낭': { lat: 16.0544, lng: 108.2022 },
    'da nang': { lat: 16.0544, lng: 108.2022 },
    'singapore': { lat: 1.3521, lng: 103.8198 },
    '싱가포르': { lat: 1.3521, lng: 103.8198 },
    'san francisco': { lat: 37.7749, lng: -122.4194 },
    'los angeles': { lat: 34.0522, lng: -118.2437 },
    'beijing': { lat: 39.9042, lng: 116.4074 },
    'shanghai': { lat: 31.2304, lng: 121.4737 },
    'sydney': { lat: -33.8688, lng: 151.2093 },
    'hong kong': { lat: 22.3193, lng: 114.1694 },
    'dubai': { lat: 25.2048, lng: 55.2708 },
    'toronto': { lat: 43.6510, lng: -79.3470 },
    'berlin': { lat: 52.5200, lng: 13.4050 },
    'rome': { lat: 41.9028, lng: 12.4964 },
    'moscow': { lat: 55.7558, lng: 37.6173 },
    'mumbai': { lat: 19.0760, lng: 72.8777 }
};

const createManualLocation = () => ({ lat: '', lng: '', expanded: false });
const createManualLocationFromCoords = (coords) => ({
    lat: Number(coords.lat).toFixed(6),
    lng: Number(coords.lng).toFixed(6),
    expanded: false
});
const createSelectedLocationLabel = (coords) => `선택한 위치 (${Number(coords.lat).toFixed(3)}, ${Number(coords.lng).toFixed(3)})`;

const getKnownCityCoords = (city) => {
    if (!city) return null;
    return CITY_COORDINATES[city.trim().toLowerCase()] || null;
};

const isValidLat = (value) => value !== '' && !Number.isNaN(Number(value)) && Number(value) >= -90 && Number(value) <= 90;
const isValidLng = (value) => value !== '' && !Number.isNaN(Number(value)) && Number(value) >= -180 && Number(value) <= 180;

const getManualCoords = (manualLocation) => {
    if (!manualLocation || !isValidLat(manualLocation.lat) || !isValidLng(manualLocation.lng)) return null;
    return { lat: Number(manualLocation.lat), lng: Number(manualLocation.lng) };
};

const resolveLocation = (city, manualLocation) => {
    const trimmedCity = city.trim();
    const manualCoords = getManualCoords(manualLocation);
    if (trimmedCity && manualCoords) {
        return { status: 'valid', source: 'manual', label: trimmedCity, coords: manualCoords };
    }

    if (manualLocation.lat !== '' || manualLocation.lng !== '') {
        return { status: 'invalid', source: 'manual-incomplete', label: trimmedCity, coords: null };
    }
    const knownCoords = getKnownCityCoords(trimmedCity);
    if (knownCoords) return { status: 'valid', source: 'known', label: trimmedCity, coords: knownCoords };
    if (trimmedCity) {
        return { status: 'invalid', source: 'missing', label: trimmedCity, coords: null };
    }

    return { status: 'idle', source: 'empty', label: '', coords: null };
};

const calculateDistanceByCoords = (c1, c2) => {
    if (!c1 || !c2) return null;
    const R = 6371; // km
    const dLat = (c2.lat - c1.lat) * Math.PI / 180;
    const dLon = (c2.lng - c1.lng) * Math.PI / 180;
    const lat1 = c1.lat * Math.PI / 180;
    const lat2 = c2.lat * Math.PI / 180;

    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.sin(dLon/2) * Math.sin(dLon/2) * Math.cos(lat1) * Math.cos(lat2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    return Math.round(R * c);
};

const LocationField = ({
    places,
    value,
    onChange,
    manualLocation,
    onManualChange,
    dropdownId,
    placeholder,
    hint,
    icon = <MapPin size={16} className="input-field-icon" />,
    inputClassName = 'hud-input'
}) => {
    const resolved = resolveLocation(value, manualLocation);
    const showManualFields = manualLocation.expanded;
    const [open, setOpen] = useState(false);
    const [match, setMatch] = useState(null);
    const query = value.trim();
    const search = Boolean(query) && resolved.status === 'invalid' && !showManualFields;
    useEffect(() => {
        if (!search) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const data = await places.search(query, controller.signal);
                if (!controller.signal.aborted) setMatch({ query, data });
            } catch {
                if (!controller.signal.aborted) setMatch({ query, data: null });
            }
        }, 450);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [places, query, search]);

    const updateManual = (field, fieldValue) => {
        onManualChange({ ...manualLocation, [field]: fieldValue });
    };

    const selectCity = (city, coords) => {
        onChange(city);
        onManualChange(coords ? createManualLocationFromCoords(coords) : createManualLocation());
        setOpen(false);
    };

    return (
        <div className="location-field">
            <div className="hud-input-wrapper dropdown-container" onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) {
                    setOpen(false);
                }
            }}>
                {icon}
                <input
                    type="text"
                    placeholder={placeholder}
                    value={value}
                    aria-label={placeholder}
                    onChange={e => {
                        onChange(e.target.value);
                        if (!showManualFields) onManualChange(createManualLocation());
                        setOpen(true);
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={e => {
                        if (e.key === 'Escape' && open && !query) {
                            e.preventDefault();
                            setOpen(false);
                        }
                    }}
                    className={`${inputClassName} location-input-${resolved.status}`}
                />

                {resolved.status === 'valid' && (
                    <div className={`input-status-icon ${resolved.source}`}>
                        <CheckCircle size={14} />
                    </div>
                )}
                {resolved.status === 'invalid' && !search && (
                    <div className="input-status-icon invalid">
                        <XCircle size={14} />
                    </div>
                )}

                {open && !query && <div id={dropdownId} className="city-chips floating-chips">
                    <span className="city-chip-hint">{hint}</span>
                    {FREQUENT_CITIES.map(city => (
                        <button
                            key={city}
                            type="button"
                            className="city-chip"
                            onClick={() => selectCity(city)}
                        >
                            {city}
                        </button>
                    ))}
                </div>}
            </div>

            {resolved.status === 'valid' && (
                <div className={`location-confirm-chip ${resolved.source}`}>
                    <CheckCircle size={12} />
                    <span>{resolved.label}</span>
                    <small>
                        {resolved.source === 'manual' ? '선택 위치' : '등록 가능'} · {resolved.coords.lat.toFixed(4)}, {resolved.coords.lng.toFixed(4)}
                    </small>
                </div>
            )}

            {search && <div role="status" className="city-result">
                {match?.query !== query ? '도시 검색 중…' : match.data ?
                    <button type="button" className="city-chip" onClick={() => selectCity(query, match.data)}>
                        <Search size={15}/> {query} 선택 · {Number(match.data.lat).toFixed(2)}, {Number(match.data.lng).toFixed(2)}
                    </button> : '도시를 찾지 못했어요. 이름을 바꾸거나 좌표를 입력하세요.'}
            </div>}

            <button
                type="button"
                className="manual-location-toggle" aria-expanded={showManualFields}
                onClick={() => onManualChange({ ...manualLocation, expanded: !manualLocation.expanded })}
            >
                {showManualFields ? '좌표 입력 닫기' : '좌표 직접 입력'}
            </button>

            {showManualFields && (
                <div className="manual-location-panel">
                    <input
                        type="number"
                        step="0.0001"
                        min="-90"
                        max="90"
                        aria-label="위도" placeholder="위도"
                        value={manualLocation.lat}
                        onChange={e => updateManual('lat', e.target.value)}
                        className={`manual-coordinate-input ${manualLocation.lat && !isValidLat(manualLocation.lat) ? 'invalid' : ''}`}
                    />
                    <input
                        type="number"
                        step="0.0001"
                        min="-180"
                        max="180"
                        aria-label="경도" placeholder="경도"
                        value={manualLocation.lng}
                        onChange={e => updateManual('lng', e.target.value)}
                        className={`manual-coordinate-input ${manualLocation.lng && !isValidLng(manualLocation.lng) ? 'invalid' : ''}`}
                    />
                </div>
            )}
        </div>
    );
};

const localToday = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const DateField = ({ label, value, onChange, min, max }) => (
    <label className="journey-date">
        {label}
        <input type="date" className="hud-input" value={value} min={min} max={max}
            onChange={e => onChange(e.target.value)} />
    </label>
);

const CreateOdysseyModal = ({ places, onClose, onAddSimpleTrip, selectedCoords }) => {
  const [tripType, setTripType] = useState('one-way'); // 'one-way' | 'round'
  const [returnClock, setReturnClock] = useState({});
  const [returnMode, setReturnMode] = useState(null);
  const [startCity, setStartCity] = useState('');
  const [startDate, setStartDate] = useState(localToday);
  const [endDate, setEndDate] = useState(''); // New: Explicit End Date for Round Trip
  const [labels, setLabels] = useState({tags:'', companions:''});
  const [tripTitle, setTripTitle] = useState('');
  const dialogRef = useRef(null);
  const [saving, setSaving] = useState(false);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const [formError, setFormError] = useState('');
  const [selectedLocationStatus, setSelectedLocationStatus] = useState({ state: 'idle', message: '' });
  const [startManualLocation, setStartManualLocation] = useState(createManualLocation());
  
  // Leg structure: { id: 1, transport: 'plane', destination: '', date: '', media: [] }
  const [legs, setLegs] = useState([
    { id: 1, transport: 'plane', destination: '', date: '', media: [], manualLocation: createManualLocation() }
  ]);

  useEffect(() => {
    if (!selectedCoords) {
      setSelectedLocationStatus({ state: 'idle', message: '' });
      return undefined;
    }

    const lat = Number(selectedCoords.lat);
    const lng = Number(selectedCoords.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;

    const fallbackLabel = createSelectedLocationLabel({ lat, lng });
    const manualLocation = createManualLocationFromCoords({ lat, lng });
    const controller = new AbortController();

    setSelectedLocationStatus({
      state: 'loading',
      message: `선택한 좌표를 가장 가까운 지역으로 확인 중입니다 · ${lat.toFixed(4)}, ${lng.toFixed(4)}`
    });

    setLegs(prev => prev.map((leg, index) => (
      index === 0
        ? { ...leg, destination: fallbackLabel, manualLocation }
        : leg
    )));

    places.reverse(lat, lng, controller.signal)
      .then(data => {
        const locationName = data?.name || data?.city || fallbackLabel;
        const mappedLat = Number(data?.lat);
        const mappedLng = Number(data?.lng);
        const mappedManualLocation = Number.isFinite(mappedLat) && Number.isFinite(mappedLng)
          ? createManualLocationFromCoords({ lat: mappedLat, lng: mappedLng })
          : manualLocation;

        setLegs(prev => prev.map((leg, index) => (
          index === 0 && leg.destination === fallbackLabel
            ? { ...leg, destination: locationName, manualLocation: mappedManualLocation }
            : leg
        )));

        const distanceCopy = data?.source === 'nearest_known' && data?.distance_km
          ? ` · 알려진 도시 기준 약 ${Math.round(data.distance_km).toLocaleString()} km`
          : '';
        const representativeCopy = data?.source === 'country_representative'
          ? ' · 대표 도시 좌표로 매핑'
          : '';

        setSelectedLocationStatus({
          state: 'success',
          message: `지도에서 선택한 위치를 도착지로 설정했습니다: ${locationName}${representativeCopy}${distanceCopy}`
        });
      })
      .catch(error => {
        if (error.name === 'CanceledError' || error.code === 'ERR_CANCELED') return;
        setSelectedLocationStatus({
          state: 'error',
          message: `지역명 확인은 실패했지만 선택한 좌표는 도착지로 저장됩니다: ${lat.toFixed(4)}, ${lng.toFixed(4)}`
        });
      });

    return () => controller.abort();
  }, [places, selectedCoords]);

  const fileInputRefs = useRef({});
  const dates = [];
  for (const leg of legs) dates.push(leg.date || dates.at(-1) || startDate);
  const addReturn = tripType === 'round' && legs.at(-1).destination.trim().toLowerCase() !== startCity.trim().toLowerCase();
  const defaultTitle = [startCity, ...legs.map(leg => leg.destination)].map(name => name.trim()).filter(Boolean).join(' → ');
  const errorRef = useRef(null);
  useEffect(() => {
    if (formError) errorRef.current?.scrollIntoView({ block: 'nearest' });
  }, [formError]);

  const handleAddLeg = () => {
    const newId = legs.length > 0 ? Math.max(...legs.map(l => l.id)) + 1 : 1;
    requestAnimationFrame(() => {
      const input = dialogRef.current?.querySelector(`[data-leg-id="${newId}"] .leg-destination input`);
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: 'center' });
    });
    setLegs([...legs, { id: newId, transport: legs.at(-1).transport, destination: '', date: '', media: [], manualLocation: createManualLocation() }]);
  };

  const handleRemoveLeg = (id) => {
    if (legs.length <= 1) return;
    setLegs(legs.filter(l => l.id !== id));
  };

  const updateLeg = (id, field, value) => {
    setLegs(prev => prev.map(l => l.id === id ? { ...l, [field]: value } : l));
  };

  const updateLegManualLocation = (id, manualLocation) => {
    setLegs(prev => prev.map(l => l.id === id ? { ...l, manualLocation } : l));
  };

  const handleFileClick = (legId) => {
    if (fileInputRefs.current[legId]) {
      fileInputRefs.current[legId].click();
    }
  };

  const handleFileChange = (legId, e) => {
    e.stopPropagation();
    const existing = legs.find(leg => leg.id === legId).media;
    const selected = e.target.files;
    const added = selectNewMedia(existing, selected);
    setFormError(added.length < selected.length ? '중복 파일, 빈 파일, 사진·영상 이외의 파일은 제외했어요.' : '');
    updateLeg(legId, 'media', [...existing, ...added]);
    e.target.value = '';
  };

  const handleSubmit = async () => {
    if (saving) return;
    setFormError('');
    const origin = resolveLocation(startCity, startManualLocation);
    if (!origin.coords) return setFormError('출발 도시를 입력하고 검색 결과를 선택하거나 좌표를 입력하세요.');
    if (!startDate) return setFormError('출발일을 선택하세요.');
    const round = tripType === 'round';
    if (round && (!endDate || endDate < startDate)) return setFormError('돌아오는 날을 출발일과 같거나 이후로 선택하세요.');

    const route = [];
    for (const [i, leg] of legs.entries()) {
      const location = resolveLocation(leg.destination, leg.manualLocation);
      if (!location.coords) return setFormError(`${i + 1}번째 도착 도시를 입력하고 검색 결과를 선택하거나 좌표를 입력하세요.`);
      if (!dates[i] || dates[i] < (dates[i - 1] || startDate) || (round && dates[i] > endDate)) {
        return setFormError(`${i + 1}번째 이동일을 여행 기간 안에서 이동 순서에 맞게 선택하세요.`);
      }
      route.push({ name: location.label, ...location.coords, date: dates[i], clock: leg.clock, transport: leg.transport });
    }
    if (addReturn) {
      route.push({ name: origin.label, ...origin.coords, date: endDate, clock: returnClock, transport: returnMode || legs.at(-1).transport });
    }

    // Keep calendar dates stable across time zones and order same-day stops.
    let previousInstant;
    for (const [index, leg] of route.entries()) {
      const timing = buildTiming(leg.date, leg.clock);
      if (!timing) return setFormError(`${index + 1}번째 구간의 출발·도착 시각을 확인하세요.`);
      const first = timing.departure_at || timing.arrival_at;
      if (first && previousInstant && Date.parse(first) < Date.parse(previousInstant)) {
        return setFormError(`${index + 1}번째 구간이 이전 이동과 겹칩니다. 날짜와 시각을 확인하세요.`);
      }
      previousInstant = timing.arrival_at || first || previousInstant;
      leg.timing = timing;
      delete leg.clock;
    }
    const submittedLegs = route.map(({ date, ...leg }, index) => ({
      ...leg,
      arrival: new Date(Date.parse(date + 'T12:00:00Z') + Math.floor(index * 3600000 / route.length)).toISOString()
    }));
    let journal;
    try { journal = journalData(labels); }
    catch (error) { setFormError(error.message); return; }
    setSaving(true);
    try {
      await onAddSimpleTrip({
        ...(journal.tags.length || journal.companions.length ? {journal} : {}),
        title: tripTitle.trim() || defaultTitle,
        origin: { name: origin.label, ...origin.coords },
        departure: startDate + 'T09:00:00.000Z',
        stops: submittedLegs
      }, legs.map(leg => leg.media));
    } catch {
      setFormError('저장 여부를 확인하지 못했어요. 연결과 여행 기록을 확인한 뒤 다시 시도하세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog className="odyssey-overlay" ref={dialogRef} aria-labelledby="trip-heading"
      onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}>
      <div className="odyssey-modal hud-container" aria-busy={saving} onChange={() => setFormError('')}>
        
        {/* Header */}
        <div className="odyssey-header">
          <div className="header-titles">
            <h2 id="trip-heading">여행 추가</h2>
            <span className="sub-header">출발지와 도착지를 입력하세요. 같은 날 이동하면 날짜는 그대로 두세요.</span>
          </div>
          <button className="close-btn-ghost" aria-label="여행 추가 닫기" disabled={saving} onClick={onClose}><X /></button>
        </div>

        <fieldset className="trip-fields" disabled={saving}>
        <div className="config-bar">
            
            {/* Type Selector */}
            <div className="config-group narrow">
                <label className="section-label"><Globe size={14}/> 여행 방식</label>
                <div className="trip-type-toggle">
                    <button 
                    className={`toggle-btn ${tripType === 'one-way' ? 'active' : ''}`}
                    aria-pressed={tripType === 'one-way'} onClick={() => setTripType('one-way')}
                    >
                    <ArrowRight size={16}/>
                    편도
                    </button>
                    <button 
                    className={`toggle-btn ${tripType === 'round' ? 'active' : ''}`}
                    aria-pressed={tripType === 'round'} onClick={() => setTripType('round')}
                    >
                    <ArrowLeftRight size={16}/>
                    왕복
                    </button>
                </div>
            </div>

            {/* Origin Station */}
            <div className="config-group" style={{flex: 1.5}}>
                <label className="section-label"><MapPin size={14}/> 출발 도시</label>
                <LocationField places={places}
                    value={startCity}
                    onChange={setStartCity}
                    manualLocation={startManualLocation}
                    onManualChange={setStartManualLocation}
                    dropdownId="city-chips-dropdown"
                    placeholder="출발 도시 (예: 서울)"
                    hint="추천 도시를 선택하거나, 원하는 위치는 이름과 좌표로 직접 등록하세요."
                />
            </div>

            <div className="date-group">
                <DateField label="출발일" value={startDate} onChange={setStartDate}/>
                {tripType === 'round' && <DateField label="돌아오는 날" value={endDate} min={startDate} onChange={setEndDate}/>}
            </div>
        </div>

        {/* Itinerary */}
        <div className="section-label" style={{marginTop: '10px'}}>
            <ArrowRight size={16} className="section-icon" /> 이동 경로와 이동수단
        </div>

        {selectedLocationStatus.state !== 'idle' && (
            <div className={`selected-location-notice ${selectedLocationStatus.state}`}>
                {selectedLocationStatus.state === 'success' ? <CheckCircle size={14} /> : <MapPin size={14} />}
                <span>{selectedLocationStatus.message}</span>
            </div>
        )}

        <div className="legs-container">
            {legs.map((leg, index) => (
              <div key={leg.id} data-leg-id={leg.id} className="leg-group">
                <TransportPicker label={`${index + 1}번째 구간 이동수단`} value={leg.transport}
                  onChange={mode => updateLeg(leg.id, 'transport', mode)} />
                <div className="leg-row">
                 <div className="leg-index">{index + 1}</div>
                 
                 {/* Destination */}
                 <div className="leg-destination">
                    <LocationField places={places}
                        value={leg.destination}
                        onChange={value => updateLeg(leg.id, 'destination', value)}
                        manualLocation={leg.manualLocation}
                        onManualChange={manualLocation => updateLegManualLocation(leg.id, manualLocation)}
                        dropdownId={`leg-dropdown-${leg.id}`}
                        placeholder="도착 도시 (예: 제주)"
                        hint="국내 도시도 바로 입력할 수 있고, 목록에 없으면 좌표로 직접 확정할 수 있어요."
                        icon={<MapPin size={14} className="input-field-icon" />}
                        inputClassName="hud-input glass-input"
                    />

                    {(() => {
                        const prevLocation = index === 0
                            ? resolveLocation(startCity, startManualLocation)
                            : resolveLocation(legs[index - 1].destination, legs[index - 1].manualLocation);
                        const currentLocation = resolveLocation(leg.destination, leg.manualLocation);
                        const dist = calculateDistanceByCoords(prevLocation.coords, currentLocation.coords);

                        if (dist !== null) {
                            return (
                                <div className="distance-badge inline-distance-badge">
                                    {dist.toLocaleString()} km
                                </div>
                            );
                        }
                        return null;
                    })()}
                 </div>

                 <div className="leg-date">
                    <DateField label="이동일" value={dates[index]} min={dates[index - 1] || startDate}
                        max={tripType === 'round' ? endDate : undefined}
                        onChange={value => updateLeg(leg.id, 'date', value)} />
                 </div>

                 {/* Media Action */}
                 <button 
                    type="button" aria-label={`${index + 1}번째 구간 사진 추가`}
                    className={`media-btn ${leg.media && leg.media.length > 0 ? 'has-media' : ''}`} 
                    onClick={() => handleFileClick(leg.id)}
                 >
                    <Camera size={14} /> 
                    <span>{leg.media && leg.media.length > 0 ? `${leg.media.length}개` : '사진'}</span>
                 </button>
                 <input 
                    type="file" accept="image/*,video/*"
                    multiple 
                    ref={el => fileInputRefs.current[leg.id] = el}
                    style={{display:'none'}}
                    onChange={(e) => handleFileChange(leg.id, e)}
                 />

                 {/* Remove */}
                 {legs.length > 1 && (
                     <button type="button" className="remove-leg-btn" onClick={() => handleRemoveLeg(leg.id)} title="경유지 삭제">
                         <X size={16}/>
                     </button>
                 )}
                </div>
                {leg.media.length > 0 && <div className="leg-attachments">
                  {leg.media.map(file => <div key={fileKey(file)}>
                    <FilePreview file={file}/>
                    <span>{file.name}</span>
                    <button type="button" aria-label={file.name+' 제외'} onClick={() =>
                      updateLeg(leg.id, 'media', leg.media.filter(other => other !== file))}><X size={16}/></button>
                  </div>)}
                </div>}
                <LegTiming value={leg.clock} onChange={clock => updateLeg(leg.id, 'clock', clock)} />
              </div>
            ))}
             <button type="button" className="add-leg-btn" onClick={handleAddLeg}>
                <Plus size={14} style={{marginRight: '5px'}}/> 경유지 추가
            </button>
        </div>

        {addReturn && <div className="leg-group">
          <span>돌아오는 구간 · {legs.at(-1).destination || '마지막 도시'} → {startCity || '출발 도시'}</span>
          <TransportPicker label="돌아오는 구간 이동수단" value={returnMode || legs.at(-1).transport}
            onChange={setReturnMode} />
          <LegTiming value={returnClock} onChange={setReturnClock}/>
        </div>}
        <label className="trip-name">여행 이름 (선택)
          <input type="text" className="hud-input" placeholder={defaultTitle || '비워 두면 경로로 이름을 만들어요'}
            value={tripTitle} onChange={e => setTripTitle(e.target.value)} />
        </label>
        <details className="trip-extra">
          <summary>태그와 동행인 추가 (선택)</summary>
          <TripLabels draft={labels} onChange={setLabels}/>
        </details>
        </fieldset>
        {formError && (
            <div ref={errorRef} role="alert" className="form-error-message">
                <AlertCircle size={14} />
                {formError}
            </div>
        )}

        {/* Footer */}
        <button className="initialize-btn" disabled={saving} onClick={handleSubmit}>
            {saving ? '저장 중…' : '여행 저장'}
        </button>

      </div>
    </dialog>
  );
};

export default CreateOdysseyModal;

