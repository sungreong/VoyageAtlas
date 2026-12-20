import { memo, useEffect, useRef, useState } from 'react';
import { Star, Camera, ImageOff, MapPin, Play, Plus } from 'lucide-react';
import './Gallery.css';

const PAGE = 24;
const GalleryItem = memo(function GalleryItem({ item, open }) {
  const [failed, setFailed] = useState(false);
  const video = item.media_type === 'video';
  return <button type="button" className="album-photo" onClick={() => open(item)}
    aria-label={`${item.city} ${video ? '영상' : '사진'} 보기`}>
    {failed ? <ImageOff/> : video
      ? <video src={item.url} preload="none" muted playsInline onError={() => setFailed(true)}/>
      : <img src={item.url} loading="lazy" decoding="async" alt="" onError={() => setFailed(true)}/>}
    {video && <Play className="album-play" size={28}/>}
    <span>{item.favorite && <Star size={15} fill="#ffd083"/>}<MapPin size={13}/>{item.city}{video && ' · 영상'}</span>
  </button>;
});

export default function TripGallery({ media, activeFilter, onImageClick, onAdd }) {
  const [limit, setLimit] = useState(PAGE);
  const more = useRef(null);

  useEffect(() => {
    const button = more.current;
    if (!button || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setLimit(limit + PAGE);
    }, { root: button.closest('.dashboard-content'), rootMargin: '300px 0px' });
    observer.observe(button);
    return () => observer.disconnect();
  }, [limit, media.length]);

  return <section className="trip-album">
    <header>
      <div><h2>사진과 영상</h2><p>{activeFilter === 'ALL' ? '전체 장소' : activeFilter} · {media.length}개</p></div>
      {onAdd && <button className="gallery-add" onClick={onAdd}><Plus size={16}/>사진 추가</button>}
    </header>
    {media.length ? <div className="album-grid">
      {media.slice(0, limit).map(item => <GalleryItem key={item.id} item={item} open={onImageClick}/>)}
      {limit < media.length && <button type="button" className="gallery-add album-more" ref={more}
        onClick={() => setLimit(limit + PAGE)}>사진과 영상 더 보기</button>}
    </div> : <div className="album-empty"><Camera size={36}/>
      <strong>{onAdd ? '아직 사진이 없어요' : '먼저 여행 구간을 등록해 주세요.'}</strong>
      {onAdd && <p>사진 추가에서 여러 장을 한 번에 선택할 수 있어요.</p>}
    </div>}
  </section>;
}
