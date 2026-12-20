import { lazy, Suspense, useState } from 'react';
import { useModalDialog } from '../hooks/useModalDialog';
import './StopNote.css';

const CountryField = lazy(() => import('./CountryField'));

export default function StopNote({ event, onSave, onClose }) {
  const dialog = useModalDialog();
  const [text, setText] = useState(event.note || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [record, setRecord] = useState(event.journal || {});
  const update = changes => setRecord(prev => ({ ...prev, ...changes }));
  const changed = text.trim() !== (event.note || '').trim() || JSON.stringify(record) !== JSON.stringify(event.journal || {});
  async function submit(e) {
    e.preventDefault();
    if (!changed || saving) return;
    setSaving(true);
    setError(false);
    try {
      await onSave(event.id, { note: text.trim(), ...(record !== event.journal && Object.keys(record).length ? {journal:record} : {}) });
      onClose();
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  return <dialog ref={dialog} className="stop-note" aria-labelledby="stop-note-heading"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); if (!saving) onClose(); }}>
    <form onSubmit={submit}>
      <h2 id="stop-note-heading">{event.to_name} 메모</h2>
      <p>{new Date(event.start_datetime).toLocaleDateString('ko-KR')} · {event.from_name} 출발</p>
      <textarea aria-label="경유지 메모" placeholder="이곳에서 가장 기억에 남는 순간은?" rows={5}
        value={text} readOnly={saving} onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form.requestSubmit();
          }
        }}/>
      <div className="stop-fields">
        <label className="stop-best"><input type="checkbox" checked={!!record.favorite} onChange={e => update({favorite:e.target.checked})}/>베스트 장소에 추가</label>
        <Suspense fallback={<span>국가 목록 로딩 중…</span>}>
          <CountryField event={event} value={record.country} onChange={country => update({country})}/>
        </Suspense>
        <div>
          <label>날씨<select value={record.weather || ''} onChange={e => update({weather:e.target.value || null})}>
            <option value="">미기록</option>
            {['맑음','흐림','비','눈','안개','바람'].map(w => <option key={w}>{w}</option>)}
          </select></label>
          <label>기온 (°C)<input type="number" step="0.1" min="-100" max="70" placeholder="예) 18" value={record.temperature ?? ''}
            onChange={e => update({temperature:e.target.value === '' ? null : Number(e.target.value)})}/></label>
        </div>
      </div>
      {error && <p role="alert">저장을 확인하지 못했어요. 다시 시도해 주세요.</p>}
      <footer>
        <button type="button" disabled={saving} onClick={onClose}>취소</button>
        <button type="submit" disabled={saving || !changed}>{saving ? '저장 중…' : event.note && !text.trim() ? '메모 지우고 저장' : '저장'}</button>
      </footer>
    </form>
  </dialog>;
}
