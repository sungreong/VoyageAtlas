import { X, FileText, Briefcase, CreditCard, CheckSquare, Plus, CheckCircle, Circle } from 'lucide-react';
import './TripPreparation.css';

const TripPreparation = ({ items, onToggle, onAdd, onDelete }) => {
    const categoryConfig = {
        Documents: { icon: FileText, label: '서류', title: '항공권과 입국 준비', placeholder: '여권, 비자, 보험증', color: '#38e8ff' },
        Packing: { icon: Briefcase, label: '짐 꾸리기', title: '가방에 챙길 물건', placeholder: '충전기, 우산, 상비약', color: '#c598ff' },
        Finance: { icon: CreditCard, label: '결제', title: '예산과 예약 확인', placeholder: '숙소 잔금, 환전', color: '#36f5a4' },
        Tasks: { icon: CheckSquare, label: '할 일', title: '떠나기 전에', placeholder: '온라인 체크인', color: '#ffd166' }
    };

    const categories = Object.keys(categoryConfig);
    
    const totalItems = items.length;
    const completedItems = items.filter(i => i.is_checked).length;
    const readiness = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
    const readinessLabel = totalItems === 0
        ? '아래에 준비할 항목을 추가하세요.'
        : `${completedItems} / ${totalItems}개 완료`;

    return (
        <div className="preparation-tab-content">
            <div className="prep-status-bar">
                <div className="status-info">
                   <div className="status-label">여행 준비율</div>
                   <div className="status-value">{readiness}%</div>
                   <span className="status-note">{readinessLabel}</span>
                </div>
                <div className="status-visualizer">
                    <div className="status-track">
                        <div className="status-fill" style={{width: `${readiness}%`}}></div>
                    </div>
                </div>
            </div>

            <div className="prep-grid-v2">
                {categories.map(cat => {
                    const CatIcon = categoryConfig[cat].icon;
                    const config = categoryConfig[cat];
                    const catItems = items.filter(i => i.category === cat);
                    const catTotal = catItems.length;
                    const catDone = catItems.filter(i => i.is_checked).length;
                    const catProgress = catTotal > 0 ? (catDone / catTotal) * 100 : 0;
                    
                    return (
                        <div key={cat} className="prep-module glass-panel" style={{'--accent-color': config.color}}>
                            <div className="module-bg-icon">
                                <CatIcon size={120} strokeWidth={1} />
                            </div>

                            <div className="module-header">
                                <div className="module-title">
                                    <CatIcon size={18} className="title-icon"/>
                                    <div>
                                        <h3>{config.label}</h3>
                                        <span>{config.title}</span>
                                    </div>
                                </div>
                                <div className="module-stats">
                                    <span>{catDone}/{catTotal}</span>
                                </div>
                            </div>

                            <div className="module-progress-line">
                                <div className="line-fill" style={{width: `${catProgress}%`}}></div>
                            </div>
                            
                            <div className="module-content">
                                {catItems.length > 0 && (
                                    <div className="prep-items-list-v2">
                                        {catItems.map(item => (
                                            <div key={item.id} className={`prep-item-v2 ${item.is_checked ? 'checked' : ''}`}>
                                                <button className="check-trigger" type="button" aria-label={`${item.item_name} 준비 완료`} aria-pressed={item.is_checked} onClick={() => onToggle(item)}>
                                                    {item.is_checked 
                                                        ? <CheckCircle size={18} className="check-icon on"/> 
                                                        : <Circle size={18} className="check-icon off"/>
                                                    }
                                                </button>
                                                <span className="item-name">{item.item_name}</span>
                                                <button className="delete-btn-v2" type="button" aria-label={`${item.item_name} 삭제`} onClick={() => onDelete(item.id)}>
                                                    <X size={14}/>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="module-footer">
                                <form className="add-input-wrapper" onSubmit={async e => {
                                    e.preventDefault();
                                    const item = e.currentTarget.elements.namedItem("item");
                                    const add = e.currentTarget.elements.namedItem("add");
                                    const draft = item.value;
                                    if (!draft.trim() || add.disabled) return;
                                    add.disabled = true;
                                    try {
                                        if (await onAdd(draft.trim(), cat) && item.value === draft) item.value = '';
                                    } finally {
                                        add.disabled = false;
                                    }
                                }}>
                                    <input name="item" aria-label={config.label} placeholder={config.placeholder} />
                                    <button name="add" aria-label={`${config.label} 추가`}><Plus size={19}/></button>
                                </form>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default TripPreparation;
