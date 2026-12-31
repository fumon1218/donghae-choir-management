// 대장·지휘자용: 관현악 월 폴더(예: 찬송가편곡/2027-01)를 통째로 골라 올린다.
import { useRef, useState } from 'react';
import { FileArchive, FolderUp } from 'lucide-react';
import { orchPlanLabel, planOrchUpload, runOrchUpload, type OrchPlanSong } from '../lib/orchestra';
import { unzip } from '../lib/unzip';
import { Modal } from './ui';

export default function OrchUpload({ onClose }: { onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null), zipInput = useRef<HTMLInputElement>(null), cancel = useRef({ cancelled: false });
  const [plan, setPlan] = useState<OrchPlanSong[] | null>(null), [busy, setBusy] = useState(false), [prog, setProg] = useState<[number, number]>([0, 0]), [msg, setMsg] = useState('');
  const pickZip = async (f?: File) => {
    if (!f) return; setPlan(null); setMsg('압축 파일을 읽는 중…');
    try { pick(await unzip(f)); } catch (e) { setMsg(e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '압축 파일을 읽지 못했어요.'); }
  };
  const pick = (list: FileList | File[] | null) => {
    if (!list?.length) return;
    const p = planOrchUpload(Array.from(list)); setPlan(p);
    setMsg(p.length ? `곡 ${p.length}개 (음원 ${p.filter(s => s.files.some(f => f.key === 'audio')).length}개, 악보 ${p.reduce((n, s) => n + s.files.filter(f => f.key !== 'audio').length, 0)}개)를 올릴 수 있어요.` : '올릴 파일을 찾지 못했어요. 「214장_관현악.m4a」와 「214장_관현악/00_총보.pdf」 같은 이름이어야 해요.');
  };
  const go = async () => {
    if (!plan?.length) return; cancel.current = { cancelled: false }; setBusy(true); setProg([0, plan.length]); setMsg('올리는 중… 화면을 닫지 마세요.');
    try { const r = await runOrchUpload(plan, (d, t) => setProg([d, t]), cancel.current); setMsg(`완료: ${r.done - r.failed.length}곡을 올렸어요.${r.failed.length ? ` 실패: ${r.failed.join(', ')}` : ''}`); }
    catch (e) { setMsg(`올리기에 실패했어요: ${e instanceof Error ? e.message : String(e)} (Firestore 규칙에 orch_meta·orch_files가 있는지 확인해 주세요)`); }
    finally { setBusy(false); }
  };
  return <Modal title="관현악 자료 올리기" close={() => { if (busy) cancel.current.cancelled = true; else onClose(); }}
    foot={<><button className="btn btn-2" onClick={() => (busy ? (cancel.current.cancelled = true) : onClose())}>{busy ? '중단' : '닫기'}</button><button className="btn btn-1" disabled={busy || !plan?.length} onClick={go}>올리기</button></>}>
    <div className="space-y-3">
      <p>맥의 <b>찬송가편곡</b> 폴더 안에서 달 폴더(예: <b>2027-01</b>)를 통째로 고르세요. 휴대폰에서는 받은 압축 파일(.zip) 하나를 고르면 됩니다. 음원(1_완성음원)과 악보(2_악보)를 곡별로 묶어 올립니다. 장 번호가 없는 찬양곡은 제목이 같은 주일 찬송가에 붙습니다. 같은 곡을 다시 올리면 새 파일로 바뀝니다.</p>
      <input ref={input} type="file" multiple className="sr-only" {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} onChange={e => { pick(e.target.files); e.target.value = ''; }} />
      <button className="btn btn-2 w-full min-h-[56px] border-dashed" disabled={busy} onClick={() => input.current?.click()}><FolderUp />폴더 고르기 (컴퓨터)</button>
      <input ref={zipInput} type="file" accept=".zip,application/zip" className="sr-only" onChange={e => { void pickZip(e.target.files?.[0]); e.target.value = ''; }} />
      <button className="btn btn-2 w-full min-h-[56px] border-dashed" disabled={busy} onClick={() => zipInput.current?.click()}><FileArchive />압축 파일 고르기 (휴대폰)</button>
      {msg && <p className="small" role="status">{msg}</p>}
      {busy && <div className="h-2 rounded bg-line overflow-hidden"><div className="h-full bg-navy" style={{ width: `${prog[1] ? (prog[0] / prog[1]) * 100 : 0}%` }} /></div>}
      {plan && plan.length > 0 && !busy && <p className="small">{plan.map(orchPlanLabel).join(' · ')}</p>}
    </div>
  </Modal>;
}
