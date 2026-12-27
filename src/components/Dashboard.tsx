import { lazy, Suspense, useEffect, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Megaphone, Pencil, Play, Users } from 'lucide-react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Hymn, Schedule } from '../data';
import { inMonth, longDate, nextOne, parseDate, thisMonth, ymd } from '../lib/dates';
import { canEditNotice, isConductor, PARTS } from '../lib/people';
import { usePeople, useSettings } from '../lib/live';
import { Empty, HymnRow, IMG, Loading, Modal, say } from './ui';
import NextPractice from './NextPractice';
import { BOOK_LABEL } from './HymnPicker';
import type { Opening } from './OpeningHymns';
const ScoreSheet = lazy(() => import('./ScoreSheet'));   // 악보 그리는 코드는 홈이 뜬 다음에 받는다
/** 책 표지 천 색 */
const CLOTH = ['#5B2632', '#24443A', '#5A4326', '#433A5C', '#2B4A63'];

interface Props { userRole: string | null; userData?: { uid?: string; name?: string; part?: string } | null; go: (tab: string) => void; practice: (book: string, n: number) => void }
type Check = { id: string; uid: string; name?: string };
export const hymnNo = (h: { book?: string; num?: number }) => (h.num ? `${h.book ? (BOOK_LABEL[h.book] ?? h.book) + ' ' : ''}${h.num}장` : '');

export default function Dashboard({ userRole, userData, go, practice }: Props) {
  const now = new Date(), uid = userData?.uid, lead = isConductor(userRole);
  const songs = useSettings<{ list?: Hymn[] }>('hymns_data'), opening = useSettings<{ list?: Opening[] }>('opening_hymns');
  const plan = useSettings<{ list?: Schedule[] }>('schedules'), notice = useSettings<{ content?: string }>('advertisement');
  const { people, loading } = usePeople();
  const [checks, setChecks] = useState<Check[]>([]), [names, setNames] = useState(false), [edit, setEdit] = useState<string | null>(null), [busy, setBusy] = useState(false);

  const all = songs.data?.list ?? [], next = nextOne(all, now), week = next ? ymd(next.date) : '';
  const month = inMonth(all, thisMonth(now)), today = ymd(now);
  // 시작찬송은 주일과 수요일에서 각각 다가오는 것 하나씩
  const lead2 = (['Sunday', 'Wednesday'] as const).map(type => ({ type, name: type === 'Sunday' ? '주일' : '수요일', next: nextOne((opening.data?.list ?? []).filter(o => o.type === type), now) }));
  const lines = (notice.data?.content ?? '').split('\n').map(l => l.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);

  // 연습 체크: 대장·지휘자는 모두, 그 밖에는 내 것만 읽는다
  useEffect(() => {
    setChecks([]);
    if (!week || !uid) return;
    const base = collection(db, 'practice_checks'), w = where('weekKey', '==', week);
    return onSnapshot(lead ? query(base, w) : query(base, w, where('uid', '==', uid)), s => setChecks(s.docs.map(d => ({ id: d.id, ...(d.data() as Omit<Check, 'id'>) }))), e => console.error('practice_checks', e));
  }, [week, uid, lead]);
  const mine = checks.some(c => c.uid === uid);
  const toggle = async () => {
    if (!week || !uid || busy) return;
    setBusy(true);
    const ref = doc(db, 'practice_checks', `${week}_${uid}`);
    try { if (mine) await deleteDoc(ref); else await setDoc(ref, { uid, name: userData?.name || '', part: userData?.part || '', weekKey: week, title: next?.item.title || '', at: Date.now() }); }
    catch (e) { say(e, '연습 체크'); } finally { setBusy(false); }
  };
  const saveNotice = async () => {
    setBusy(true);
    try { await setDoc(doc(db, 'settings', 'advertisement'), { content: edit, updatedAt: Date.now() }, { merge: true }); setEdit(null); } catch (e) { say(e, '공지 저장'); } finally { setBusy(false); }
  };
  const play = (h: Hymn) => (h.book && h.num ? () => practice(h.book!, h.num!) : undefined);
  // 이번 주일이 이미 지났거나 두 주 뒤 곡이면 「이번 주일」이라고 하지 않는다
  const label = next && (next.days <= 6 ? '주일찬송' : '다음 주일찬송');
  // 좁은 화면에서는 이번 주 책이 보이는 곳까지 서가를 밀어 둔다
  const opens = inMonth(opening.data?.list ?? [], thisMonth(now));
// 주일을 기준으로 한 주씩 묶는다. 이번 달과, 달이 바뀌어도 다음 2주까지
  const sundayOf = (v?: string) => { const d = parseDate(v); return d ? ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay())) : ''; };
  const soon = ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14)), near = (v?: string) => !!v && v >= today && v <= soon;
  const wh = all.filter(h => month.includes(h) || near(h.date)), wo = (opening.data?.list ?? []).filter(o => opens.includes(o) || near(o.date));
  const weeks = [...new Set([...wh, ...wo].map(x => sundayOf(x.date)).filter(Boolean))].sort().map(key => ({ key, hymn: wh.find(h => sundayOf(h.date) === key), sun: wo.filter(o => o.type === 'Sunday' && sundayOf(o.date) === key), wed: wo.filter(o => o.type === 'Wednesday' && sundayOf(o.date) === key) }));
  const thisWeek = week && next!.days <= 6 ? sundayOf(week) : sundayOf(today);
  const shelf = (el: HTMLDivElement | null) => { const b = el?.querySelector<HTMLElement>('[data-now]'); if (el && b && !el.dataset.set) { el.dataset.set = '1'; el.scrollLeft = b.offsetLeft - el.offsetLeft - (el.clientWidth - b.offsetWidth) / 2; } };
  const [sheet, setSheet] = useState<'ok' | 'none' | 'error'>('ok');
  useEffect(() => setSheet('ok'), [next?.item.book, next?.item.num]);
  const linked = next?.item.book && next.item.num ? { book: next.item.book, n: next.item.num } : null;
  const done = checks.filter(c => people.some(p => p.id === c.uid)).length;

  // 휴대폰에서는 시작찬송이 첫 화면에 다 보이도록 악보 그림을 그 아래에 둔다
  const [phone, setPhone] = useState(() => matchMedia('(max-width: 639px)').matches);
  useEffect(() => { const m = matchMedia('(max-width: 639px)'), f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const actions = next && <div className="flex gap-2.5 sm:mt-5 max-sm:*:flex-1 max-sm:*:px-3">
              <button className="btn btn-1 min-h-[56px]" onClick={(sheet !== 'none' && play(next.item)) || (() => go('mp3-player'))}><Play fill="currentColor" strokeWidth={0} />{linked && sheet !== 'none' ? '악보 보며 연습' : '찬송가 연습'}</button>
              {uid && <button aria-pressed={mine} disabled={busy} onClick={toggle} className={`btn min-h-[56px] ${mine ? 'bg-gold-soft border border-gold text-gold-ink' : 'btn-2'}`}><Check />{mine ? '연습했어요' : '연습 체크'}</button>}</div>;
  const preview = next && <div className="max-sm:paper sm:mt-5 sm:border-t sm:border-line relative h-[164px] sm:h-auto sm:flex-1 sm:min-h-[180px] overflow-hidden">
              {linked && sheet === 'ok' ? <button aria-label={`${next.item.title} 악보 열기`} onClick={play(next.item)} className="absolute inset-0 text-left max-sm:px-3 max-sm:pt-1"><Suspense fallback={null}><ScoreSheet key={linked.book + linked.n} {...linked} title={next.item.title} fail={none => setSheet(none ? 'none' : 'error')} /></Suspense><span className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" /></button>
                : <img src={IMG + 'dash-hero.jpg'} alt="" className="absolute inset-0 w-full h-full object-cover object-right rounded sm:mt-5" />}{!(linked && sheet === 'ok') && <span className="absolute left-3 bottom-3 bg-navy text-white text-[16px] font-medium rounded-lg px-3 py-2">{sheet === 'error' ? '악보를 불러오지 못했습니다' : '등록된 악보가 없습니다'}</span>}</div>;

  return <div className="space-y-6 lg:space-y-8">
    <div className="hidden lg:flex items-center justify-between min-h-[40px]"><h1 className="h1">동해교회 찬양대</h1><span className="flex items-center gap-2 font-semibold text-navy"><CalendarDays className="w-5 h-5 text-gold" />{now.getFullYear()}년 {longDate(now)}</span></div>
    <div className="xl:hidden !mb-2"><Head title="이번 주 찬송" more={() => go('opening-hymns')} label="시작찬송 전체" /></div>
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-3 sm:gap-6 xl:gap-7">
      <section aria-label="이번 주일 찬송" className="grid grid-cols-[116px_minmax(0,1fr)] sm:grid-cols-[210px_minmax(0,1fr)] lg:grid-cols-[250px_minmax(0,1fr)] gap-x-4 sm:gap-x-6 gap-y-3">
        <div aria-hidden="true" className="cover relative flex flex-col p-3 pl-4 sm:p-6 sm:pl-8 min-h-[136px] sm:min-h-[380px]" style={{ '--cloth': '#22325A' } as React.CSSProperties}>
          <span className="absolute top-0 right-3 sm:right-5 w-4 sm:w-6 h-10 sm:h-16 bg-gold [clip-path:polygon(0_0,100%_0,100%_100%,50%_82%,0_100%)]" />
          <div className="cover-label mt-6 sm:mt-14 px-2 sm:px-5 py-3 sm:py-7 text-center"><b className="block font-serif text-[17px] sm:text-[26px] leading-tight">{next?.item.num ? `${next.item.num}장` : '찬송'}</b>{next && <span className="block mt-1 sm:mt-2 text-[14px] sm:text-[16px] font-semibold text-gold-ink">{next.date.getMonth() + 1}월 {next.date.getDate()}일</span>}</div>
          <div className="cover-staff mt-auto hidden sm:block" /></div>
        <div className="contents sm:paper sm:flex sm:flex-col sm:min-w-0 sm:overflow-hidden sm:p-6 lg:p-7">
          {songs.loading ? <Loading /> : next ? <>
            <div className="min-w-0 self-center sm:self-auto"><span className="text-[16px] font-bold text-gold-ink">{label}</span>
              <h2 className="mt-1 font-serif font-bold text-navy-deep text-balance text-[24px] min-[380px]:text-[26px] lg:text-[34px] leading-[1.3]">{next.item.title || '제목 없음'}</h2>
              <p className="mt-1.5 text-[17px] font-medium text-sub">{phone ? hymnNo(next.item) || longDate(next.date) : [longDate(next.date), hymnNo(next.item)].filter(Boolean).join(' · ')}</p></div>
            {!phone && actions}
            {!phone && preview}</> : <>
            <div className="self-center sm:self-auto"><span className="text-[16px] font-bold text-gold-ink">주일찬송</span><h2 className="mt-1 font-serif font-bold text-navy-deep text-[23px] lg:text-[30px] leading-[1.4]">아직 등록되지 않았습니다</h2></div>
            <button className="btn btn-1 col-span-2 sm:self-start sm:mt-5" onClick={() => go('hymns')}>월별 찬송가 보기</button></>}
        </div>
      </section>
      <section aria-label="시작찬송" className="flex flex-col"><div className="max-xl:hidden"><Head title="시작찬송" more={() => go('opening-hymns')} /></div>
        {opening.loading ? <Loading /> : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-3 sm:gap-4 flex-1">{lead2.map(({ type, name, next: n }) => { const o = n?.item, a = o && play(o as unknown as Hymn);
          return <article key={type} className="paper relative flex flex-col justify-center pl-8 pr-4 py-2.5 sm:py-4 min-h-[98px] sm:min-h-[132px]"><span className="absolute inset-y-0 left-0 w-4 cover !rounded-r-none !shadow-none" style={{ '--cloth': type === 'Sunday' ? '#5B2632' : '#24443A' } as React.CSSProperties} />
            <div className="flex items-center justify-between gap-2"><span className="text-[16px] font-bold text-gold-ink">{name} 시작찬송</span>{n && <span className="small">{n.date.getMonth() + 1}월 {n.date.getDate()}일</span>}</div>
            {o ? <div className="flex items-center gap-3 mt-1"><div className="flex-1 min-w-0">{([[o.num, o.title], [o.num2, o.title2]] as const).filter(x => x[1]).map(([num, t], i) => <p key={i} className="text-[19px] font-bold text-navy leading-snug mt-0.5">{num && <span className="font-serif mr-1.5">{num}장</span>}{t}</p>)}{o.leader && <p className="small mt-1">인도 {o.leader}</p>}</div>
              {a && <button className="icon-btn !w-[52px] !h-[52px] bg-navy/[.06]" aria-label={`${o.title} 연습하기`} onClick={a}><Play fill="currentColor" strokeWidth={0} /></button>}</div> : <p className="text-sub mt-1">아직 등록되지 않았습니다.</p>}</article>; })}</div>}</section>
    </div>
    {phone && <div className="space-y-4 !-mt-3">{actions}{preview}</div>}
    <section aria-label="이달의 찬송"><Head title={`${now.getMonth() + 1}월 찬송`} more={() => go('hymns')} />
      {songs.loading ? <Loading /> : phone ? weeks.length ? <div ref={shelf} role="group" aria-label="주별 찬송, 옆으로 넘겨 보세요" className="flex gap-3 overflow-x-auto snap-x snap-mandatory overscroll-x-contain -mx-4 px-4 pb-5 pt-1 [scrollbar-width:none]">{weeks.map((w, i) => { const on = w.key === thisWeek, h = w.hymn, a = h && play(h), d = parseDate(w.key)!;
        return <article key={w.key} data-now={on || undefined} className={`paper snap-center relative shrink-0 w-[82vw] max-w-[330px] pl-8 pr-4 py-4 ${on ? 'outline-2 outline-gold' : ''}`}><span className="absolute inset-y-0 left-0 w-4 cover !rounded-r-none !shadow-none" style={{ '--cloth': on ? '#22325A' : CLOTH[i % CLOTH.length] } as React.CSSProperties} />
          <div className="flex items-center justify-between gap-2 min-h-[34px]"><b className="text-[20px] text-navy">{d.getMonth() + 1}월 {d.getDate()}일 주일</b>{on && <span className="tag bg-gold-soft text-gold-ink min-h-[32px] px-3">이번 주</span>}</div>
          <div className="flex items-center gap-3 mt-2"><div className="flex-1 min-w-0"><Line name="주일찬송" list={h ? [[h.num && `${h.num}장`, h.title].filter(Boolean).join(' ')] : []} /></div>{a && <button className="icon-btn bg-navy/[.06]" aria-label={`${h!.title} 연습하기`} onClick={a}><Play fill="currentColor" strokeWidth={0} /></button>}</div>
          <div className="mt-3 pt-3 border-t border-line space-y-2.5"><Line name="주일 시작찬송" list={w.sun.flatMap(songs1)} /><Line name="수요일 시작찬송" list={w.wed.flatMap(songs1)} /></div></article>; })}</div> : <div className="card"><Empty text="이번 달에 등록된 찬송이 없습니다." /></div>
        : month.length ? <div ref={shelf} className="flex gap-4 lg:gap-5 overflow-x-auto snap-x -mx-4 px-4 lg:mx-0 lg:px-0 pb-6 pt-1">{month.map((h, i) => { const d = parseDate(h.date), on = h === next?.item, a = play(h);
        const o = opens.find(x => x.type === 'Sunday' && x.date === h.date);
        return <div key={i} data-now={on || undefined} className="shrink-0 lg:flex-1 w-[200px] lg:w-auto lg:min-w-[170px] lg:max-w-[280px]"><button aria-label={`${d ? longDate(d) : ''} ${h.title}${on ? ', 이번 주' : ''}`} onClick={a ?? (() => go('hymns'))} className={`cover snap-start scroll-ml-4 relative w-full h-[214px] lg:h-[232px] flex flex-col text-left p-3 pl-5 transition-transform hover:-translate-y-1 ${h.date && h.date < today ? 'saturate-[.8]' : ''}`} style={{ '--cloth': on ? '#22325A' : CLOTH[i % CLOTH.length] } as React.CSSProperties}>
          {on && <span className="absolute top-0 right-3 w-4 h-9 bg-gold [clip-path:polygon(0_0,100%_0,100%_100%,50%_80%,0_100%)]" />}
          <span className="text-[15px] font-semibold text-[#F3E3BD] mb-2">{d ? (on ? `${d.getDate()}일 · 이번 주` : `${d.getMonth() + 1}월 ${d.getDate()}일`) : ''}</span>
          <span className="cover-label flex-1 max-h-[122px] flex flex-col items-center justify-center text-center px-3 py-3"><b className="text-[18px] leading-snug line-clamp-3">{h.title || '제목 없음'}</b><span className="text-[16px] lg:text-[15px] font-medium text-sub mt-1">{hymnNo(h)}</span></span>
          <span className="cover-staff mt-auto" /></button>
          <p className="mt-3 pl-1 leading-snug"><span className="block text-[15px] font-bold text-gold-ink">시작찬송</span>{o ? songs1(o).map((t, k) => <b key={k} className="block font-semibold text-navy">{t}</b>) : <span className="text-sub">등록 전</span>}</p></div>; })}</div> : <div className="card"><Empty text="이번 달에 등록된 찬송가가 없습니다." /></div>}
    </section>
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-5">
      <NextPractice list={plan.data?.list ?? []} loading={plan.loading} more={() => go('schedule')} />
      <section className="card pad">
        <div className="flex items-center justify-between gap-2 min-h-[48px] -mt-1"><h2 className="h2 flex items-center gap-2.5"><Megaphone className="w-[22px] h-[22px] text-gold" />공지</h2>
          {canEditNotice(userRole) && <button className="btn btn-t -mr-2" onClick={() => setEdit(notice.data?.content ?? '')}><Pencil />수정</button>}</div>
        {lines.length ? <ul className="rows mt-1 text-[18px] lg:text-[17px]">{lines.map((l, i) => <li key={i} className="flex gap-3 py-2.5"><span className="mt-[11px] w-1.5 h-1.5 rounded-full bg-gold shrink-0" />{l}</li>)}</ul> : <p className="text-sub py-3">등록된 공지가 없습니다.</p>}
      </section>
      <section className="card pad md:col-span-2 xl:col-span-1">
        <div className="flex items-center justify-between min-h-[48px] -mt-1"><h2 className="h2 flex items-center gap-2.5"><Users className="w-[22px] h-[22px] text-gold" />파트별 인원</h2><button className="btn btn-t -mr-2" onClick={() => go('member-status')}>{loading ? '…' : `총 ${people.length}명`}<ChevronRight /></button></div>
        <div className="flex h-2.5 rounded-full overflow-hidden gap-0.5 my-2" aria-hidden="true">{PARTS.map(p => { const n = people.filter(m => m.part === p.id).length; return n > 0 && <span key={p.id} style={{ flex: n, background: p.color }} />; })}</div>
        <ul className="grid grid-cols-2 gap-x-6">{PARTS.map(p => <li key={p.id} className="flex items-center gap-2 min-h-[40px]"><span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: p.color }} /><span className="flex-1">{p.label}</span><b className="text-navy">{people.filter(m => m.part === p.id).length}</b></li>)}</ul>
      </section>
      {lead && next && <section className="card pad md:col-span-2 xl:col-span-3 flex flex-wrap items-center gap-x-5 gap-y-3">
        <h2 className="h2">연습 현황</h2><span className="small">{next.item.title}</span>
        <div className="flex-1 min-w-[180px] h-3 rounded-full bg-line overflow-hidden" role="progressbar" aria-label="연습한 대원" aria-valuemin={0} aria-valuemax={people.length} aria-valuenow={done}><div className="h-full bg-gold" style={{ width: `${people.length ? done / people.length * 100 : 0}%` }} /></div>
        <b className="text-navy text-[18px]">{done} / {people.length}명</b><button className="btn btn-2" onClick={() => setNames(true)}>이름 보기</button>
      </section>}
    </div>
    {names && <Modal title="연습 현황" close={() => setNames(false)}>{([['연습했어요', people.filter(p => checks.some(c => c.uid === p.id)), 'bg-gold-soft text-gold-ink'], ['아직이에요', people.filter(p => !checks.some(c => c.uid === p.id)), 'bg-cream text-sub']] as const).map(([t, l, c]) =>
      <div key={t} className="mb-6"><h3 className="font-bold text-navy mb-2">{t} <span className="text-sub font-medium">{l.length}명</span></h3><div className="flex flex-wrap gap-2">{l.length ? l.map(p => <span key={p.id} className={`tag min-h-[34px] px-3 text-[16px] ${c}`}>{p.name}</span>) : <span className="text-sub">없습니다.</span>}</div></div>)}</Modal>}
    {edit !== null && <Modal title="공지 수정" close={() => setEdit(null)} foot={<><button className="btn btn-2" onClick={() => setEdit(null)}>취소</button><button className="btn btn-1" disabled={busy} onClick={saveNotice}>저장하기</button></>}>
      <label className="label" htmlFor="notice">한 줄에 하나씩 적어 주세요</label><textarea id="notice" className="field min-h-[200px]" value={edit} onChange={e => setEdit(e.target.value)} /></Modal>}
  </div>;
}
const Head = ({ title, more, label = '전체 보기' }: { title: string; more: () => void; label?: string }) => <div className="flex items-center justify-between min-h-[48px] mb-1"><h2 className="h2">{title}</h2><button className="btn btn-t -mr-2" onClick={more}>{label}<ChevronRight /></button></div>;
const songs1 = (o: Opening) => ([[o.num, o.title], [o.num2, o.title2]] as const).filter(x => x[1]).map(([n, t]) => `${n ? n + '장 ' : ''}${t}`);
const Line = ({ name, list }: { name: string; list: string[] }) => <p className="leading-snug"><span className="block text-[15px] font-bold text-gold-ink">{name}</span>{list.length ? list.map((t, i) => <b key={i} className={`block text-[18px] font-semibold text-ink`}>{t}</b>) : <span className="text-sub">등록 전</span>}</p>;
