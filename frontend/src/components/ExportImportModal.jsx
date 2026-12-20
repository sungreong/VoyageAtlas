import { useState, useEffect, useMemo } from 'react';
import {
  Download, Upload, X, FileJson, CheckCircle2, AlertCircle,
  FileSpreadsheet, Settings, MapPin, Calendar, Plane, CheckSquare, Square, Globe
} from 'lucide-react';
import './ExportImportModal.css';
import TravelImport from './TravelImport';
import { useModalDialog } from '../hooks/useModalDialog';

const fmtDisplay  = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,'0')}.${String(d.getDate()).padStart(2,'0')}`;
};

const ExportImportModal = ({ transfer, onClose, onRefresh }) => {
  // ── All trips from backend ──────────────────────────────────
  const [allTrips, setAllTrips]       = useState([]);
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);

  // ── Date filter (upper section) ─────────────────────────────
  // Empty = no filter (show all)
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd,   setFilterEnd]   = useState('');

  // ── Per-trip exclusion (lower section) ──────────────────────
  // Stores IDs that the user manually UNCHECKED from the filtered list
  const [excludedIds, setExcludedIds] = useState(new Set());

  // ── Export options ──────────────────────────────────────────
  const [exportFormat, setExportFormat] = useState('json');
  const [detailLevel,  setDetailLevel]  = useState('basic');
  const [isExporting,  setIsExporting]  = useState(false);

  const [isImporting,setIsImporting] = useState(false);
  const dialog = useModalDialog();
  const [importTab,setImportTab] = useState(true);
  const [message, setMessage] = useState(null);

  // Always use a fresh selection when entering export after an import.
  useEffect(() => {
    if (importTab) return;
    let active = true;
    setIsLoadingTrips(true);
    setMessage(null);
    setExcludedIds(new Set());
    transfer.summary().then(trips => {
      if (active) setAllTrips(trips);
    }).catch(() => {
      if (active) {
        setAllTrips([]);
        setMessage({ type: 'error', text: '여행 목록을 불러오지 못했어요. 내보내기 탭을 다시 열어 주세요.' });
      }
    }).finally(() => {
      if (active) setIsLoadingTrips(false);
    });
    return () => { active = false; };
  }, [importTab, transfer]);

  // ── Filtered trips (by date range) ─────────────────────────
  // Date filter: trips that overlap with [filterStart, filterEnd]
  const filteredTrips = useMemo(() => {
    if (!filterStart && !filterEnd) return allTrips;
    const s = filterStart ? new Date(filterStart + 'T00:00:00') : null;
    const e = filterEnd ? new Date(filterEnd + 'T23:59:59.999') : null;
    return allTrips.filter(t => {
      const tStart = t.start_date ? new Date(t.start_date) : null;
      const tEnd   = t.end_date   ? new Date(t.end_date)   : null;
      if (!tStart && !tEnd) return false;
      if (s && tEnd   && tEnd   < s) return false;
      if (e && tStart && tStart > e) return false;
      return true;
    });
  }, [allTrips, filterStart, filterEnd]);

  // Reset exclusions when filter changes
  useEffect(() => {
    setExcludedIds(new Set());
  }, [filterStart, filterEnd]);

  // ── Selected trips = filtered minus manually excluded ───────
  const selectedTrips = useMemo(
    () => filteredTrips.filter(t => !excludedIds.has(t.id)),
    [filteredTrips, excludedIds]
  );

  const allFilteredSelected = excludedIds.size === 0;

  const toggleTrip = (id) => {
    setExcludedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      // Exclude all filtered
      setExcludedIds(new Set(filteredTrips.map(t => t.id)));
    } else {
      // Include all filtered
      setExcludedIds(new Set());
    }
  };

  // ── Export ──────────────────────────────────────────────────
  const handleExport = async () => {
    if (selectedTrips.length === 0) {
      setMessage({ text: '내보낼 여행이 없습니다. 선택을 확인하세요.', type: 'error' });
      return;
    }
    try {
      setIsExporting(true);
      setMessage(null);

      const data = await transfer.download({
        format: exportFormat, detail: exportFormat === 'csv' ? 'basic' : detailLevel,
        ids: selectedTrips.map(trip => trip.id)
      });
      const extension = exportFormat === 'excel' ? 'xlsx' : exportFormat;
      const filename = `voyage_atlas_${new Date().toISOString().slice(0, 10)}.${extension}`;
      const blobUrl = window.URL.createObjectURL(data);
      Object.assign(document.createElement('a'), { href: blobUrl, download: filename }).click();
      window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1500);

      setMessage({
        text: `${exportFormat.toUpperCase()} 내보내기 완료! (여행 ${selectedTrips.length}개)`,
        type: 'success'
      });
    } catch (err) {
      console.error('Export failed', err);
      setMessage({ text: '내보내기 실패. 다시 시도해 주세요.', type: 'error' });
    } finally {
      setIsExporting(false);
    }
  };

  // ── Import ──────────────────────────────────────────────────
  return (
      <dialog ref={dialog} className="modal-content export-import-modal" aria-labelledby="transfer-title"
        onCancel={e => { e.preventDefault(); if (!isImporting) onClose(); }}>
        {/* Header */}
        <div className="dm-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <div className="transfer-icon">
              <FileJson size={32} color="currentColor" />
            </div>
            <h2 id="transfer-title">여행 데이터</h2>
          </div>
          <button className="icon-btn-secondary" aria-label="여행 데이터 닫기" disabled={isImporting} onClick={onClose}><X size={20} /></button>
        </div>

        <div className="transfer-nav">
          <button disabled={isImporting} aria-pressed={importTab} onClick={() => setImportTab(true)}><Upload size={17}/>가져오기</button>
          <button disabled={isImporting} aria-pressed={!importTab} onClick={() => setImportTab(false)}><Download size={17}/>내보내기</button>
        </div>
        <div hidden={!importTab}>
          <TravelImport transfer={transfer} onSaved={onRefresh} busy={isImporting} setBusy={setIsImporting}/>
        </div>
        <div hidden={importTab}>
          <div className="portability-section">
            {/* ① Date Filter — TOP */}
            <div className="epm-sub-label">
              <Calendar size={16} /> 여행 기간
            </div>
            <div className="epm-date-panel">
              <div className="epm-date-hint-row">
                <span>{filterStart || filterEnd ? '선택한 기간의 여행만 표시해요.' : '날짜를 비워 두면 모든 여행을 표시해요.'}</span>
                {(filterStart || filterEnd) && (
                  <button
                    className="epm-clear-btn"
                    onClick={() => { setFilterStart(''); setFilterEnd(''); }}
                    title="필터 초기화"
                  >초기화</button>
                )}
              </div>
              <div className="epm-date-row">
                <div className="epm-date-field">
                  <label className="epm-date-label" htmlFor="export-from">시작일</label>
                  <input
                    type="date"
                    className="epm-date-input"
                    id="export-from" value={filterStart}
                    max={filterEnd || undefined}
                    onChange={e => setFilterStart(e.target.value)}
                  />
                </div>
                <div className="epm-date-sep">~</div>
                <div className="epm-date-field">
                  <label className="epm-date-label" htmlFor="export-to">종료일</label>
                  <input
                    type="date"
                    className="epm-date-input"
                    id="export-to" value={filterEnd}
                    min={filterStart || undefined}
                    onChange={e => setFilterEnd(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* ② Trip Selection — filtered, deselect to exclude */}
            <div className="export-sub-label" style={{ marginTop: 2 }}>
              <Plane size={16} /> 내보낼 여행
            </div>
            <div className="trip-selection-panel">
              {/* Select All row */}
              <button type="button" className="trip-select-all-row" onClick={toggleSelectAll} disabled={!filteredTrips.length}>
                <span className="trip-checkbox">
                  {allFilteredSelected
                    ? <CheckSquare size={18} color="currentColor" />
                    : <Square size={18} color="currentColor" />
                  }
                </span>
                <span className="trip-select-all-label">
                  {allFilteredSelected ? '전체 선택 해제' : '전체 선택'}
                </span>
                <span className="trip-count-badge">
                  {selectedTrips.length} / {filteredTrips.length}
                </span>
              </button>

              {/* Cards */}
              <div className="trip-cards-list">
                {isLoadingTrips ? (
                  <div className="trip-loading">
                    <Globe size={24} className="spinning" />
                    <span>여행 목록을 불러오는 중…</span>
                  </div>
                ) : filteredTrips.length === 0 ? (
                  <div className="trip-empty">
                    <Plane size={24} />
                    <span>
                      {allTrips.length === 0
                        ? '여행 기록이 없습니다.'
                        : '해당 기간에 여행이 없습니다.'}
                    </span>
                  </div>
                ) : (
                  filteredTrips.map(trip => {
                    const included = !excludedIds.has(trip.id);
                    return (
                      <label key={trip.id} className={`trip-card-select ${included ? 'selected' : 'excluded'}`}>
                        <input type="checkbox" checked={included} onChange={() => toggleTrip(trip.id)} />
                        <span className="trip-card-info">
                          <span className="trip-card-title">
                            <Plane size={12} style={{ marginRight: 4, opacity: 0.7 }} />
                            {trip.title}
                          </span>
                          <span className="trip-card-meta">
                            <span className="trip-card-dates">
                              <Calendar size={11} />
                              {fmtDisplay(trip.start_date)}
                              {trip.end_date && trip.end_date !== trip.start_date
                                ? ` ~ ${fmtDisplay(trip.end_date)}`
                                : ''}
                            </span>
                          </span>
                          {included && trip.destinations?.length > 0 && (
                            <span className="trip-card-destinations">
                              {trip.destinations.slice(0, 5).map((d, i) => (
                                <span key={i} className="dest-tag">
                                  <MapPin size={9} />{d}
                                </span>
                              ))}
                              {trip.destinations.length > 5 && (
                                <span className="dest-tag more">+{trip.destinations.length - 5}</span>
                              )}
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* ③ Export Options */}
            <div className="export-controls">
              <div className="form-group">
                <label className="neon-label"><FileJson size={14} /> 파일 형식</label>
                <div className="format-toggle">
                  <button className={`format-btn ${exportFormat === 'json' ? 'active' : ''}`}
                    onClick={() => setExportFormat('json')} type="button">
                    <FileJson size={16} /> JSON
                  </button>
                  <button className={`format-btn ${exportFormat === 'excel' ? 'active' : ''}`}
                    onClick={() => setExportFormat('excel')} type="button">
                    <FileSpreadsheet size={16} /> 엑셀
                  </button>
                  <button className={`format-btn ${exportFormat === 'csv' ? 'active' : ''}`}
                    onClick={() => setExportFormat('csv')} type="button">
                    <FileSpreadsheet size={16} /> CSV
                  </button>
                </div>
              </div>

              {exportFormat === 'csv' ? <p>CSV에는 이동 경로와 구간 메모만 포함됩니다.</p> : <div className="form-group">
                <label className="neon-label"><Settings size={14} /> 내보낼 내용</label>
                <div className="detail-toggle">
                  <button className={`detail-btn ${detailLevel === 'basic' ? 'active' : ''}`}
                    onClick={() => setDetailLevel('basic')} type="button">
                    기본 경로
                  </button>
                  <button className={`detail-btn ${detailLevel === 'detailed' ? 'active' : ''}`}
                    onClick={() => setDetailLevel('detailed')} type="button">
                    상세 기록
                  </button>
                </div>
              </div>}

              <button
                className="neon-btn primary wide-btn"
                onClick={handleExport}
                disabled={isLoadingTrips || isExporting || selectedTrips.length === 0}
              >
                {isExporting
                  ? '준비 중…'
                  : `여행 ${selectedTrips.length}개 저장`}
              </button>
            </div>
          </div>

        </div>

        {/* Status */}
        {message && !importTab && (
          <div role="status" className={`status-message ${message.type}`}>
            {message.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{message.text}</span>
          </div>
        )}

      </dialog>
  );
};

export default ExportImportModal;
