import { ArrowRight, FileUp, Globe2 } from 'lucide-react';
import './AtlasHome.css';

export default function AtlasHome({ empty, count, distance, onAdd, onImport, status, hasError }) {
  return (
    <div className="atlas-home">
      <header className="atlas-brand">
        <svg viewBox="0 0 48 48" width="42" height="42" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="17" stroke="currentColor" strokeWidth="1.8"/>
          <ellipse cx="24" cy="24" rx="8" ry="17" transform="rotate(32 24 24)" stroke="currentColor" strokeWidth="1.4"/>
          <path d="M10 15 Q20 30 41 30 M8 24 Q22 39 35 38 M14 10 Q30 24 40 21" stroke="currentColor" strokeWidth="1.2"/>
          <circle cx="38" cy="12" r="5" fill="#ffcb80" stroke="#091920" strokeWidth="2"/>
        </svg>
        <span>Voyage<strong>Atlas</strong></span>
      </header>
      {!empty && <div className="atlas-mileage">여행 {count}개 <i/> {distance.toLocaleString('ko-KR')} km</div>}
      {empty && !hasError && (status === 'loading'
        ? <p className="atlas-loading" role="status">여행 기록을 불러오는 중…</p>
        : <section className="atlas-intro">
            <div className="atlas-kicker"><Globe2 size={16}/> 나의 여행 지도</div>
            <h1>다녀온 곳을 <br/>지구본 위에.</h1>
            <p>지구본에서 도착지를 누르거나<br/>두 도시를 입력해 첫 여행을 남겨 보세요.</p>
            <button className="atlas-start" onClick={onAdd}>첫 여행 기록하기 <ArrowRight size={19}/></button>
            <button className="atlas-import" onClick={onImport}><FileUp size={16}/> CSV · JSON 가져오기</button>
          </section>)}
    </div>
  );
}
