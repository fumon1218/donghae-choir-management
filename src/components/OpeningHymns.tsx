import { useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { canEditHymns } from '../lib/people';
import { freeDay, inMonth, nextOne, parseDate, thisMonth, ymd, type YM } from '../lib/dates';
import { saveMonth } from '../lib/saveMonth';
import { useSettings } from '../lib/live';
import { Empty, HymnRow, Loading, MonthBar, Page, say, Seg } from './ui';
import HymnPicker from './HymnPicker';
import { OrchButtons, OrchMiniBar, useOrchIndex } from './Orchestra';
import type { OrchSong } from '../lib/orchestra';

export interface Opening { id: string; month: number; date: string; type: 'Sunday' | 'Wednesday'; leader: string; title: string; book?: string; num?: number; title2?: string; book2?: string; num2?: number }
type Kind = Opening['type'];
const KIND: [Kind, string][] = [['Sunday', '주일'], ['Wednesday', '수요일']];

/** 주일·수요일 시작찬송 목록 (보기) */
export function OpeningLists({ list, only, orch }: { list: Opening[]; only?: Kind; orch?: Map<string, OrchSong> | null }) {
  const today = ymd(new Date());
  return <div className="grid lg:grid-cols-2 gap-4 lg:gap-5">{KIND.map(([k, name]) => {
    const rows = list.filter(o => o.type === k), now = nextOne(rows);
    return <section key={k} className={`card overflow-hidden ${only && only !== k ? 'hidden lg:block' : ''}`}><h2 className="h2 px-4 lg:px-6 py-4">{name} 시작찬송</h2>
      {rows.length ? <div className="rows border-t border-line">{rows.map(o => <HymnRow key={o.id} date={o.date} title={[o.num && `${o.num}장`, o.title].filter(Boolean).join(' ')} now={now?.item === o && now.days <= 6} past={!!o.date && o.date < today} extra={o.title2 && <b className="block text-[18px] font-semibold">{[o.num2 && `${o.num2}장`, o.title2].filter(Boolean).join(' ')}</b>} below={<><OrchButtons idx={orch ?? null} book={o.book} n={o.num} title={o.title} caption={!!o.title2} />{o.title2 && <OrchButtons idx={orch ?? null} book={o.book2} n={o.num2} title={o.title2} caption />}</>} sub={o.leader && `인도 ${o.leader}`} />)}</div> : <Empty text={`등록된 ${name} 시작찬송이 없습니다.`} />}</section>; })}</div>;
}
export default function OpeningHymns({ userRole }: { userRole: string | null }) {
  const { data, loading } = useSettings<{ list?: Opening[] }>('opening_hymns'), orch = useOrchIndex();
  const [ym, setYm] = useState<YM>(() => thisMonth()), [kind, setKind] = useState<Kind>('Sunday'), [edit, setEdit] = useState<Opening[] | null>(null), [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<{ id: string; slot: 1 | 2 } | null>(null);
  const list = inMonth(data?.list ?? [], ym);
  const put = (id: string, v: Partial<Opening>) => setEdit(l => l!.map(o => (o.id === id ? { ...o, ...v } : o)));
  const add = () => setEdit(l => [...l!, { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), month: ym.m, date: freeDay(ym, kind === 'Sunday' ? 0 : 3, l!.filter(o => o.type === kind).map(o => o.date)), type: kind, leader: '', title: '' }]);
  const save = async () => {
    if (edit!.some(o => !parseDate(o.date))) { alert('날짜가 비어 있는 곡이 있어요.'); return; }
    setBusy(true);
    try { await saveMonth('opening_hymns', ym, edit!); setEdit(null); } catch (e) { say(e, '시작찬송 저장'); } finally { setBusy(false); }
  };
  const cur = pick && edit?.find(o => o.id === pick.id);
  return <Page editing={!!edit} bar={<MonthBar ym={ym} set={setYm} disabled={!!edit} />} title="시작찬송" action={canEditHymns(userRole) && !loading && (edit
    ? <><button className="btn btn-2" onClick={() => setEdit(null)}>취소</button><button className="btn btn-1" disabled={busy} onClick={save}>저장하기</button></>
    : <button className="btn btn-2" onClick={() => setEdit(list.map(o => ({ ...o })))}><Pencil /><span><span className="max-lg:hidden">시작찬송 수정</span><span className="lg:hidden">수정</span></span></button>)}>
    <div className={edit ? '' : 'lg:hidden'}><Seg<Kind> label="요일" items={KIND} value={kind} set={setKind} /></div>
    {loading ? <div className="card"><Loading /></div> : edit ? <div className="space-y-4">
      {edit.filter(o => o.type === kind).map(o => <div key={o.id} className="card pad space-y-4">
        <div className="grid grid-cols-2 gap-3"><label><span className="label">날짜</span><input type="date" className="field px-3" value={o.date} onChange={e => put(o.id, { date: e.target.value })} /></label><label><span className="label">인도자</span><input className="field" value={o.leader} onChange={e => put(o.id, { leader: e.target.value })} /></label></div>
        {([1, 2] as const).map(s => (s === 1 || o.title2 !== undefined) && <div key={s}><span className="label">{o.title2 !== undefined ? `${s}번째 곡` : '곡 제목'}{(s === 1 ? o.num : o.num2) ? <span className="text-gold-ink"> {s === 1 ? o.num : o.num2}장</span> : ''}</span>
          <div className="flex gap-2"><input aria-label={`${s}번째 곡 제목`} className="field flex-1" value={(s === 1 ? o.title : o.title2) ?? ''} onChange={e => put(o.id, s === 1 ? { title: e.target.value } : { title2: e.target.value })} /><button className="btn btn-2" onClick={() => setPick({ id: o.id, slot: s })}><Search />찾기</button></div></div>)}
        <div className="flex flex-wrap justify-between gap-2">{o.title2 === undefined ? <button className="btn btn-t" onClick={() => put(o.id, { title2: '' })}><Plus />1곡 더</button> : <button className="btn btn-t" onClick={() => put(o.id, { title2: undefined, book2: undefined, num2: undefined })}>2번째 곡 빼기</button>}<button className="btn btn-bad" onClick={() => setEdit(l => l!.filter(x => x.id !== o.id))}><Trash2 />이 날 빼기</button></div></div>)}
      <button className="btn btn-2 w-full min-h-[56px] border-dashed" onClick={add}><Plus />{kind === 'Sunday' ? '주일' : '수요일'} 추가</button>
    </div> : <OpeningLists list={list} only={kind} orch={orch} />}
    <OrchMiniBar />
    {pick && <HymnPicker initialBook={(pick.slot === 2 ? cur?.book2 : cur?.book)} onClose={() => setPick(null)} onPick={(book, h) => { put(pick.id, pick.slot === 2 ? { book2: book, num2: h.n, title2: h.title } : { book, num: h.n, title: h.title }); setPick(null); }} />}
  </Page>;
}
