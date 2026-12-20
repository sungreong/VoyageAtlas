import { journalDraft, journalData } from '../utils/tripJournal';
import MediaCarousel from './MediaCarousel';
import MediaUpload from './MediaUpload';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { X, Calendar, ListChecks, Image as Images, Route, BarChart3 } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import './TripDashboard.css';
import '../App.css';
import TripPreparation from './TripPreparation';
import TripOverview from './TripOverview';
import TripGallery from './TripGallery';
import TripJourney from './TripJourney';

// --- Helper: Calculate Trip Stats ---
const useTripStats = (trip) => {
  return useMemo(() => {
    if (!trip || !trip.events || trip.events.length === 0) return null;
    
    const events = trip.events;
    const start = new Date(events[0].start_datetime);
    const end = new Date(events[events.length - 1].start_datetime); // Approximate
    const durationMs = end - start;
    const days = Math.max(1, 1 + Math.round(durationMs / 86400000));
    
    const cities = new Set(events.map(e => e.to_name));
    cities.add(events[0].from_name);
    
    // Calculate total distance (Simple Haversine sum would be better, but count legs for now)
    const legCount = events.length;
    
    return {
      days,
      cityCount: cities.size,
      legCount,
      startDate: start,
      endDate: end
    };
  }, [trip]);
};

const TripDashboard = ({ voyage, trip, initialStop, onClose, onRefresh, onFocusLocation }) => {
  const dialog = useModalDialog();
  const [preview, setPreview] = useState(null);
  const [activeTab, setActiveTab] = useState('feed'); // 'prep' | 'overview' | 'feed' | 'gallery'
  const [activeFilter, setActiveFilter] = useState(initialStop?.to_name || 'ALL'); // 'ALL' | CityName

  const [upload, setUpload] = useState(null);
  const [uploadNotice, setUploadNotice] = useState('');
  const [dashboardNotice, setDashboardNotice] = useState('');
  const showMediaActions = activeTab === 'feed' || activeTab === 'gallery';
  
  const stats = useTripStats(trip);
  // --- Derive Data for Feed & Gallery ---
  const { feedItems, allMedia, cities, stayEvents } = useMemo(() => {
    if (!trip || !trip.events) return { feedItems: [], allMedia: [], cities: [], stayEvents: [] };

    const items = [];
    const media = [];
    const citySet = new Set();
    const stays = [];
    
    const events = trip.events;
    
    events.forEach((e, i) => {
      // 1. Add Transit
      items.push({ type: 'transit', data: e, id: `transit-${e.id}`, city: e.to_name });
      citySet.add(e.to_name);

      if (e.media_list) {
         e.media_list.forEach(m => {
            media.push({ ...m, eventId: e.id, city: e.to_name, date: e.start_datetime });
         });
      }

      // 2. Add Stay
      const nextE = events[i+1];
      let stayDuration = null;
      let endDate = null;
      if (nextE) {
        const start = new Date(e.start_datetime);
        const nextStart = new Date(nextE.start_datetime);
        const diff = Math.max(0, nextStart - start);
        stayDuration = Math.round(diff / 86400000);
        endDate = nextStart;
      }
      
      const stayItem = { 
        type: 'stay', 
        data: e, 
        duration: stayDuration, 
        endDate,
        id: `stay-${e.id}`,
        city: e.to_name,
        media: e.media_list || []
      };
      items.push(stayItem);
      stays.push(stayItem);
    });
    
    return { feedItems: items, allMedia: media, cities: Array.from(citySet), stayEvents: stays };
  }, [trip]);

  useEffect(() => {
    const items = initialStop?.media_list?.filter(m => m.favorite)
      .map(m => ({ ...m, eventId:initialStop.id, city:initialStop.to_name, date:initialStop.start_datetime }));
    if (items?.length) setPreview({items, index:0});
  }, [initialStop]);

  const heroImage = allMedia.find(item => item.media_type !== 'video')?.url;
  useEffect(() => {
    const content = dialog.current?.querySelector('.dashboard-content');
    if (content) content.scrollTop = 0;
  }, [activeTab, activeFilter, dialog]);

  const filteredFeed = activeFilter === 'ALL' 
    ? feedItems 
    : feedItems.filter(item => item.city === activeFilter);
    
  const filteredMedia = useMemo(() => activeFilter === 'ALL'
    ? allMedia
    : allMedia.filter(m => m.city === activeFilter), [activeFilter, allMedia]);

  const handleUploadClick = eventId => setUpload({ eventId });
  const openMedia = useCallback(item => setPreview({ items: filteredMedia, index: filteredMedia.findIndex(m => m.id === item.id) }), [filteredMedia]);
  const stops = stayEvents.map(stay => stay.data);
  const filteredStops = stops.filter(leg => activeFilter === 'ALL' || leg.to_name === activeFilter);

  const [savingOverview, setSavingOverview] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValues, setEditValues] = useState(() => journalDraft(trip));
  const [prepItems, setPrepItems] = useState([]); // Preparation items from relational DB
  
  // Sync data on refresh or trip change
  useEffect(() => {
    if (!isEditing) setEditValues(journalDraft(trip));
  }, [trip, isEditing]);

  useEffect(() => {
    if (activeTab === 'prep' || activeTab === 'overview') fetchPrepItems();
  }, [activeTab, trip.id]);

  const fetchPrepItems = async () => {
    try {
        setPrepItems(await voyage.management.listItems(trip.id));
    } catch (err) {
        setDashboardNotice('준비물을 불러오지 못했어요.');
    }
  };

  const handleTogglePrep = async (item) => {
      try {
          await voyage.management.updateItem(item.id, {
              is_checked: !item.is_checked
          });
          fetchPrepItems(); // Silent refresh
      } catch (err) {
          setDashboardNotice('준비 상태를 변경하지 못했어요.');
      }
  };

  const handleAddPrep = async (itemName, category = 'Packing') => {
      if (!itemName.trim()) return;
      try {
          await voyage.management.addItem(trip.id, {
              item_name: itemName,
              category: category,
              is_checked: false
          });
          setDashboardNotice('');
          await fetchPrepItems();
          return true;
      } catch {
          setDashboardNotice('준비물을 추가하지 못했어요. 다시 시도해 주세요.');
          return false;
      }
  };

  const handleDeletePrep = async (id) => {
      try {
          await voyage.management.deleteItem(id);
          fetchPrepItems();
      } catch (err) {
          console.error("Delete failed", err);
      }
  };


  const handleSaveOverview = async () => {
      if (savingOverview) return;
      let journal;
      try { journal = journalData(editValues); }
      catch (error) { setDashboardNotice(error.message); return; }
      if (Number(editValues.cost) < 0 || !Number.isFinite(Number(editValues.cost))) {
        setDashboardNotice('예산은 0 이상으로 입력하세요.');
        return;
      }
      setSavingOverview(true);
      try {
          await voyage.management.updateTrip(trip.id, {
              journal,
              note: editValues.note,
              cost: parseFloat(editValues.cost || 0)
          });
          setDashboardNotice('');
          await onRefresh();
          setIsEditing(false); // Trigger App-level re-fetch to update derived 'selectedTrip'
      } catch (err) {
          console.error("Failed to save trip details", err);
          setDashboardNotice("변경 사항을 저장하지 못했어요. 다시 시도하세요.");
      } finally { setSavingOverview(false); }
  };

  // --- Render Gallery: Masonry Layout ---


  return (
    <dialog ref={dialog} className="trip-dashboard-overlay" aria-labelledby="dashboard-title"
      onCancel={e => { e.preventDefault(); if (e.target === e.currentTarget) onClose(); }}>
       <div className="trip-dashboard-container">

          <div className="dashboard-hero compact" style={{backgroundImage: heroImage ? `url(${heroImage})` : 'none'}}>
             <div className="hero-overlay-gradient"></div>
             <button aria-label={initialStop ? '여행 여권으로 돌아가기' : '여행 기록으로 돌아가기'} className="close-dashboard-btn" onClick={onClose}><X /></button>
             
             <div className="hero-content compact-layout">
                <h1 id="dashboard-title" className="trip-title small">{trip.title}</h1>
                <div className="trip-period small">
                   <span className="status-badge small">{trip.events.length}구간</span>
                   <span className="divider">|</span>
                   <Calendar size={14} /> 
                   <span>
                      {stats?.startDate.toLocaleDateString('ko-KR', {year:'numeric', month:'short', day:'numeric'})}
                      {' - '} 
                      {stats?.endDate.toLocaleDateString('ko-KR', {year:'numeric', month:'short', day:'numeric'})}
                   </span>
                </div>
             </div>
          </div>

          <div className="dashboard-nav-bar glass-panel">
              <div className="nav-tabs center-tabs" role="group" aria-label="여행 상세">
                {[
                  ['feed', '경로', Route, trip.events.length], ['gallery', '사진', Images, allMedia.length],
                  ['overview', '요약', BarChart3], ['prep', '준비물', ListChecks]
                ].map(([tab, label, Icon, count]) => (
                  <button key={tab} className={`nav-tab ${activeTab === tab ? 'active' : ''}`}
                    aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>
                    <Icon size={16}/>{label}{count != null && <small>{count}</small>}
                  </button>
                ))}
              </div>

              {showMediaActions && cities.length > 1 && (
                  <div className="nav-filters">
                     <button 
                        aria-pressed={activeFilter === 'ALL'} className={`filter-chip ${activeFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => { setActiveFilter('ALL'); onFocusLocation(null); }}
                     >
                        전체
                     </button>
                     {cities.map(c => (
                        <button 
                           key={c} 
                           aria-pressed={activeFilter === c} className={`filter-chip ${activeFilter === c ? 'active' : ''}`}
                           onClick={() => { 
                               setActiveFilter(c); 
                               const event = trip.events.find(e => e.to_name === c);
                               if (event) onFocusLocation(event.to_lat, event.to_lng);
                           }}
                        >
                           {c}
                        </button>
                     ))}
                  </div>
              )}
          </div>

          {uploadNotice && <div className="upload-notice" role="status">
            {uploadNotice}<button aria-label="업로드 안내 닫기" onClick={() => setUploadNotice('')}><X size={16}/></button>
          </div>}
          {dashboardNotice && (
             <div className="dashboard-notice" role="status">
                <span>{dashboardNotice}</span>
                <button type="button" onClick={() => setDashboardNotice('')}>닫기</button>
             </div>
          )}

          <div className="dashboard-content">
              {activeTab === 'prep' && (
                  <TripPreparation 
                      items={prepItems} 
                      onToggle={handleTogglePrep} 
                      onAdd={handleAddPrep} 
                      onDelete={handleDeletePrep} 
                  />
              )}
              {activeTab === 'overview' && (
                  <TripOverview
                      trip={trip}
                      stats={stats}
                      mediaCount={allMedia.length}
                      prepItems={prepItems}
                      cities={cities}
                      isEditing={isEditing}
                      editValues={editValues}
                      setEditValues={setEditValues}
                      setIsEditing={setIsEditing}
                      saving={savingOverview}
                      onSave={handleSaveOverview}
                  />
              )}
              {activeTab === 'feed' && (
                  <TripJourney key={activeFilter}
                      onSaveNote={async (id, changes) => {
                        await voyage.management.updateEvent(id, changes);
                        await onRefresh();
                      }}
                      feedItems={filteredFeed} onPreview={openMedia}
                      onUploadClick={handleUploadClick} 
                  />
              )}
              {activeTab === 'gallery' && (
                  <TripGallery key={activeFilter}
                      onAdd={stops.length ? () => handleUploadClick(filteredStops.length === 1 ? filteredStops[0].id : undefined) : undefined}
                      media={filteredMedia} 
                      activeFilter={activeFilter} 
                      onImageClick={openMedia}
                  />
              )}
          </div>
          
       </div>
       {upload && <MediaUpload media={voyage.media} stops={stops} initialId={upload.eventId}
          onClose={() => setUpload(null)} onUploaded={async (saved,id) => {
            const moved = saved.find(item => item.event_id != null && String(item.event_id) !== String(id));
            setUploadNotice(moved ? `위치 정보에 따라 ${moved.city || '다른 경유지'}에 사진을 분류했어요.` : `${saved.length}개를 추가했어요.`);
            await onRefresh();
          }}/>}
       {preview && <MediaCarousel media={voyage.media} stops={stops} mediaList={preview.items}
          initialIndex={preview.index} onRefresh={onRefresh} onClose={() => setPreview(null)} />}
    </dialog>
  );
};

export default TripDashboard;
