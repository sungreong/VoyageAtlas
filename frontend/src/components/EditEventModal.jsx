import { useState } from 'react';
import { Save, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import TransportPicker from './TransportPicker';
import './EditEventModal.css';

function local(value) {
  const date = new Date(value);
  return value && Number.isFinite(+date)
    ? new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0,16) : '';
}

export default function EditEventModal({ event, onSave, onClose }) {
  const dialog = useModalDialog();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [transport, setTransport] = useState(event.transport || 'plane');
  const start = local(event.timing?.departure_at || event.start_datetime);
  const end = local(event.timing?.arrival_at || event.end_datetime);
  const time = event.timing && !event.timing.departure_at ? '' : start.slice(11);
  const submit = async e => {
    e.preventDefault();
    if (saving) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const { date, departure, arrival, title, from_name, to_name, note } = values;
    const dateTime = date + 'T' + (departure || '00:00');
    if (!title.trim() || !from_name.trim() || !to_name.trim()) return setError('구간 이름과 출발·도착 도시를 입력하세요.');
    if (arrival && new Date(arrival) <= new Date(dateTime)) return setError('도착은 출발보다 늦어야 합니다. 자정을 넘겼다면 다음 날짜를 선택하세요.');
    const payload = { id: event.id, title: title.trim(), from_name: from_name.trim(),
      to_name: to_name.trim(), transport, note };
    if (date !== start.slice(0,10) || departure !== time || arrival !== end) {
      payload.start_datetime = dateTime;
      payload.timing = {};
      if (departure) payload.timing.departure_at = new Date(dateTime).toISOString();
      if (arrival) payload.timing.arrival_at = new Date(arrival).toISOString();
    }
    setSaving(true);
    setError('');
    try { await onSave(payload); }
    catch { setSaving(false); setError('구간을 저장하지 못했어요. 입력값과 연결 상태를 확인하세요.'); }
  };
  return <dialog ref={dialog} className="travel-admin leg-editor" aria-labelledby="edit-heading"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); if (!saving) onClose(); }}>
    <header><h2 id="edit-heading">구간 수정</h2>
      <button disabled={saving} aria-label="구간 수정 닫기" onClick={onClose}><X size={20}/></button></header>
    <form onSubmit={submit}>
      <fieldset disabled={saving}>
        <label>구간 이름<input name="title" defaultValue={event.title || ''} required/></label>
        <div className="editor-pair">
          <label>출발 도시<input name="from_name" defaultValue={event.from_name || ''} required/></label>
          <label>도착 도시<input name="to_name" defaultValue={event.to_name || ''} required/></label>
        </div>
        <small>도시 이름을 수정해도 지도 위치는 유지됩니다.</small>
        <div className="editor-pair">
          <label>출발일<input name="date" type="date" defaultValue={start.slice(0,10)} required/></label>
          <label>출발 시각 (선택)<input name="departure" type="time" defaultValue={time}/></label>
        </div>
        <label>도착 일시 (선택)<input name="arrival" type="datetime-local" defaultValue={end}/></label>
        <small>기기 시간대 기준입니다. 출발·도착 시각을 입력하면 재생 중 하늘이 바뀝니다.</small>
        <div>이동수단</div>
        <TransportPicker value={transport} label="이동수단" onChange={setTransport}/>
        <label>메모<textarea name="note" defaultValue={event.note || ''} rows={2}/></label>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <footer>
        <button type="button" disabled={saving} onClick={onClose}>취소</button>
        <button className="primary" disabled={saving}><Save size={16}/>{saving ? '저장 중…' : '저장'}</button>
      </footer>
    </form>
  </dialog>;
}
