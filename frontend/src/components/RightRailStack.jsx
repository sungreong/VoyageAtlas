import {
  BookOpen,
  Calendar,
  ChevronDown,
  Database,
  Globe,
  Plus,
  ArrowLeftRight,
  SlidersHorizontal,
  SunMoon
} from 'lucide-react';
import ContinentNavigator from './ContinentNavigator';
import GlobeThemeSettings from './GlobeThemeSettings';
import SimulationExportPanel from './SimulationExportPanel';

const RightRailStack = ({
  favoritesApi,
  simulationLayoutActive,
  showForm,
  onOpenTravel,
  onCloseTravel,
  showUtilityRail,
  onUtilityRailToggle,
  showCalendar,
  setShowCalendar,
  showDataManagement,
  setShowDataManagement,
  showExportImport,
  setShowExportImport,
  showStats,
  setShowStats,
  showGlobeSettings,
  setShowGlobeSettings,
  globeVisual,
  setGlobeVisual,
  referenceLng,
  suggestedFavorite,
  onSuggestedFavoriteDone,
  onNavigate,
  eventCount,
  filterSummary,
  recorder,
  viewMode,
  onViewModeChange,
  onStartRecording,
  onCancelRecording,
  onOpenManager
}) => (
  <aside className={`right-rail-stack ${showUtilityRail || suggestedFavorite ? 'tools-visible' : ''} ${showGlobeSettings ? 'theme-open' : ''} ${simulationLayoutActive ? 'simulation-compact' : ''}`} aria-label="Globe command rail">
    <div className={`hud-overlay top-right hud-font glass-panel ${showUtilityRail ? 'tools-open' : ''} ${showGlobeSettings ? 'theme-open' : ''}`}>
      <button
        className="add-toggle-btn"
        title={showForm ? 'Close travel form' : 'Add travel'}
        onClick={showForm ? onCloseTravel : onOpenTravel}
      >
        {showForm ? <ChevronDown /> : <Plus /> }
        <span className="btn-label">{showForm ? '닫기' : '여행 추가'}</span>
      </button>

      <button className="log-btn" title="View journey log" onClick={onOpenManager}>
        <BookOpen size={17} />
        <span className="btn-label">여행 기록</span>
      </button>

      <button
        className={`utility-drawer-toggle ${showUtilityRail ? 'active' : ''}`}
        onClick={onUtilityRailToggle}
        aria-expanded={showUtilityRail}
        title={showUtilityRail ? '도구 닫기' : '도구 열기'}
      >
        <SlidersHorizontal size={18} />
        <span>도구</span>
        <ChevronDown size={16} className="drawer-chevron" />
      </button>

      {showUtilityRail && (
        <div className="utility-drawer">
          <div className="sun-settings">
            <label htmlFor="solar-mode"><SunMoon size={18}/> 낮과 밤</label>
            <select id="solar-mode" aria-describedby="solar-help" value={globeVisual.solarMode}
              onChange={e => setGlobeVisual({ ...globeVisual, solarMode: e.target.value })}>
              <option value="auto">자동</option>
              <option value="live">현재 시각</option>
              <option value="recorded">여행 시각</option>
              <option value="off">끄기</option>
            </select>
            <small id="solar-help">{{
              auto: '평소에는 현재 시각, 재생 중에는 구간별 기록 시각을 사용해요.',
              live: '재생 중에도 지금의 낮과 밤을 보여 줘요.',
              recorded: '선택한 구간의 기록 시각을 사용해요. 기록이 없으면 현재 시각을 보여 줘요.',
              off: '낮과 밤 구분 없이 지구본을 표시해요.'
            }[globeVisual.solarMode]}</small>
          </div>
          <button
            className={`neon-btn-icon ${showCalendar ? 'active' : ''}`}
            onClick={() => setShowCalendar(!showCalendar)}
            title="Calendar View"
          >
            <Calendar size={20} />
            <span className="btn-label">달력</span>
          </button>
          <button
            className={`neon-btn-icon ${showDataManagement ? 'active' : ''}`}
            onClick={() => setShowDataManagement(!showDataManagement)}
            title="여행 관리"
          >
            <Database size={20} />
            <span className="btn-label">여행 관리</span>
          </button>
          <button
            className={`neon-btn-icon ${showExportImport ? 'active' : ''}`}
            onClick={() => setShowExportImport(!showExportImport)}
            title="Export/Import Data"
          >
            <ArrowLeftRight size={20} />
            <span className="btn-label">내보내기 / 가져오기</span>
          </button>
          <button
            className={`neon-btn-icon ${showStats ? 'active' : ''}`}
            onClick={() => setShowStats(!showStats)}
            title="여행 여권과 통계"
          >
            <Globe size={20} />
            <span className="btn-label">여권 · 통계</span>
          </button>
          <GlobeThemeSettings
            open={showGlobeSettings}
            value={globeVisual}
            onChange={setGlobeVisual}
            onOpenChange={setShowGlobeSettings}
          />
        </div>
      )}
    </div>

    <ContinentNavigator favoritesApi={favoritesApi}
      referenceLng={referenceLng}
      suggestedFavorite={suggestedFavorite}
      onSuggestedFavoriteDone={onSuggestedFavoriteDone}
      onNavigate={onNavigate}
    />

    <SimulationExportPanel
      eventCount={eventCount}
      filterSummary={filterSummary}
      recorder={recorder}
      viewMode={viewMode}
      onViewModeChange={onViewModeChange}
      onStart={onStartRecording}
      onCancel={onCancelRecording}
    />
  </aside>
);

export default RightRailStack;
