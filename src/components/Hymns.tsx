import { useState } from 'react';
import { ImageUp, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Hymn } from '../data';
import { canEditHymns } from '../lib/people';
import { freeDay, inMonth, nextOne, parseDate, thisMonth, ymd, type YM } from '../lib/dates';
import { saveMonth } from '../lib/saveMonth';
import { uploadPhoto } from '../lib/photo';
import { useSettings } from '../lib/live';
import { Empty, HymnRow, Loading, Modal, MonthBar, Page, say } from './ui';
import HymnPicker, { BOOK_LABEL } from './HymnPicker';
import { hymnNo } from './Dashboard';
import { OpeningLists, type Opening } from './OpeningHymns';
import { OrchButtons, OrchMiniBar, useOrchIndex } from './Orchestra';
import OrchUpload from './OrchUpload';
import { isConductor } from '../lib/people';
import { player } from '../lib/orchestra';
import { FolderUp } from 'lucide-react';

export default function Hymns({ userRole, practice }: { userRole: string | null; practice: (book: string, n: number) => void }) {
  const { data, loading } = useSettings<{ list?: Hymn[] }>('hymns_data'), opening = useSettings<{ list?: Opening[] }>('opening_hymns');
  const [ym, setYm] = useState<YM>(() => thisMonth()), [edit, setEdit] = useState<Hymn[] | null>(null), [busy, setBusy] = useState(false);
  const orch = useOrchIndex(), [orchUp, setOrchUp] = useState(false);
  const [up, setUp] = useState<number | null>(null), [pick, setPick] = useState<number | null>(null), [score, setScore] = useState<Hymn | null>(null);
  const all = data?.list ?? [], list = inMonth(all, ym), next = nextOne(all), today = ymd(new Date()), can = canEditHymns(userRole);
  const put = (i: number, v: Partial<Hymn>) => setEdit(l => l && l.map((h, n) => (n === i ? { ...h, ...v } : h)));
  const start = (add?: boolean) => { const l = list.map(h => ({ ...h })); setEdit(add ? [...l, blank(l)] : l); };
  const blank = (l: Hymn[]): Hymn => ({ month: ym.m, date: freeDay(ym, 0, l.map(h => h.date)), title: '', composer: '' });
  const photo = async (i: number, f?: File) => { if (!f) return; setUp(i); try { put(i, { scoreUrl: await uploadPhoto(f, 2000) }); } catch (e) { say(e, '악보 사진 올리기'); } finally { setUp(null); } };
  const save = async () => {
    if (edit!.some(h => !parseDate(h.date))) { alert('날짜가 비어 있는 곡이 있어요.'); return; }
    setBusy(true);
    try { await saveMonth('hymns_data', ym, edit!.map(h => (h.book && h.num ? h : { ...h, book: undefined, num: undefined }))); setEdit(null); } catch (e) { say(e, '찬송가 저장'); } finally { setBusy(false); }
  };
  return <Page editing={!!edit} bar={<MonthBar ym={ym} set={setYm} disabled={!!edit} />} title="월별 찬송가" action={can && !loading && (edit
    ? <><button className="btn btn-2" onClick={() => setEdit(null)}>취소</button><button className="btn btn-1" disabled={busy || up !== null} onClick={save}>저장하기</button></>
    : <>{isConductor(userRole) && <button className="btn btn-2" onClick={() => setOrchUp(true)}><FolderUp /><span><span className="max-lg:hidden">관현악 올리기</span><span className="lg:hidden">관현악</span></span></button>}<button className="btn btn-2" onClick={() => start()}><Pencil /><span><span className="max-lg:hidden">찬송가 수정</span><span className="lg:hidden">수정</span></span></button></>)}>
    {loading ? <div className="card"><Loading /></div> : edit ? <div className="space-y-4">
      {edit.map((h, i) => <div key={i} className="card pad space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4"><label><span className="label">날짜</span><input type="date" className="field px-3" value={h.date} onChange={e => put(i, { date: e.target.value })} /></label>
          <div><span className="label">곡 제목{hymnNo(h) && <span className="text-gold-ink"> {hymnNo(h)}</span>}</span><div className="flex gap-2"><input aria-label="곡 제목" className="field flex-1" value={h.title} onChange={e => put(i, { title: e.target.value })} /><button className="btn btn-2" onClick={() => setPick(i)}><Search />찾기</button></div></div></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><label><span className="label">작곡가</span><input className="field" value={h.composer ?? ''} onChange={e => put(i, { composer: e.target.value })} /></label>
          <div><span className="label">연습 자료 연결</span><div className="flex gap-2"><select aria-label="찬송가 책" className="field flex-1 px-3" value={h.book ?? ''} onChange={e => put(i, { book: e.target.value || undefined })}><option value="">없음</option>{Object.entries(BOOK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><input aria-label="장" type="number" inputMode="numeric" min={1} disabled={!h.book} className="field w-24 px-3 shrink-0 disabled:bg-cream" placeholder="장" value={h.num || ''} onChange={e => put(i, { num: Number(e.target.value) || undefined })} /></div></div></div>
        <div className="flex flex-wrap justify-between gap-2"><label className={`btn btn-2 cursor-pointer ${up === i ? 'opacity-50' : ''}`}>{up === i ? <Loader2 className="animate-spin" /> : <ImageUp />}{up === i ? '올리는 중' : h.scoreUrl ? '악보 사진 바꾸기' : '악보 사진 올리기'}<input type="file" accept="image/*" className="sr-only" disabled={up !== null} onChange={e => { void photo(i, e.target.files?.[0]); e.target.value = ''; }} /></label>
          <button className="btn btn-bad" disabled={up !== null} onClick={() => setEdit(l => l!.filter((_, n) => n !== i))}><Trash2 />이 곡 빼기</button></div></div>)}
      <button className="btn btn-2 w-full min-h-[56px] border-dashed" onClick={() => setEdit(l => [...l!, blank(l!)])}><Plus />곡 추가</button>
    </div> : <>
      <section className="card overflow-hidden">{list.length ? <div className="rows">{list.map((h, i) => <HymnRow key={i} date={h.date} title={h.title} now={h === next?.item && next.days <= 6} past={!!h.date && h.date < today}
        sub={[hymnNo(h), h.composer && h.composer !== '미상' && h.composer].filter(Boolean).join(' · ')} play={h.book && h.num ? () => { player.stop(); practice(h.book!, h.num!); } : undefined}
        extra={h.scoreUrl && <button className="btn btn-t -ml-2 min-h-[44px]" onClick={() => setScore(h)}>악보 사진 보기</button>} below={<OrchButtons idx={orch} book={h.book} n={h.num} title={h.title} byTitle />} />)}</div>
        : <Empty text="이번 달에 등록된 찬송가가 없습니다." action={can && <button className="btn btn-1" onClick={() => start(true)}><Plus />첫 곡 넣기</button>} />}</section>
      <OpeningLists list={inMonth(opening.data?.list ?? [], ym)} orch={orch} /></>}
    <OrchMiniBar />
    {orchUp && <OrchUpload onClose={() => setOrchUp(false)} />}
    {score && <Modal wide title={score.title || '악보'} close={() => setScore(null)}><a href={score.scoreUrl} target="_blank" rel="noopener noreferrer"><img src={score.scoreUrl} alt={`${score.title} 악보`} className="w-full rounded-lg" /></a><p className="small mt-2">사진을 누르면 크게 볼 수 있어요.</p></Modal>}
    {pick !== null && edit?.[pick] && <HymnPicker initialBook={edit[pick].book} onClose={() => setPick(null)} onPick={(book, h) => { put(pick, { book, num: h.n, title: h.title }); setPick(null); }} />}
  </Page>;
}
