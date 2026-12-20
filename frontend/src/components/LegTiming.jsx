import { Clock3 } from 'lucide-react';
import './LegTiming.css';

export default function LegTiming({ value = {}, onChange }) {
  const { departure = '', arrival = '' } = value;
  const overnight = departure && arrival && arrival < departure;
  return (
    <details className="leg-timing">
      <summary><Clock3 size={15}/> {departure || arrival
        ? `${departure || '출발 미정'} → ${arrival || '도착 미정'}${overnight ? ' (+1일)' : ''}`
        : '이동 시각 추가 (선택)'}</summary>
      <div>
        <label>출발 시각<input type="time" value={departure}
          onChange={e => onChange({ ...value, departure: e.target.value })}/></label>
        <label>도착 시각<input type="time" value={arrival}
          onChange={e => onChange({ ...value, arrival: e.target.value })}/></label>
      </div>
      <p>기기 시간대 기준 · {Intl.DateTimeFormat().resolvedOptions().timeZone}
        {overnight && ' · 다음 날 도착'}</p>
    </details>
  );
}
