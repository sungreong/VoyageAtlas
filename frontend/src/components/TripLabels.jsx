import './TripLabels.css';

export default function TripLabels({ draft, onChange }) {
  return <div className="trip-labels">
    <label>여행 태그<input placeholder="가족, 맛집, 휴양" value={draft.tags}
      onChange={e => onChange({...draft, tags:e.target.value})}/></label>
    <label>동행인<input placeholder="이름을 쉼표로 구분" value={draft.companions}
      onChange={e => onChange({...draft, companions:e.target.value})}/></label>
  </div>;
}
