import TripLabels from './TripLabels';
import { categories, journalDraft } from '../utils/tripJournal';
import React from 'react';
import { Calendar, MapPin, Camera, DollarSign, Edit, Route } from 'lucide-react';
import './TripOverview.css';

const TripOverview = ({ 
    trip, 
    stats, 
    mediaCount, 
    prepItems, 
    cities, 
    isEditing, 
    editValues, 
    setEditValues, 
    setIsEditing, 
    saving, onSave
}) => {
    const total = Object.values(editValues.expenses).reduce((sum,v) => sum + Number(v),0);
    const checkedCount = prepItems.filter(i => i.is_checked).length;
    const totalPrep = prepItems.length;
    const prepPercent = totalPrep > 0 ? Math.round((checkedCount / totalPrep) * 100) : 0;

    return (
      <div className="overview-tab-content">
         <div className="overview-stats-row">
            <div className="stat-card-compact">
               <div className="stat-icon-small"><Calendar size={20}/></div>
               <div className="stat-info-compact">
                  <span className="val">{stats?.days}</span>
                  <span className="lbl">여행 일수</span>
               </div>
            </div>
            <div className="stat-card-compact">
               <div className="stat-icon-small"><MapPin size={20}/></div>
               <div className="stat-info-compact">
                  <span className="val">{stats?.cityCount}</span>
                  <span className="lbl">방문 도시</span>
               </div>
            </div>
            <div className="stat-card-compact">
               <div className="stat-icon-small"><Camera size={20}/></div>
               <div className="stat-info-compact">
                  <span className="val">{mediaCount}</span>
                  <span className="lbl">사진·영상</span>
               </div>
            </div>
            <div className="stat-card-compact cost-highlight">
               <div className="stat-icon-small"><DollarSign size={20}/></div>
               <div className="stat-info-compact">
                  {isEditing ? (
                       <input 
                          type="number" aria-label="예산 (달러)"
                          className="cost-field-simple"
                          value={editValues.cost}
                          onChange={e => setEditValues({...editValues, cost: e.target.value})}
                       />
                  ) : (
                      <span className="val">${parseFloat(editValues.cost || 0).toLocaleString()}</span>
                  )}
                  <span className="lbl">예산</span>
               </div>
            </div>
         </div>

         <div className="overview-grid-main">
           {/* Primary: 여행 메모 */}
           <div className="overview-main-column">
              <div className="overview-card glass-panel reflection-box-v2">
                 <div className="card-header-with-action">
                    <div>
                       <h2 className="premium-header">여행 기록</h2>
                       <span className="card-subtitle">메모 · 태그 · 동행인 · 지출</span>
                    </div>
                    {!isEditing && (
                        <button className="edit-icon-btn" aria-label="메모와 예산 수정" onClick={() => setIsEditing(true)}>
                           <Edit size={16}/>
                        </button>
                    )}
                 </div>
                 
                 {isEditing ? <TripLabels draft={editValues} onChange={setEditValues}/> :
                    <div className="journal-read">
                      {trip.journal?.tags?.map(tag => <span key={tag}>#{tag}</span>)}
                      {!!editValues.companions && <p>함께한 사람 · {editValues.companions}</p>}
                    </div>}
                 <div className="reflection-display">
                    {isEditing ? (
                        <textarea 
                           className="reflection-editor"
                           value={editValues.note}
                           aria-label="Trip reflection"
                           placeholder="어떤 순간이 가장 기억에 남나요?"
                           onChange={e => setEditValues({...editValues, note: e.target.value})}
                        />
                    ) : (
                        <div className="reflection-text-wrapper">
                           <p className={!editValues.note ? "empty-reflection" : "rich-reflection"}>
                              {editValues.note || "아직 작성한 메모가 없어요."}
                           </p>
                        </div>
                    )}
                 </div>

                 <div className="trip-spend">
                   <strong>실제 지출 · {total.toLocaleString()}원</strong>
                   <div className="expense-fields">
                     {Object.entries(categories).map(([key,label]) => isEditing ?
                       <label key={key}>{label} (원)
                         <input type="number" inputMode="numeric" min="0" placeholder="0" value={editValues.expenses[key] ?? ''}
                           onChange={e => setEditValues({...editValues, expenses:{...editValues.expenses,[key]:e.target.value}})}/>
                       </label> : <span key={key}>{label} · {(editValues.expenses[key] || 0).toLocaleString()}원</span>)}
                   </div>
                 </div>
                 {isEditing && (
                    <div className="editor-controls">
                       <button className="save-btn primary" disabled={saving} onClick={onSave}>{saving ? '저장 중…' : '저장'}</button>
                       <button className="cancel-btn" disabled={saving} onClick={() => { setEditValues(journalDraft(trip)); setIsEditing(false); }}>취소</button>
                    </div>
                 )}
              </div>
           </div>

           {/* Sidebar: Stats & Route */}
           <div className="overview-sidebar">
               {/* Preparation Summary Snapshot */}
               <div className="overview-card glass-panel prep-summary-snapshot">
                  <h3 className="sidebar-label">여행 준비</h3>
                  <div className="sidebar-content-wrap">
                     <div className="sidebar-stats-row">
                        <span className="stat-label">{checkedCount}/{totalPrep}개 완료</span>
                        <span className="stat-val">{prepPercent}%</span>
                     </div>
                     <div className="progress-bar-wrap thin">
                        <div className="progress-fill" style={{width: `${prepPercent}%`}}></div>
                     </div>
                  </div>
               </div>

              <div className="overview-card glass-panel route-card-v2">
                 <div className="route-card-header">
                    <h3 className="sidebar-label">여행 경로</h3>
                    <span><Route size={13} /> {cities.length}곳</span>
                 </div>
                 <div className="compact-route-list">
                    <div className="route-stop start">
                       <div className="stop-marker"></div>
                       <span>{trip.events[0]?.from_name}</span>
                    </div>
                    {cities.map((city) => (
                       <React.Fragment key={city}>
                          <div className="route-link-line"></div>
                          <div className="route-stop">
                             <div className="stop-marker active"></div>
                             <span>{city}</span>
                          </div>
                       </React.Fragment>
                    ))}
                 </div>
              </div>
            </div>
         </div>
      </div>
    );
};

export default TripOverview;
