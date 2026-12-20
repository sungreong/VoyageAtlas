import { ENGINES, enginePower } from '../utils/starshipEngines';
import './StarshipTelemetry.css';

const clampPercent = (value) => `${Math.max(0, Math.min(100, Math.round(value * 100)))}%`;
export default function StarshipTelemetry({ visible, telemetry }) {
  if (!visible || !telemetry) return null;

  const loxFill = clampPercent(telemetry.lox ?? 0);
  const ch4Fill = clampPercent(telemetry.ch4 ?? 0);
  const headingRadians = telemetry.headingRadians || 0;
  const vectorTip = {
    x: 60 + Math.sin(headingRadians) * 42,
    y: 60 - Math.cos(headingRadians) * 42
  };
  const powers = ENGINES.map(engine => enginePower(engine, telemetry));
  const average = (offset, count) =>
    powers.slice(offset, offset + count).reduce((sum, value) => sum + value, 0) / count;
  const groupPower = { fixed: average(0, 20), gimbal: average(20, 10), core: average(30, 3) };

  return (
    <aside className="starship-telemetry" aria-label="스타십 모의 비행">
      <header><strong>스타십 · 모의 비행</strong><span>{telemetry.phase} {Math.floor(telemetry.progress * 100)}%</span></header>
      <div className="engine-stack">
        <svg className="starship-engine-map" viewBox="0 0 120 120" role="img" aria-label="북쪽 기준 진행 방향과 모의 엔진 출력">
          <circle className="engine-reticle" cx="60" cy="60" r="52" />
          <circle className="engine-reticle faint" cx="60" cy="60" r="31" />
          <line className="engine-vector" x1="60" y1="60" x2={vectorTip.x} y2={vectorTip.y} />
          {ENGINES.map(engine => {
            const power = powers[engine.index];
            return (
              <circle
                key={`${engine.group}-${engine.index}`}
                className={`engine-node ${power > 0.08 ? 'armed' : ''} ${power > 0.18 ? 'lit' : ''} ${power > 0.54 ? 'hot' : ''}`}
                cx={engine.cx}
                cy={engine.cy}
                r={engine.radius}
                style={{
                  '--engine-alpha': 0.16 + power * 0.84,
                  '--engine-heat': power
                }}
              />
            );
          })}
        </svg>
      </div>

      <div className="starship-metrics">
        <div className="metric-row">
          <span>속도</span>
          <strong>{Math.round(telemetry.speedKmh).toLocaleString()}</strong>
          <small>km/h</small>
        </div>
        <div className="metric-row">
          <span>고도</span>
          <strong>{Math.round(telemetry.altitudeKm)}</strong>
          <small>km</small>
        </div>
        <div className="fuel-row">
          <span>산소</span>
          <div className="fuel-bar" aria-hidden="true">
            <i style={{ width: loxFill }} />
          </div>
        </div>
        <div className="fuel-row">
          <span>메탄</span>
          <div className="fuel-bar methane" aria-hidden="true">
            <i style={{ width: ch4Fill }} />
          </div>
        </div>
        <div className="engine-output-grid" aria-label="엔진별 모의 출력">
          {[
            ['고정', groupPower.fixed, 'fixed'],
            ['짐벌', groupPower.gimbal, 'gimbal'],
            ['중심', groupPower.core, 'core']
          ].map(([label, power, tone]) => (
            <div className="engine-output-row" key={label}>
              <span>{label}</span>
              <b><i className={tone} style={{ transform: `scaleX(${power})` }} /></b>
              <em>{Math.round(power * 100)}%</em>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
