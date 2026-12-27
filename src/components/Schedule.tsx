import { useState } from 'react';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Schedule as Item } from '../data';
import { canEditNotice } from '../lib/people';
import { useSettings } from '../lib/live';
import { Empty, Loading, Page, say } from './ui';
import NextPractice from './NextPractice';
const DAY = ['주일 (일요일)', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

export default function Schedule({ userRole }: { userRole: string | null }) {
  const { data, loading } = useSettings<{ list?: Item[] }>('schedules'), list = data?.list ?? [];
  const [edit, setEdit] = useState<Item[] | null>(null), [busy, setBusy] = useState(false);
  const put = (i: number, k: keyof Item, v: string) => setEdit(l => l!.map((x, n) => (n === i ? { ...x, [k]: v } : x)));
  const save = async () => {
    const next = edit!.filter(x => x.day.trim() || x.time.trim());
    if (next.some(x => !x.day.trim() || !/\d{1,2}:\d{2}/.test(x.time))) { alert('요일과 시간을 확인해 주세요. 시간은 09:00 - 10:30 처럼 적습니다.'); return; }
    setBusy(true);
    try { await setDoc(doc(db, 'settings', 'schedules'), { list: next }); setEdit(null); } catch (e) { say(e, '일정 저장'); } finally { setBusy(false); }
  };
  return <Page editing={!!edit} title="연습 스케줄" action={canEditNotice(userRole) && !loading && (edit
    ? <><button className="btn btn-2" onClick={() => setEdit(null)}>취소</button><button className="btn btn-1" disabled={busy} onClick={save}>저장하기</button></>
    : <button className="btn btn-2" onClick={() => setEdit(list.map(x => ({ ...x })))}><Pencil /><span><span className="max-lg:hidden">일정 수정</span><span className="lg:hidden">수정</span></span></button>)}>
    {loading ? <div className="card"><Loading /></div> : edit ? <div className="space-y-4">
      {edit.map((x, i) => <div key={i} className="card pad grid sm:grid-cols-2 gap-4">
        <label><span className="label">요일</span><select className="field" value={x.day} onChange={e => put(i, 'day', e.target.value)}><option value="">고르기</option>{!DAY.includes(x.day) && x.day && <option>{x.day}</option>}{DAY.map(d => <option key={d}>{d}</option>)}</select></label>
        <label><span className="label">시간</span><input className="field" value={x.time} placeholder="09:00 - 10:30" onChange={e => put(i, 'time', e.target.value)} /></label>
        <label><span className="label">장소</span><input className="field" value={x.location} placeholder="제1찬양대실" onChange={e => put(i, 'location', e.target.value)} /></label>
        <label><span className="label">설명</span><input className="field" value={x.description} placeholder="주일 1부 예배 찬양 연습" onChange={e => put(i, 'description', e.target.value)} /></label>
        <button className="btn btn-bad sm:col-span-2 sm:justify-self-end" onClick={() => setEdit(l => l!.filter((_, n) => n !== i))}><Trash2 />이 일정 빼기</button></div>)}
      <button className="btn btn-2 w-full min-h-[56px] border-dashed" onClick={() => setEdit(l => [...l!, { day: '', time: '', location: '', description: '' }])}><Plus />일정 추가</button>
    </div> : <>
      <NextPractice list={list} />
      <section className="card overflow-hidden"><h2 className="h2 px-4 lg:px-6 py-4">매주 연습</h2>
        {list.length ? <ul className="rows border-t border-line">{list.map((x, i) => <li key={i} className="px-4 lg:px-6 py-4 sm:flex sm:items-center sm:gap-6"><b className="block sm:w-[130px] text-[18px] text-navy">{x.day}</b><b className="block sm:w-[150px] text-[20px] text-navy">{x.time}</b><div className="flex-1"><p className="flex items-center gap-2"><MapPin className="w-5 h-5 text-gold shrink-0" />{x.location}</p><p className="small">{x.description}</p></div></li>)}</ul> : <Empty text="등록된 연습이 없습니다." />}</section>
      <section className="bg-gold-soft border border-gold/35 rounded-2xl pad"><h2 className="font-bold text-navy">연습 참여 안내</h2><ul className="mt-1.5 list-disc pl-5 space-y-1"><li>연습 시작 10분 전까지 자리에 와 주세요.</li><li>못 오실 때는 파트장님께 미리 알려 주세요.</li><li>특별 연습은 따로 공지합니다.</li></ul></section></>}
  </Page>;
}
