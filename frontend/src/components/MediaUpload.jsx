import FilePreview from './FilePreview';
import { fileKey, selectNewMedia, uploadBatches } from '../utils/mediaSelection';
import { useRef, useState } from 'react';
import { Check, FolderPlus, Upload, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import './MediaUpload.css';

export default function MediaUpload({ media, stops, initialId, onUploaded, onClose }) {
  const dialog = useModalDialog();
  const picker = useRef(null);
  const [eventId, setEventId] = useState(initialId ?? (stops.length === 1 ? stops[0].id : ''));
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const pending = items.filter(item => item.state !== 'done');
  const done = items.length - pending.length;
  const failed = items.filter(item => item.state === 'failed').length;

  function add(files) {
    if (busy) return;
    const next = selectNewMedia(items.map(item => item.file), files)
      .map(file => ({ file, key: fileKey(file), state: 'ready' }));
    setItems(current => [...current, ...next]);
    setNotice(next.length === files.length ? '' : '중복 파일, 빈 파일, 사진·영상 이외의 파일은 제외했어요.');
  }

  async function send() {
    if (busy || eventId === '' || !pending.length) return;
    setBusy(true);
    setNotice('');
    const saved = [];
    let failures = 0;
    for (const batch of uploadBatches(pending)) {
      const keys = new Set(batch.map(item => item.key));
      const mark = (state, percent = 0) => setItems(current => current.map(entry =>
        keys.has(entry.key) ? { ...entry, state, percent } : entry));
      mark('sending');
      let finished = false;
      let percent = 0;
      try {
        const result = await media.upload(eventId, batch.map(item => item.file), progress => {
          if (finished || !progress.total) return;
          const next = Math.floor(100 * progress.loaded / progress.total);
          if (next > percent) {
            percent = next;
            mark('sending', percent);
          }
        });
        if (result?.length !== batch.length) throw new Error('Missing uploaded media');
        saved.push(...result);
        mark('done');
      } catch {
        mark('failed');
        failures += batch.length;
      } finally { finished = true; }
    }
    try {
      if (saved.length) await onUploaded(saved, eventId);
      if (!failures) onClose();
      else setNotice(`${failures}개를 올리지 못했어요. 실패한 파일만 다시 시도할 수 있어요.`);
    } catch {
      setNotice('업로드한 파일을 목록에 반영하지 못했어요. 여행을 다시 열어 확인하세요.');
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="media-upload" aria-labelledby="upload-heading"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); if (!busy) onClose(); }}>
    <header><h2 id="upload-heading">사진과 영상 추가</h2>
      <button aria-label="업로드 닫기" disabled={busy} onClick={onClose}><X size={20}/></button>
    </header>
    <label>저장할 구간
      <select value={eventId} disabled={busy || done > 0} onChange={e => setEventId(e.target.value)}>
        <option value="" disabled>구간을 선택하세요</option>
        {stops.map((leg,index) => <option key={leg.id} value={leg.id}>
          {index+1}. {leg.from_name ? leg.from_name + ' → ' : ''}{leg.to_name}
          {leg.start_datetime && ' · ' + new Date(leg.start_datetime).toLocaleDateString('ko-KR')}
        </option>)}
      </select>
    </label>
    <input ref={picker} hidden type="file" accept="image/*,video/*" multiple
      onChange={e => { add(e.target.files); e.target.value = ''; }}/>
    <button className="upload-drop" data-drag={drag} disabled={busy}
      onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
      onClick={() => picker.current.click()}>
      <FolderPlus size={22}/>{items.length ? '파일 더 선택' : '파일 선택 또는 여기에 끌어놓기'}
    </button>
    <div className="upload-list">
      {items.map(item => <div className="upload-entry" key={item.key}>
        <FilePreview file={item.file}/>
        <div><strong>{item.file.name}</strong><small>{(item.file.size/1048576).toFixed(2)} MB</small></div>
        {item.state === 'done' && <Check aria-label="완료" size={18}/>}
        {item.state === 'sending' && <span>{item.percent === 100 ? '처리 중' : item.percent+'%'}</span>}
        {item.state === 'failed' && <span className="failed">실패</span>}
        {!busy && item.state !== 'done' && <button aria-label={item.file.name+' 제외'}
          onClick={() => setItems(items.filter(entry => entry.key !== item.key))}><X size={17}/></button>}
      </div>)}
    </div>
    <p role="status">{notice || (items.length ? (busy || done ? `${done} / ${items.length}개 완료` : `${items.length}개 선택`) : '사진에 위치 정보가 있으면 다른 경유지로 분류될 수 있어요.')}</p>
    <footer><button disabled={busy} onClick={onClose}>{done ? '닫기' : '취소'}</button>
      <button className="send-files" disabled={busy || !pending.length || eventId === ''} onClick={send}>
        <Upload size={17}/>{busy ? '올리는 중…' : failed && failed === pending.length ? '실패한 파일 재시도' : '업로드'}
      </button>
    </footer>
  </dialog>;
}
