import { Plus, Minus, Scan, Globe2, LocateFixed, Orbit } from 'lucide-react';
import './GlobeViewControls.css';

const choices = [
  ['in', Plus, '확대'],
  ['out', Minus, '축소'],
  ['side', Orbit, '측면 추적'],
  ['near', LocateFixed, '가까이 보기'],
  ['route', Scan, '구간 전체 보기'],
  ['world', Globe2, '지구 전체 보기']
];

export default function GlobeViewControls({ onSelect, hasRoute, side }) {
  return (
    <div className="globe-views" role="group" aria-label="지구본 보기">
      {choices.map(([key, Icon, title]) => (
        (!hasRoute && ['route', 'near', 'side'].includes(key)) ? null :
          <button key={key} type="button" onClick={event => { onSelect(key); if (event.detail) event.currentTarget.blur(); }}
            aria-label={title} aria-pressed={key === 'side' ? side : undefined} title={title} data-view={key}>
            <Icon size={19} strokeWidth={1.8}/>
            {key === 'side' && <b>측면</b>}
            <span aria-hidden="true">{title}</span>
          </button>
      ))}
    </div>
  );
}
