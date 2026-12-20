import { TRANSPORTS } from '../config/transports';
import { Play, Pause, SkipForward, SkipBack, Lock, Unlock } from 'lucide-react';

export default function PlaybackControls({
  currentVisibleIndex,
  visibleEvents,
  currentVisibleEvent,
  formatDate,
  activeTransportCopy,
  handleVisibleIndexChange,
  isPlaying,
  setIsPlaying,
  speed,
  setSpeed,
  vehicleMode,
  setVehicleMode,
  freeCameraMode,
  handleCameraModeToggle
}) {
  return (
    <div className="controls-container glass-panel">
      <div className="journey-beat" role="status" aria-atomic="true">
        <span>{currentVisibleIndex >= 0 ? `${currentVisibleIndex + 1} / ${visibleEvents.length} 구간` : 'No route'}</span>
        <strong key={currentVisibleEvent?.id ?? currentVisibleIndex}>
          {currentVisibleEvent
            ? `${currentVisibleEvent.from_name || 'Unknown'} → ${currentVisibleEvent.to_name || 'Unknown'}`
            : '조건에 맞는 경로가 없어요'}
        </strong>
        <small>{currentVisibleEvent ? `${formatDate(currentVisibleEvent.start_datetime)} · ${activeTransportCopy.label}` : '기간이나 장소 필터를 변경하세요'}</small>
      </div>

      <div className="playback-controls">
        <button type="button" aria-label="이전 구간" onClick={() => handleVisibleIndexChange(Math.max(0, currentVisibleIndex - 1))} disabled={currentVisibleIndex <= 0}><SkipBack /></button>
        <button type="button" className="play-btn" aria-label={isPlaying ? '일시 정지' : '재생'} onClick={() => visibleEvents.length > 0 && setIsPlaying(!isPlaying)} disabled={visibleEvents.length === 0}>
          {isPlaying ? <Pause /> : <Play />}
        </button>
        <button type="button" aria-label="다음 구간" onClick={() => handleVisibleIndexChange(Math.min(visibleEvents.length - 1, currentVisibleIndex + 1))} disabled={currentVisibleIndex >= visibleEvents.length - 1}><SkipForward /></button>
      </div>

      <div className="scrubber-container">
        <input
          type="range" aria-label="여행 구간 선택"
          aria-valuetext={currentVisibleEvent ? `${currentVisibleIndex + 1}구간 ${currentVisibleEvent.from_name} → ${currentVisibleEvent.to_name}` : '등록된 경로 없음'}
          min="0"
          max={Math.max(0, visibleEvents.length - 1)}
          value={currentVisibleIndex >= 0 ? currentVisibleIndex : 0}
          onChange={(e) => handleVisibleIndexChange(parseInt(e.target.value))}
          disabled={visibleEvents.length === 0}
        />
        {visibleEvents.length > 1 && visibleEvents.length <= 40 && (
          <div className="scrubber-ticks" aria-hidden="true">
            {visibleEvents.map((event, index) => (
              <span
                key={event.id ?? index}
                className={index === currentVisibleIndex ? 'active' : ''}
                style={{ left: `${(index / (visibleEvents.length - 1)) * 100}%` }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="speed-toggle">
        <label htmlFor="speed-select">속도</label>
        <select
          id="speed-select"
          value={speed}
          onChange={(e) => setSpeed(parseFloat(e.target.value))}
        >
          <option value="0.5">0.5x</option>
          <option value="1">1.0x</option>
          <option value="2">2.0x</option>
          <option value="4">4.0x</option>
        </select>
      </div>

      <div className="vehicle-toggle">
        <label htmlFor="vehicle-select">이동수단</label>
        <select
          id="vehicle-select"
          value={vehicleMode}
          onChange={(e) => setVehicleMode(e.target.value)}
        >
          <option value="plane">기록대로</option>
          <option value="aircraft">비행기</option>
          {Object.entries(TRANSPORTS).filter(([mode]) => mode !== 'plane').map(([mode, config]) => (
            <option key={mode} value={mode}>{config.option}</option>
          ))}
        </select>
      </div>

      <button
        className={`camera-toggle ${freeCameraMode ? 'unlocked' : 'locked'}`}
        onClick={handleCameraModeToggle}
        type="button"
        aria-pressed={freeCameraMode}
        title={freeCameraMode ? '자유 시점' : '자동 추적'}
      >
        {freeCameraMode ? <Unlock size={16} /> : <Lock size={16} />}
        <span>{freeCameraMode ? '자유 시점' : '자동 추적'}</span>
      </button>
    </div>
  );
}
