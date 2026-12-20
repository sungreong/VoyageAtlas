import { timingLabel } from '../utils/journeyTime';
import StopNote from './StopNote';
import React, { useState } from 'react';
import { Plane, TrainFront, Ship, Car, Star, Moon, Plus, Camera, FileEdit, Route, CircleDashed, Rocket, Orbit, Sparkles, Zap, MapPin, ArrowRight } from 'lucide-react';
import { normalizeTransport, TRANSPORTS } from '../config/transports';
import './TripJourney.css';

const modes = { plane: Plane, train: TrainFront, ship: Ship, ground: Car, starship: Rocket, ufo: Orbit, hero: Zap, comet: Sparkles };
const filters = [
   ['all', Route, '전체', () => true],
   ['notes', FileEdit, '메모', stop => Boolean(stop.data.note?.trim())],
   ['media', Camera, '사진·영상', stop => stop.media.length > 0],
   ['best', Star, '베스트', stop => stop.data.journal?.favorite || stop.media.some(m => m.favorite)],
   ['empty', CircleDashed, '기록 없음', stop => !stop.data.note?.trim() && !stop.media.length && !stop.data.journal?.favorite && !stop.data.journal?.weather && stop.data.journal?.temperature == null]
];

const TripJourney = ({ feedItems, onUploadClick, onPreview, onSaveNote }) => {
   const [filter, setFilter] = useState('all');
   const [editing, setEditing] = useState(null);
   const formatDate = value => value ? new Date(value).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Open';
   const stops = feedItems.filter(item => item.type === 'stay');
   const groups = filters.map(([key, Icon, label, matches]) => ({
      key, Icon, label, ids: new Set(stops.filter(matches).map(stop => stop.data.id))
   }));
   const selected = groups.find(group => group.key === filter);
   let sequence = 0;
   const ledgerItems = feedItems.map(item => {
      if (item.type === 'transit') sequence++;
      return { ...item, displayIndex: sequence };
   }).filter(item => selected.ids.has(item.data.id));

   return (
      <div className="journey-tab-content">
         {editing && <StopNote event={editing} onSave={onSaveNote} onClose={() => setEditing(null)}/>}
         <div className="record-filters" role="group" aria-label="경유지 기록 필터">
            {groups.map(({key, Icon, label, ids}) => <button type="button" key={key}
               aria-pressed={filter === key} onClick={() => setFilter(key)}>
               <Icon size={16} aria-hidden="true"/>{label}<strong>{ids.size}구간</strong>
            </button>)}
         </div>
         {!ledgerItems.length && <p role="status">{!stops.length ? '아직 등록된 구간이 없어요.'
            : filter === 'empty' ? '모든 경유지에 기록이 있어요.'
            : '이 조건에 맞는 경유지가 없어요.'}</p>}
         {ledgerItems.length > 0 &&
         <div className="journey-ledger">
            <div className="journey-ledger-head">
               <span>순서</span>
               <span>이동 경로</span>
               <span>날짜</span>
               <span>여행 기록</span>
            </div>

            {ledgerItems.map((item) => {
               const mode = normalizeTransport(item.data);
               const Icon = modes[mode] || Plane;
               const label = TRANSPORTS[mode].label;
               return (
               <React.Fragment key={item.id}>
               {item.type === 'transit' ? (
                  <div className="journey-ledger-row transit">
                     <span className="ledger-index">{item.displayIndex}</span>
                     <div className="ledger-main">
                        <div className="ledger-route">
                           <Icon size={15}/>
                           <strong>{item.data.from_name}</strong>
                           <ArrowRight size={13}/>
                           <strong>{item.data.to_name}</strong>
                        </div>
                        <span className="ledger-subline">{[label, timingLabel(item.data)].filter(Boolean).join(' · ')}</span>
                     </div>
                     <span className="ledger-date">{formatDate(item.data.start_datetime)}</span>
                     <span className="ledger-memory muted">이동</span>
                  </div>
               ) : (
                  <div className="journey-ledger-row stay">
                     <span className="ledger-index"><MapPin size={14} aria-label="도착"/></span>
                     <div className="ledger-main">
                        <div className="ledger-route">
                           <strong>{item.city}</strong>
                           {item.duration !== null && <span className="nights-badge compact"><Moon size={12}/> {item.duration ? `${item.duration}박` : '당일'}</span>}
                        </div>
                        {item.data.journal && <span className="stop-weather">
                           {item.data.journal.favorite && <Star size={14} fill="currentColor" aria-label="베스트 장소"/>}
                           {item.data.journal.weather}
                           {item.data.journal.temperature != null && ' '+item.data.journal.temperature+'°C'}
                        </span>}
                        <span className="ledger-subline">{formatDate(item.data.start_datetime)} - {item.endDate ? formatDate(item.endDate) : '여행 종료'}</span>
                     </div>
                     <span className="ledger-date">{formatDate(item.data.start_datetime)}</span>
                     <div className="ledger-memory">
                        <div className="memory-preview-strip">
                           {item.media.slice(0, 4).map((m) => (
                              <button key={m.id} className="memory-thumb" type="button" aria-label={`${item.city} 사진 또는 영상 보기`}
                                onClick={() => onPreview({ ...m, city: item.city })}>
                                {m.media_type === 'video' ? '▶' : <img src={m.url} loading="lazy" decoding="async" alt="" />}
                              </button>
                           ))}
                           {item.media.length > 4 && <button type="button" className="memory-more" aria-label={`${item.city} 사진 더 보기`} onClick={() => onPreview(item.media[4])}>+{item.media.length - 4}</button>}
                           {item.media.length === 0 && <span className="memory-empty"><Camera size={13}/> 사진 없음</span>}
                        </div>
                        <button className="add-memories-btn compact" type="button" onClick={() => onUploadClick(item.data.id)}>
                           <Plus size={13}/> 사진
                        </button>
                     </div>
                     <button type="button" className="stop-note-link" onClick={() => setEditing(item.data)}
                        aria-label={item.city + (item.data.note?.trim() ? ' 메모 수정' : ' 메모 추가')}>
                        <FileEdit size={16}/>
                        <span>{item.data.note?.trim() || '메모 · 날씨 추가'}</span>
                     </button>
                  </div>
               )}
               </React.Fragment>
               );
            })}

         </div>}
      </div>
   );
};

export default TripJourney;
