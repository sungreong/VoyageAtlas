import { useRef, useState } from 'react';
import { Star, X, ChevronLeft, ChevronRight, Download, Trash2, Plus, ZoomIn, ZoomOut, Play, ImageOff } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import MediaUpload from './MediaUpload';
import './MediaCarousel.css';

export default function MediaCarousel({ media, mediaList, initialIndex = 0, onClose, eventId, stops, onRefresh }) {
  const dialog = useModalDialog();
  const [items, setItems] = useState(mediaList);
  const [index, setIndex] = useState(Math.max(0, initialIndex));
  const [zoom, setZoom] = useState(1);
  const offset = useRef({x:0,y:0});
  const image = useRef(null);
  const [confirm, setConfirm] = useState(false);
  const [upload, setUpload] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [broken, setBroken] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pointer = useRef(null);
  const item = items[index];
  if (!item) return null;
  const video = item.media_type === 'video';
  const location = [item.city,item.country].filter(Boolean).join(', ') || '여행 기록';
  const date = item.captured_at || item.date;
  const target = item.eventId ?? item.event_id ?? eventId;
  const start = Math.max(0,Math.min(index-3,items.length-7));

  function scale(value) {
    setZoom(Math.max(1,Math.min(value,4)));
    pointer.current = null;
    offset.current = {x:0,y:0};
    if (image.current) image.current.style.translate = '';
  }
  function move(i) {
    if (busy || upload || confirm) return;
    setIndex((i + items.length) % items.length);
    scale(1);
    setBroken(false);
    setError('');
  }
  async function toggleFavorite() {
    setBusy(true);
    setError('');
    try {
      await media.favorite(item.id, !item.favorite);
      setItems(current => current.map(m => m.id === item.id ? {...m, favorite: !item.favorite} : m));
      Promise.resolve(onRefresh?.()).catch(() => setError('저장했지만 목록 갱신에 실패했어요.'));
    } catch { setError('베스트 저장을 확인하지 못했어요. 다시 시도해 주세요.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try {
      await media.remove(item.id);
      const next = items.filter(m => m.id !== item.id);
      setItems(next);
      setIndex(Math.min(index,next.length-1));
      setBroken(false);
      scale(1);
      setConfirm(false);
      if (!next.length) onClose();
      await onRefresh?.();
    } catch { setError('삭제하지 못했어요. 연결을 확인하고 다시 시도하세요.'); }
    finally { setBusy(false); }
  }
  function keydown(e) {
    if (upload || confirm || e.target.tagName === 'VIDEO') return;
    if (e.key === 'ArrowLeft') move(index-1);
    else if (e.key === 'ArrowRight') move(index+1);
    else if (!video && ['+', '=','-','0'].includes(e.key)) scale(e.key === '0' ? 1 : zoom + (e.key === '-' ? -1 : 1));
    else return;
    e.preventDefault();
  }
  function close() {
    if (busy || upload) return;
    if (confirm) { setConfirm(false); setError(''); }
    else onClose();
  }
  return <dialog className="atlas-viewer" ref={dialog} aria-label="여행 사진과 영상" onKeyDown={keydown}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }}>
    <header>
      <div><strong>{location}</strong>{date && <small>{new Date(date).toLocaleDateString('ko-KR')}</small>}</div>
      <span aria-live="polite">{index+1} / {items.length}</span>
      {media?.favorite && item.id != null && <button className="viewer-best" disabled={busy || confirm}
        aria-label="베스트 순간" aria-pressed={!!item.favorite} onClick={toggleFavorite}>
        <Star size={20} fill={item.favorite ? 'currentColor' : 'none'}/>
      </button>}
      <button aria-label="뷰어 닫기" onClick={close}><X/></button>
    </header>
    <div className="viewer-stage">
      {broken ? <div className="viewer-error"><ImageOff/><span>파일을 불러올 수 없어요.</span>
        <button onClick={() => { setBroken(false); setAttempt(n=>n+1); }}>다시 시도</button></div>
        : video ? <video key={item.url+attempt} src={item.url} playsInline controls preload="metadata" onError={() => setBroken(true)}/>
        : <img ref={image} fetchPriority="high" key={item.url+attempt} alt={location+' 사진'} src={item.url} draggable={false}
          onError={() => setBroken(true)}
          style={{transform:`scale(${zoom})`, cursor:zoom>1?'grab':'zoom-in'}}
          onDoubleClick={() => scale(zoom === 1 ? 2 : 1)}
          onPointerDown={e => {
            const img = e.currentTarget;
            if (!e.isPrimary || !img.naturalWidth) return;
            const ratio = Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
            const maxX = Math.max(0,(img.naturalWidth*ratio*zoom-img.clientWidth)/2);
            const maxY = Math.max(0,(img.naturalHeight*ratio*zoom-img.clientHeight)/2);
            e.currentTarget.setPointerCapture(e.pointerId);
            pointer.current = {x:e.clientX,y:e.clientY,offset:offset.current,maxX,maxY};
          }}
          onPointerMove={e => {
            const p = pointer.current;
            if (!p || zoom === 1 || !e.isPrimary) return;
            const clamp = (v,n) => Math.max(-n,Math.min(n,v));
            const x = clamp(p.offset.x+e.clientX-p.x,p.maxX);
            const y = clamp(p.offset.y+e.clientY-p.y,p.maxY);
            offset.current = {x,y};
            e.currentTarget.style.translate = `${x}px ${y}px`;
          }}
          onPointerCancel={() => { pointer.current = null; }}
          onPointerUp={e => {
            const p = pointer.current;
            pointer.current = null;
            if (!p || zoom !== 1 || items.length < 2) return;
            const dx = e.clientX - p.x;
            if (Math.abs(dx) > Math.max(45, Math.abs(e.clientY-p.y))) move(index + (dx < 0 ? 1 : -1));
          }}/>}
      {!confirm && items.length>1 && <>
        <button className="viewer-prev" aria-label="이전 파일" onClick={() => move(index-1)}><ChevronLeft/></button>
        <button className="viewer-next" aria-label="다음 파일" onClick={() => move(index+1)}><ChevronRight/></button>
      </>}
    </div>
    {!confirm && items.length > 1 && <div className="viewer-strip">
      {items.slice(start,start+7).map((m,i) => <button key={m.id} aria-label={`${start+i+1}번째 파일`}
        aria-pressed={index===start+i} onClick={() => move(start+i)}>
        {m.media_type==='video' ? <Play size={18}/> : <img decoding="async" fetchPriority="low" src={m.url} alt=""/>}
      </button>)}
    </div>}
    {error && <div role="alert">{error}</div>}
    <footer>
      {confirm ? <>
        <span>이 파일을 삭제할까요?</span>
        <button disabled={busy} onClick={close}>취소</button>
        <button disabled={busy} className="viewer-remove" onClick={remove}>{busy ? '삭제 중' : '삭제'}</button>
      </> : <>
        {!video && !broken && <>
          <button aria-label="축소" disabled={zoom<=1} onClick={() => scale(zoom-1)}><ZoomOut size={20}/></button>
          <button aria-label="화면에 맞춤" onClick={() => scale(1)}>{zoom}×</button>
          <button aria-label="확대" disabled={zoom>=4} onClick={() => scale(zoom+1)}><ZoomIn size={20}/></button>
        </>}
        <a href={item.url} download target="_blank" rel="noreferrer" aria-label="원본 열기 또는 다운로드"><Download size={19}/></a>
        {target != null && <button aria-label="사진과 영상 추가" onClick={() => setUpload(true)}><Plus size={21}/></button>}
        {item.id != null && <button aria-label="파일 삭제" className="viewer-remove" onClick={() => setConfirm(true)}><Trash2 size={18}/></button>}
      </>}
    </footer>
    {upload && <MediaUpload media={media} initialId={target} stops={stops || [{id:target,to_name:location}]}
      onClose={() => setUpload(false)} onUploaded={async (saved,id) => {
        const leg = stops?.find(stop => String(stop.id)===String(id));
        setItems(current => [...current,...saved.map(m => ({...m,eventId:m.event_id ?? id,city:m.city || leg?.to_name || location}))]);
        await onRefresh?.();
      }}/>}
  </dialog>;
}
