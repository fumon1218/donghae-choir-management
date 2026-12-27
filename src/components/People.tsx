import { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import type { Member } from '../data';
import { PARTS, partOf } from '../lib/people';
import { usePeople, type Person } from '../lib/live';
import { Avatar, Empty, Loading, Page } from './ui';

export const roleTag = (r?: string) => r && r !== '일반대원' ? <span className={`tag ${r === '대장' || r === '지휘자' ? 'bg-navy text-white' : 'bg-gold-soft text-gold-ink'}`}>{r}</span> : null;
export const PartChips = ({ people, value, set }: { people: Member[]; value: string; set: (v: string) => void }) => <div role="tablist" aria-label="파트" className="flex gap-2 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 pb-1">{[{ id: '', label: '전체' }, ...PARTS].map(p => {
  const n = p.id ? people.filter(m => m.part === p.id).length : people.length;
  return <button key={p.id} role="tab" aria-selected={value === p.id} onClick={() => set(p.id)} className={`min-h-[48px] px-4 rounded-xl border whitespace-nowrap font-semibold ${value === p.id ? 'bg-navy border-navy text-white' : 'bg-white border-line text-ink hover:bg-navy/5'}`}>{p.label} <span className={value === p.id ? 'text-[#F0CB72]' : 'text-sub'}>{n}</span></button>; })}</div>;
export const Find = ({ q, set }: { q: string; set: (v: string) => void }) => <div className="relative"><Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-sub" /><input type="search" aria-label="이름 검색" className="field pl-12" placeholder="이름 검색" value={q} onChange={e => set(e.target.value)} /></div>;
export const useFilter = (people: Person[]) => {
  const [q, setQ] = useState(''), [part, setPart] = useState('');
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return people.filter(p => (!part || p.part === part) && (!t || p.name.toLowerCase().includes(t) || (p.role ?? '').includes(t))); }, [people, q, part]);
  return { q, setQ, part, setPart, list };
};
export default function People() {
  const { people, loading } = usePeople(), f = useFilter(people);
  return <Page title="인원 현황" action={<span className="font-semibold text-navy text-right">모두 {people.length}명</span>}>
    <div className="sticky z-20 top-[calc(60px+env(safe-area-inset-top))] lg:top-0 bg-cream -mx-4 px-4 lg:mx-0 lg:px-0 py-2 space-y-2.5"><Find q={f.q} set={f.setQ} /><PartChips people={people} value={f.part} set={f.setPart} /></div>
    {loading ? <div className="card"><Loading /></div> : f.list.length ? PARTS.map(p => { const l = f.list.filter(m => partOf(m.part).id === p.id); return l.length > 0 && <section key={p.id} className="card overflow-hidden"><h2 className="h2 flex items-center gap-2.5 px-4 lg:px-6 py-3.5"><span className="w-3 h-3 rounded-[4px]" style={{ background: p.color }} />{p.label}<span className="text-sub text-[17px] font-medium">{l.length}명</span></h2>
      <ul className="border-t border-line grid sm:grid-cols-2 xl:grid-cols-3">{l.map(m => <li key={m.id} className="flex items-center gap-3 px-4 lg:px-6 min-h-[72px] border-b border-line -mb-px"><Avatar name={m.name} url={m.imageUrl} part={m.part} /><b className="text-[18px] font-semibold">{m.name}</b>{roleTag(m.role)}</li>)}</ul></section>; })
      : <div className="card"><Empty icon={<Users />} text="검색한 이름의 대원이 없습니다." /></div>}
  </Page>;
}
