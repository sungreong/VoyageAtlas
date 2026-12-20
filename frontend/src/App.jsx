import React, { useState, useEffect } from 'react';
import { normalizeTransport, TRANSPORTS } from './config/transports';
import TravelGlobe from './components/TravelGlobe';
import CreateOdysseyModal from './components/CreateOdysseyModal';
import GlobeJourneyInspector from './components/GlobeJourneyInspector';
import RightRailStack from './components/RightRailStack';
import './App.css';
import PlaybackControls from './components/PlaybackControls';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import './components/HUD.css';
import { calculateDistance } from './utils';
import { useSimulationRecorder } from './hooks/useSimulationRecorder';
import GlobeViewControls from './components/GlobeViewControls';
import AtlasHome from './components/AtlasHome';
import { DEFAULT_GLOBE_VISUAL } from './config/globeThemes';

const PanoramaViewer = React.lazy(() => import('./components/PanoramaViewer'));
const MediaCarousel = React.lazy(() => import('./components/MediaCarousel'));
const TripDashboard = React.lazy(() => import('./components/TripDashboard'));
const EventManager = React.lazy(() => import('./components/EventManager'));
const DataManagement = React.lazy(() => import('./components/DataManagement'));
const ExportImportModal = React.lazy(() => import('./components/ExportImportModal'));
const TravelCalendar = React.lazy(() => import('./components/TravelCalendar'));
const ContinentStats = React.lazy(() => import('./components/ContinentStats'));

const getEventDateKey = (dateString) => {
  if (!dateString) return '';

  const text = String(dateString);
  const storedDate = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (storedDate) return storedDate[1];

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return '';

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getEventDateParts = (dateString) => {
  const dateKey = getEventDateKey(dateString);
  if (!dateKey) return null;

  const [year, month] = dateKey.split('-');
  const monthNumber = Number(month);
  const half = `${year}-H${monthNumber <= 6 ? 1 : 2}`;
  const quarter = `${year}-Q${Math.ceil(monthNumber / 3)}`;

  return {
    dateKey,
    year,
    month: `${year}-${month}`,
    half,
    quarter
  };
};

const App = ({ voyage }) => {
  const [events, setEvents] = useState([]);
  const [trips, setTrips] = useState([]); // Grouped data from backend
  const [currentEventIndex, setCurrentEventIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [vehicleMode, setVehicleMode] = useState('plane');
  const [globeVisual, setGlobeVisual] = useState(DEFAULT_GLOBE_VISUAL);
  const [simulationViewMode, setSimulationViewMode] = useState('globe');
  const [showGlobeSettings, setShowGlobeSettings] = useState(false);
  const [showUtilityRail, setShowUtilityRail] = useState(false);
  const [viewRequest, setViewRequest] = useState(null);
  const [freeCameraMode, setFreeCameraMode] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [showForm, setShowForm] = useState(false);
  const [panoUrl, setPanoUrl] = useState(null);
  const [carouselData, setCarouselData] = useState(null); // { mediaList, index }
  const [selectedCoords, setSelectedCoords] = useState(null);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [showManager, setShowManager] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [totalOdysseyDistance, setTotalOdysseyDistance] = useState(0);
  const [showDataManagement, setShowDataManagement] = useState(false);
  const [showExportImport, setShowExportImport] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showEventInfo, setShowEventInfo] = useState(false);
  const [selectedCity, setSelectedCity] = useState(null); // { name, lat, lng }
  const [passportStop, setPassportStop] = useState(null);
  const [selectedTripId, setSelectedTripId] = useState(null); 
  const [forcedCamera, setForcedCamera] = useState(null); // { lat, lng, altitude, duration }
  const [favoriteDraftTarget, setFavoriteDraftTarget] = useState(null);
  const [dataError, setDataError] = useState(null);
  const [globeFilter, setGlobeFilter] = useState({
    dateMode: 'all',
    dateValue: '',
    dateFrom: '',
    dateTo: '',
    places: []
  });
  const globeCaptureRef = React.useRef(null);
  
  useEffect(() => {
    fetchEvents();
  }, []);

  // Calculate Total Odyssey Distance whenever trips change
  useEffect(() => {
     let total = 0;
     trips.forEach(trip => {
         if(trip.events && trip.events.length > 0) {
             trip.events.forEach((ev) => {
                 total += calculateDistance(ev.from_lat, ev.from_lng, ev.to_lat, ev.to_lng);
             });
         }
     });
     setTotalOdysseyDistance(total);
  }, [trips]);

  const fetchEvents = async () => {
    try {
      setLoadStatus('loading');
      setDataError(null);
      const { events: updated, trips: groups } = await voyage.load();
      setLoadStatus(groups ? 'ready' : 'error');
      if (groups) setTrips(groups.map(trip => ({
        ...trip, events: [...(trip.events || [])].sort((a, b) => Date.parse(a.start_datetime) - Date.parse(b.start_datetime))
      })));
      if (!updated) throw new Error('Routes unavailable');
      setEvents(updated);
      if (updated.length && currentEventIndex === -1) setCurrentEventIndex(0);
      if (!groups) setDataError('여행 목록을 불러오지 못했어요. 경로는 볼 수 있습니다.');
      return updated;
    } catch {
      setLoadStatus('error');
      setDataError('경로를 불러오지 못했어요. 연결을 확인하고 다시 시도하세요.');
      return [];
    }
  };

  // derived selectedTrip is now accurate from the backend's grouped response
  const selectedTrip = React.useMemo(() => {
    if (!selectedTripId || trips.length === 0) return null;
    return trips.find(t => t.id === selectedTripId);
  }, [trips, selectedTripId]);

  const dateBounds = React.useMemo(() => {
    const dates = events
      .map(event => getEventDateKey(event.start_datetime))
      .filter(Boolean)
      .sort();

    return {
      min: dates[0] || '',
      max: dates[dates.length - 1] || ''
    };
  }, [events]);

  const placeScopeOptions = React.useMemo(() => {
    const places = new Map();
    events.forEach(event => {
      [event.from_name, event.to_name].forEach(name => {
        if (!name) return;
        places.set(name.trim().toLowerCase(), name);
      });
    });

    return Array.from(places.values())
      .sort((a, b) => a.localeCompare(b))
      .map(name => ({ value: name, label: name }));
  }, [events]);

  const datePresetOptions = React.useMemo(() => {
    const years = new Set();
    const halves = new Map();
    const quarters = new Map();
    const months = new Map();

    events.forEach(event => {
      const dateParts = getEventDateParts(event.start_datetime);
      if (!dateParts) return;

      const { year, month, half, quarter } = dateParts;
      years.add(year);
      halves.set(half, `${year} ${half.endsWith('H1') ? '상반기' : '하반기'}`);
      quarters.set(quarter, `${year} ${quarter.slice(-2)}`);
      const [monthYear, monthNumber] = month.split('-');
      const labelDate = new Date(Number(monthYear), Number(monthNumber) - 1, 1);
      months.set(month, labelDate.toLocaleDateString('ko-KR', { year: 'numeric', month: 'short' }));
    });

    return [
      { value: 'all', label: '전체 기간', group: 'Scope' },
      ...Array.from(years)
        .sort((a, b) => b.localeCompare(a))
        .map(year => ({ value: `year:${year}`, label: `${year}`, group: 'Year' })),
      ...Array.from(halves.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([value, label]) => ({ value: `half:${value}`, label, group: 'Half-year' })),
      ...Array.from(quarters.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([value, label]) => ({ value: `quarter:${value}`, label, group: 'Quarter' })),
      ...Array.from(months.entries())
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([value, label]) => ({ value: `month:${value}`, label, group: 'Month' })),
      { value: 'range', label: '기간 지정', group: 'Custom' }
    ];
  }, [events]);

  const visibleEvents = React.useMemo(() => {
    return events
      .map((event, index) => ({ ...event, __sourceIndex: index }))
      .filter(event => {
        if (globeFilter.dateMode && globeFilter.dateMode !== 'all') {
          const dateParts = getEventDateParts(event.start_datetime);
          if (!dateParts) return false;
          const {
            dateKey: eventDate,
            year: eventYear,
            month: eventMonth,
            half: eventHalf,
            quarter: eventQuarter
          } = dateParts;

          if (globeFilter.dateMode === 'year' && eventYear !== globeFilter.dateValue) return false;
          if (globeFilter.dateMode === 'half' && eventHalf !== globeFilter.dateValue) return false;
          if (globeFilter.dateMode === 'quarter' && eventQuarter !== globeFilter.dateValue) return false;
          if (globeFilter.dateMode === 'month' && eventMonth !== globeFilter.dateValue) return false;
          if (globeFilter.dateMode === 'range') {
            if (globeFilter.dateFrom && eventDate < globeFilter.dateFrom) return false;
            if (globeFilter.dateTo && eventDate > globeFilter.dateTo) return false;
          }
        }

        if (globeFilter.places.length > 0) {
          return globeFilter.places.includes(event.from_name) || globeFilter.places.includes(event.to_name);
        }

        return true;
      });
  }, [events, globeFilter]);

  const currentVisibleIndex = React.useMemo(() => {
    return visibleEvents.findIndex(event => event.__sourceIndex === currentEventIndex);
  }, [currentEventIndex, visibleEvents]);

  const currentVisibleEvent = currentVisibleIndex >= 0 ? visibleEvents[currentVisibleIndex] : null;

  const visibleDistance = React.useMemo(() => {
    return visibleEvents.reduce((total, event) => {
      return total + calculateDistance(event.from_lat, event.from_lng, event.to_lat, event.to_lng);
    }, 0);
  }, [visibleEvents]);

  const isGlobeFiltered = Boolean(globeFilter.dateMode !== 'all' || globeFilter.places.length);
  const displayedDistance = isGlobeFiltered ? visibleDistance : totalOdysseyDistance;
  const activeTransport = normalizeTransport(currentVisibleEvent, vehicleMode);
  const activeTransportCopy = TRANSPORTS[activeTransport];
  const activeLegDistance = currentVisibleEvent
    ? calculateDistance(
      currentVisibleEvent.from_lat,
      currentVisibleEvent.from_lng,
      currentVisibleEvent.to_lat,
      currentVisibleEvent.to_lng
    )
    : 0;
  const dateScopeLabel = (() => {
    if (globeFilter.dateMode === 'year') return globeFilter.dateValue || 'Select year';
    if (globeFilter.dateMode === 'half') {
      return datePresetOptions.find(option => option.value === `half:${globeFilter.dateValue}`)?.label || 'Select half';
    }
    if (globeFilter.dateMode === 'quarter') {
      return datePresetOptions.find(option => option.value === `quarter:${globeFilter.dateValue}`)?.label || 'Select quarter';
    }
    if (globeFilter.dateMode === 'month') {
      return datePresetOptions.find(option => option.value === `month:${globeFilter.dateValue}`)?.label || 'Select month';
    }
    if (globeFilter.dateMode === 'range') {
      return `${globeFilter.dateFrom || dateBounds.min || 'Start'} - ${globeFilter.dateTo || dateBounds.max || 'End'}`;
    }
    return '전체 기간';
  })();
  const placeScopeLabel = globeFilter.places.length
    ? globeFilter.places.join(', ')
    : '모든 장소';
  const globeFilterSummary = {
    isFiltered: isGlobeFiltered,
    dateLabel: dateScopeLabel,
    placeLabel: placeScopeLabel,
    visibleLegs: visibleEvents.length,
    totalLegs: events.length,
    distance: displayedDistance,
    activeLegDistance
  };

  useEffect(() => {
    if (visibleEvents.length === 0) {
      if (currentEventIndex !== -1) setCurrentEventIndex(-1);
      if (isPlaying) setIsPlaying(false);
      return;
    }

    if (currentVisibleIndex === -1) {
      setCurrentEventIndex(visibleEvents[0].__sourceIndex);
      setIsPlaying(false);
    }
  }, [currentEventIndex, currentVisibleIndex, isPlaying, visibleEvents]);

  // Format datetime string to readable date
  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown Date';
    try {
      return new Date(dateString).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return 'Invalid Date';
    }
  };

  const handleGlobeClick = (lat, lng) => {
    setSelectedCoords({ lat, lng });
    setIsPlaying(false);
    setShowForm(true);
  };

  const handleGlobeFavoritePick = async ({ lat, lng }) => {
    const targetLat = Number(lat);
    const targetLng = Number(lng);
    if (!Number.isFinite(targetLat) || !Number.isFinite(targetLng)) return;

    setIsPlaying(false);
    setForcedCamera({ lat: targetLat, lng: targetLng, altitude: 1.18, duration: 850 });
    const draftId = `${targetLat.toFixed(4)}:${targetLng.toFixed(4)}:${Date.now()}`;
    setFavoriteDraftTarget({
      id: draftId,
      name: `선택 위치 ${targetLat.toFixed(3)}, ${targetLng.toFixed(3)}`,
      lat: targetLat,
      lng: targetLng,
      resolving: true
    });

    try {
      const data = await voyage.places.reverse(targetLat, targetLng);
      setFavoriteDraftTarget(prev => (
        prev?.id === draftId
          ? {
              ...prev,
              name: data.name || prev.name,
              city: data.city || '',
              region: data.region || '',
              country: data.country || '',
              display_name: data.display_name || '',
              source: data.source || '',
              resolving: false
            }
          : prev
      ));
    } catch {
      setFavoriteDraftTarget(prev => (
        prev?.id === draftId ? { ...prev, resolving: false } : prev
      ));
    }
  };

  const openBlankOdysseyModal = () => {
    setSelectedCoords(null);
    setIsPlaying(false);
    setShowForm(true);
  };

  const closeOdysseyModal = () => {
    setShowForm(false);
    setSelectedCoords(null);
  };

  const handleMarkerClick = (city) => {
    setSelectedCity(city);
    // Find the first event for this city to center on the timeline
    const firstEventIndex = visibleEvents.find(e => e.to_name === city.name || e.from_name === city.name)?.__sourceIndex;
    if (firstEventIndex !== undefined) setCurrentEventIndex(firstEventIndex);
    // Also set selectedTrip if we can find which trip this event belongs to?
    // For now just show event info
    setShowEventInfo(true);
  };

  const handleWorldHighlightClick = (destination) => {
    const lat = Number(destination.lat);
    const lng = Number(destination.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    setSelectedCoords({ lat, lng });
    setForcedCamera({ lat, lng, altitude: 1.18, duration: 850 });
    setIsPlaying(false);
    setShowForm(true);
  };

  const handleInspectorCityFocus = (city) => {
    setSelectedCity(city);
    const visibleIndex = city.eventIndexes?.[0] ?? visibleEvents.findIndex(e => e.to_name === city.name || e.from_name === city.name);
    const sourceIndex = visibleEvents[visibleIndex]?.__sourceIndex;
    if (sourceIndex !== undefined) setCurrentEventIndex(sourceIndex);
    setForcedCamera({
      lat: Number(city.lat),
      lng: Number(city.lng),
      altitude: .36,
      duration: 900
    });
  };

  const handleInspectorEventFocus = (eventIndex) => {
    if (eventIndex < 0 || eventIndex >= visibleEvents.length) return;
    const event = visibleEvents[eventIndex];
    const destinationLat = Number(event.to_lat);
    const destinationLng = Number(event.to_lng);

    setIsPlaying(false);
    setCurrentEventIndex(event.__sourceIndex);
    setSelectedCity(
      Number.isFinite(destinationLat) && Number.isFinite(destinationLng)
        ? {
            name: event.to_name,
            lat: destinationLat,
            lng: destinationLng,
            eventIndexes: [eventIndex]
          }
        : null
    );

    if (Number.isFinite(destinationLat) && Number.isFinite(destinationLng)) {
      setForcedCamera({
        lat: destinationLat,
        lng: destinationLng,
        altitude: .32,
        duration: 900
      });
    }
  };

  const handleVisibleIndexChange = (visibleIndex) => {
    const nextEvent = visibleEvents[visibleIndex];
    if (!nextEvent) return;
    if (!freeCameraMode) setForcedCamera(null);
    setCurrentEventIndex(nextEvent.__sourceIndex);
  };

  const handleGlobeFilterChange = (patch) => {
    setGlobeFilter(prev => {
      const next = {
        ...prev,
        ...patch
      };

      if (patch.dateMode && patch.dateMode !== prev.dateMode) {
        next.dateValue = patch.dateValue || '';
        if (patch.dateMode !== 'range') {
          next.dateFrom = '';
          next.dateTo = '';
        }
      }

      if (patch.dateMode === 'all') {
        next.dateValue = '';
        next.dateFrom = '';
        next.dateTo = '';
      }

      return next;
    });
  };

  const resetGlobeFilter = () => {
    setGlobeFilter({ dateMode: 'all', dateValue: '', dateFrom: '', dateTo: '', places: [] });
  };

  const [saveNotice, setSaveNotice] = useState('');
  const handleAddSimpleTrip = async (tripData, legFiles) => {
    const { firstId, failed } = await voyage.register(tripData, legFiles);
    const updatedEvents = await fetchEvents();
    const first = updatedEvents.findIndex(event => event.id === firstId);
    if (first >= 0) {
      resetGlobeFilter();
      setCurrentEventIndex(first);
      const event = updatedEvents[first];
      setForcedCamera({ lat: event.to_lat, lng: event.to_lng, altitude: .32, duration: 900 });
    }
    setSaveNotice(failed.length
      ? `여행을 저장했어요. ${failed.join(', ')}번째 구간의 사진은 여행 기록에서 다시 추가하세요.`
      : first < 0 ? '여행을 저장했어요. 경로를 보려면 목록을 새로고침하세요.' : '');
    closeOdysseyModal();
  };

  const simulationRecorder = useSimulationRecorder({
    globeRef: globeCaptureRef,
    visibleEvents,
    currentEventIndex,
    isPlaying,
    speed,
    setCurrentEventIndex,
    setIsPlaying,
    setSpeed
  });

  const handleSegmentEnd = () => {
    const next = visibleEvents[currentVisibleIndex + 1];
    if (next) {
      setCurrentEventIndex(next.__sourceIndex);
      return;
    }
    setIsPlaying(false);
    const pano = currentVisibleEvent?.media_list?.find(m => m.media_type === 'pano_image');
    if (pano && !simulationRecorder.isRecording) setPanoUrl(pano.url);
  };

  const handleDashboardFocus = (lat, lng, altitude = .26, duration = 650) => {
    setForcedCamera(lat == null ? null : { lat, lng, altitude, duration });
  };

  const selectGlobeView = type => {
    setForcedCamera(null);
    const action = type === 'side' && viewRequest?.type === 'side' ? 'follow' : type;
    setFreeCameraMode(!['follow', 'side'].includes(action) && !(action === 'near' && isPlaying));
    setViewRequest({ type: action });
  };

  const handleCameraModeToggle = () => {
    setForcedCamera(null);
    setViewRequest(null);
    setFreeCameraMode(value => !value);
  };

  const handleUtilityRailToggle = () => {
    setShowUtilityRail(prev => {
      const next = !prev;
      if (!next) setShowGlobeSettings(false);
      return next;
    });
  };

  useEffect(() => {
    if (!isPlaying) return;

    setShowUtilityRail(false);
    setShowGlobeSettings(false);
    setShowCalendar(false);
    setShowDataManagement(false);
    setShowExportImport(false);
    setShowStats(false);
  }, [isPlaying]);

  const simulationLayoutActive = isPlaying && !simulationRecorder.isRecording;
  const starshipSimulationActive = simulationLayoutActive && activeTransport === 'starship';

  return (
    <div className={`app-container atlas-view ${!events.length ? "first-visit" : ""} ${simulationLayoutActive ? 'simulation-running' : ''} ${starshipSimulationActive ? 'starship-running' : ''}`}>
       <TravelGlobe
          viewRequest={viewRequest}
          onSegmentEnd={handleSegmentEnd}
          resting={!simulationRecorder.isRecording && !isPlaying && (showManager || showForm || showDataManagement || showExportImport || showCalendar || showStats || Boolean(selectedTrip))}
          welcome={events.length === 0 && !isGlobeFiltered}
          ref={globeCaptureRef}
          events={visibleEvents}
          currentEventIndex={currentVisibleIndex}
          isPlaying={isPlaying}
          speed={speed}
          vehicleMode={vehicleMode}
          globeVisual={globeVisual}
          recordingActive={simulationRecorder.isRecording}
          recordingViewMode={simulationViewMode}
          freeCameraMode={freeCameraMode}
          onGlobeClick={handleGlobeClick}
          onGlobeContextPick={handleGlobeFavoritePick}
          onMarkerClick={handleMarkerClick}
          onWorldHighlightClick={handleWorldHighlightClick}
          forcedCamera={forcedCamera}
       />

       {!simulationRecorder.isRecording && !showUtilityRail && (
         <GlobeViewControls side={viewRequest?.type === 'side'} onSelect={selectGlobeView} hasRoute={Boolean(currentVisibleEvent)} />
       )}
       {!simulationRecorder.isRecording && <AtlasHome
          empty={!events.length} status={loadStatus} hasError={Boolean(dataError)}
          count={trips.length} distance={totalOdysseyDistance} onAdd={openBlankOdysseyModal}
          onImport={() => setShowExportImport(true)}
        />}
       {events.length > 0 && <GlobeJourneyInspector
          events={visibleEvents}
          currentEventIndex={currentVisibleIndex}
          selectedCity={selectedCity}
          onCityFocus={handleInspectorCityFocus}
          onEventFocus={handleInspectorEventFocus}
          globeFilter={globeFilter}
          filterSummary={globeFilterSummary}
          dateBounds={dateBounds}
          datePresetOptions={datePresetOptions}
          placeOptions={placeScopeOptions}
          onFilterChange={handleGlobeFilterChange}
          onFilterReset={resetGlobeFilter}
          onAddTravel={openBlankOdysseyModal}
        />}

       {(dataError || saveNotice) && (
         <div className="data-error-banner glass-panel" role="alert">
           <AlertTriangle size={18} />
           <span>{[saveNotice, dataError].filter(Boolean).join(' ')}</span>
           {dataError && (
           <button type="button" onClick={fetchEvents} title="Retry data load">
             <RefreshCcw size={16} />
             다시 시도
           </button>)}
           <button type="button" onClick={() => { setDataError(null); setSaveNotice(''); }}>닫기</button>
         </div>
       )}

       <RightRailStack favoritesApi={voyage.favorites}
          simulationLayoutActive={simulationLayoutActive}
          showForm={showForm}
          onOpenTravel={openBlankOdysseyModal}
          onCloseTravel={closeOdysseyModal}
          showUtilityRail={showUtilityRail}
          onUtilityRailToggle={handleUtilityRailToggle}
          showCalendar={showCalendar}
          setShowCalendar={setShowCalendar}
          showDataManagement={showDataManagement}
          setShowDataManagement={setShowDataManagement}
          showExportImport={showExportImport}
          setShowExportImport={setShowExportImport}
          showStats={showStats}
          setShowStats={setShowStats}
          showGlobeSettings={showGlobeSettings}
          setShowGlobeSettings={setShowGlobeSettings}
          globeVisual={globeVisual}
          setGlobeVisual={setGlobeVisual}
          referenceLng={Number(currentVisibleEvent?.from_lng)}
          suggestedFavorite={favoriteDraftTarget}
          onSuggestedFavoriteDone={() => setFavoriteDraftTarget(null)}
          onNavigate={(camera) => { setIsPlaying(false); setForcedCamera(camera); }}
          eventCount={visibleEvents.length}
          filterSummary={globeFilterSummary}
          recorder={simulationRecorder}
          viewMode={simulationViewMode}
          onViewModeChange={setSimulationViewMode}
          onStartRecording={simulationRecorder.startRecording}
          onCancelRecording={simulationRecorder.cancelRecording}
          onOpenManager={() => {
            if (!simulationRecorder.isRecording) setIsPlaying(false);
            setShowManager(true);
          }}
        />
       
       {showForm && (
         <CreateOdysseyModal
           places={voyage.places}
           onClose={closeOdysseyModal}
           onAddSimpleTrip={handleAddSimpleTrip}
           selectedCoords={selectedCoords}
         />
       )}

       <React.Suspense fallback={<div role="status" className="data-error-banner glass-panel">화면을 불러오는 중…</div>}>
       {showStats && (
         <ContinentStats
            onVisit={event => {
              setShowStats(false);
              setIsPlaying(false);
              setViewRequest(null);
              handleDashboardFocus(event.to_lat, event.to_lng, .38, 900);
            }}
            onTrip={event => {
              setShowStats(false);
              setPassportStop(event);
              setSelectedTripId(event.trip_id);
            }}
            events={events}
            onClose={() => setShowStats(false)}
         />
       )}

       {showManager && (
        <EventManager voyage={voyage} trips={trips} status={loadStatus}
          onClose={() => { setShowManager(false); setSelectedTripId(null); }}
          onAdd={() => { setShowManager(false); openBlankOdysseyModal(); }}
          onRefresh={fetchEvents}
          onSelectTrip={trip => setSelectedTripId(trip.id)}
        />
      )}

      {selectedTrip && (
        <React.Suspense fallback={null}>
        <TripDashboard voyage={voyage}
           trip={selectedTrip}
           initialStop={passportStop}
           onClose={() => {
             setSelectedTripId(null);
             setForcedCamera(null);
             if (passportStop) {
               setPassportStop(null);
               setShowStats(true);
             }
           }}
           onRefresh={fetchEvents}
           onFocusLocation={handleDashboardFocus}
        />
        </React.Suspense>
      )}
      
      {showDataManagement && (
        <DataManagement management={voyage.management} trips={trips}
          events={events}
          onClose={() => setShowDataManagement(false)} 
          onRefresh={fetchEvents} 
        />
      )}

      {showExportImport && (
        <ExportImportModal transfer={voyage.transfer}
          onClose={() => setShowExportImport(false)} 
          onRefresh={fetchEvents} 
        />
      )}

      {/* Panorama Viewer and Media Carousel */}
      {panoUrl && <PanoramaViewer imageUrl={panoUrl} onClose={() => setPanoUrl(null)} />}
      {carouselData && (
        <MediaCarousel media={voyage.media} onRefresh={fetchEvents}
          mediaList={carouselData.mediaList} 
          initialIndex={carouselData.index} 
          eventId={carouselData.eventId} 
          onClose={() => setCarouselData(null)} 
        />
      )}

      {showCalendar && (
        <TravelCalendar 
            events={events} 
            onClose={() => setShowCalendar(false)} 
        />
      )}

       </React.Suspense>

      {/* Legacy Mini Event Info (Only if needed, hiding for now if Dashboard covers it) */}
      {(showEventInfo && (selectedCity || (currentVisibleIndex >= 0 && currentVisibleEvent))) && (
         <div className="media-preview glass-panel wide-panel" style={{display: 'none'}}>
            {/* Hiding legacy panel to force Dashboard usage */}
         </div>
      )}

      {events.length > 0 && <PlaybackControls
        currentVisibleIndex={currentVisibleIndex}
        visibleEvents={visibleEvents}
        currentVisibleEvent={currentVisibleEvent}
        formatDate={formatDate}
        activeTransportCopy={activeTransportCopy}
        handleVisibleIndexChange={handleVisibleIndexChange}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
        speed={speed}
        setSpeed={setSpeed}
        vehicleMode={vehicleMode}
        setVehicleMode={setVehicleMode}
        freeCameraMode={freeCameraMode}
        handleCameraModeToggle={handleCameraModeToggle}
      />}

    </div>
  );
};

export default App;
