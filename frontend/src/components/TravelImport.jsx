import { useRef, useState } from 'react';
import { Clipboard, Download, FileSpreadsheet, Sparkles, Upload, Check, ArrowRight } from 'lucide-react';
import { buildImportPrompt, pastedFile, sample } from '../utils/importPrompt';
import { TRANSPORTS, normalizeTransport } from '../config/transports';
import './TravelImport.css';

function download(blob, name) {
  const href = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'),{href, download:name}).click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1500);
}

export default function TravelImport({ transfer, onSaved, busy, setBusy }) {
  const [agent,setAgent] = useState(false);
  const [source,setSource] = useState('');
  const [pasted,setPasted] = useState('');
  const [copy,setCopy] = useState('');
  const [problem,setProblem] = useState([]);
  const [success,setSuccess] = useState('');
  const [preview,setPreview] = useState(null);
  const [include,setInclude] = useState(false);
  const [drag,setDrag] = useState(false);
  const [limit,setLimit] = useState(12);
  const picker = useRef(null);
  const prompt = useRef(null);
  const feedback = useRef(null);
  const [repair,setRepair] = useState(false);
  const makePrompt = fix => buildImportPrompt(fix
    ? '이전 답변을 다음 검토 결과에 맞춰 고쳐 주세요. 빠진 사실은 질문해 주세요.\n'+problem.join('\n')+'\n이전 답변\n'+pasted
    : source);

  function clear() {
    setRepair(false);
    setCopy('');
    setPreview(null);
    setInclude(false);
    setSuccess('');
    setProblem([]);
    setLimit(12);
  }

  async function review(file, save=false, fromPaste=false) {
    if (!file || busy) return;
    if (!save) {
      clear();
      if (!fromPaste) setPasted('');
    }
    if (file.size>5*1024*1024) return setProblem(['파일을 5MB 이하로 나눠 주세요.']);
    setBusy(true);
    setProblem([]);
    try {
      const result = await transfer.routes(file, save, include);
      if (result.errors?.length) {
        setPreview(null);
        setProblem(result.errors);
      } else if (!save) {
        setPreview({file,...result});
      } else {
        clear();
        setPasted('');
        const summary = `여행 ${result.imported_trips}개 · ${result.imported_events}구간을 추가했어요.`;
        setSuccess(result.imported_trips ? summary : '이미 등록된 여행이라 추가하지 않았어요.');
        try { await onSaved?.(); }
        catch { setProblem(['저장은 완료됐어요. 목록을 다시 열어 확인하세요.']); }
      }
    } catch (error) {
      const detail = error.response?.data?.detail;
      setProblem([typeof detail==='string' ? detail : save ?
        '저장 결과를 확인할 수 없어요. 여행 기록을 먼저 확인하고 다시 시도하세요.' :
        '파일을 확인하지 못했어요. 파일 형식과 서버 연결을 확인하세요.']);
    } finally {
      setBusy(false);
      requestAnimationFrame(() => feedback.current?.scrollIntoView({block:'nearest'}));
    }
  }

  async function getTemplate() {
    try { download(await transfer.template(), 'VoyageAtlas.xlsx'); }
    catch { setProblem(['엑셀 양식을 받지 못했어요. 서버 연결을 확인하세요.']); }
  }

  async function copyPrompt(fix = false) {
    setRepair(fix);
    try {
      await navigator.clipboard.writeText(makePrompt(fix));
      setCopy(fix ? '수정 프롬프트를 복사했어요.' : '프롬프트를 복사했어요. AI에 붙여 넣은 뒤 답변을 아래에 입력하세요.');
    } catch {
      prompt.current.open = true;
      const field = prompt.current.querySelector('textarea');
      requestAnimationFrame(() => { field.focus(); field.select(); });
      setCopy('선택된 프롬프트를 직접 복사하세요.');
    }
  }

  const count = preview && (include ? preview.routes.length : preview.imported_events);
  return <div className="travel-import">
    <div className="import-modes" role="group" aria-label="작성 방식">
      <button disabled={busy} aria-pressed={!agent} onClick={() => {setAgent(false);clear();}}><FileSpreadsheet size={17}/>파일로 추가</button>
      <button disabled={busy} aria-pressed={agent} onClick={() => {setAgent(true);clear();}}><Sparkles size={17}/>AI로 작성</button>
    </div>
    {agent ? <>
      <label>1. 여행 일정이나 메모 입력 (선택)
        <textarea value={source} disabled={busy} onChange={e => {setSource(e.target.value);setRepair(false);setCopy('');}}
          placeholder="예) 2025년 6월 7일 오전 9시 서울 출발, KTX로 오전 11시 40분 부산 도착"/>
      </label>
      <p>예약 번호와 연락처는 제외하세요. 메모는 AI에 자동으로 전송되지 않아요.</p>
      <button className="copy-itinerary" onClick={() => copyPrompt()}><Clipboard size={16}/>AI 프롬프트 복사</button>
      {copy && !repair && <p role="status">{copy}</p>}
      <details ref={prompt}><summary>프롬프트 미리보기</summary>
        <textarea readOnly aria-label="복사할 프롬프트" value={makePrompt(repair)}/>
      </details>
    </> : <>
      <div className="import-samples">
        <button onClick={getTemplate}><Download size={16}/>엑셀 양식</button>
        <button onClick={() => download(new Blob(['\uFEFF여행명,출발 일시,출발지,도착지,교통수단,도착 일시,메모\n부산 주말,2025-06-07 09:00,서울,부산,기차,2025-06-07 11:40,첫날']), '여행예시.csv')}>CSV 예시</button>
        <button onClick={() => download(new Blob([JSON.stringify(sample,null,2)]),'여행예시.json')}>JSON 예시</button>
      </div>
      <div className="sheet-guide">
        <p><strong>Routes</strong> 시트에 한 줄씩 입력하세요.</p>
        <dl>
          <dt>필수 항목</dt><dd>출발 일시, 출발지, 도착지</dd>
          <dt>여행 묶기</dt><dd>같은 여행의 구간에는 같은 여행명을 쓰세요.</dd>
          <dt>좌표 입력</dt><dd>‘자동 좌표’ 시트에 없는 도시는 위도와 경도를 입력하세요.</dd>
        </dl>
        <small>준비물 등 다른 시트는 가져오지 않아요.</small>
      </div>
      <input ref={picker} type="file" hidden accept=".xlsx,.csv,.json" onChange={e => {review(e.target.files[0]);e.target.value='';}}/>
      <button className="route-file" disabled={busy} data-drag={drag} onClick={() => picker.current.click()}
        onDragOver={e => {e.preventDefault();setDrag(true);}} onDragLeave={() => setDrag(false)}
        onDrop={e => {
          e.preventDefault();setDrag(false);
          if (busy) return;
          if (e.dataTransfer.files.length!==1) { clear();setProblem(['파일을 하나씩 선택하세요.']);return; }
          review(e.dataTransfer.files[0]);
        }}>
        <Upload size={22}/>파일 선택 또는 여기에 놓기
        <small>XLSX · CSV (UTF-8) · JSON<br/>최대 5 MB · 2,000구간</small>
      </button>
    </>}
    <label>{agent ? '2. AI가 만든 JSON 붙여넣기' : '표 또는 텍스트 붙여넣기'}
      <textarea disabled={busy} value={pasted} onChange={e => {clear();setPasted(e.target.value);}}
        placeholder={agent ? 'AI 답변에서 trips가 있는 JSON을 복사하세요.' : '엑셀 표는 열 제목까지 복사하세요. CSV와 JSON도 붙여 넣을 수 있어요.'}/>
    </label>
    {pasted.trim() && !preview && <button disabled={busy} onClick={() => review(pastedFile(pasted),false,true)}>붙여넣은 내용 검토<ArrowRight size={16}/></button>}
    {busy && <p role="status">{preview ? '여행을 저장하고 있어요…' : '이동 기록을 확인하고 있어요…'}</p>}
    <div ref={feedback} className="import-feedback">
    {problem.length>0 && <div className="route-errors" role="alert">{problem.map((msg,i) => <p key={i}>{msg}</p>)}</div>}
    {agent && problem.length>0 && pasted.trim() && !preview &&
      <button onClick={() => copyPrompt(true)}><Clipboard size={16}/>오류를 담은 수정 프롬프트 복사</button>}
    {repair && copy && <p role="status">{copy}</p>}
    {success && <p role="status" className="import-ok">{success}</p>}
    {preview && <section className="route-check">
      <h3>{preview.file.name} · 여행 {preview.trips}개 · {preview.routes.length}구간</h3>
      <p>경로와 메모를 확인하세요. 자동 좌표는 도시 중심을 가리켜요. 교통수단을 비워 두면 비행기로 표시해요.</p>
      <ol>{preview.routes.slice(0,limit).map((r,i) => <li key={i}>
        <small>{r.source} · {r.trip}{r.duplicate && (include ? ' · 중복 포함' : ' · 중복 제외')}</small>
        <strong>{r.from} → {r.to} · {TRANSPORTS[normalizeTransport(r)].label}</strong>
        <span>{(r.timing?.departure_at || r.start).replace('T',' ')}{r.timing?.arrival_at && ' → '+r.timing.arrival_at.replace('T',' ')}</span>
        {!!r.auto.length && <small>자동 좌표 · {r.auto.join(', ')}</small>}
        <details><summary>좌표 확인</summary><small>{r.coords.slice(0,2).join(', ')} → {r.coords.slice(2).join(', ')}</small></details>
        {r.note && <span>{r.note}</span>}
      </li>)}
      {limit<preview.routes.length && <li><button onClick={() => setLimit(limit+40)}>다음 구간 더 보기</button></li>}</ol>
      {!!preview.duplicates && <label className="duplicate-choice">
        <input type="checkbox" checked={include} disabled={busy} onChange={e => setInclude(e.target.checked)}/>
        이름·일시·경로가 같은 여행 {preview.duplicates}개도 새로 추가
      </label>}
      <button className="commit-routes" disabled={busy || !count} onClick={() => review(preview.file,true)}>
        <Check size={18}/>{count ? count+'구간 저장' : '중복 제외 후 추가할 구간 없음'}
      </button>
    </section>}
    </div>
  </div>;
}
