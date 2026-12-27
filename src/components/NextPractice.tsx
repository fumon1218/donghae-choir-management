import { CalendarDays, ChevronRight, Clock, MapPin } from 'lucide-react';
import type { Schedule } from '../data';
import { longDate, nextPractice } from '../lib/dates';
import { Loading } from './ui';
export default function NextPractice({ list, loading, more }: { list: Schedule[]; loading?: boolean; more?: () => void }) {
  const n = nextPractice(list);
  return <section className="card pad flex flex-col">
    <div className="flex items-center justify-between"><h2 className="h2">다음 연습</h2>{n && n.days !== null && <span className={`tag min-h-[32px] px-3 ${n.days === 0 ? 'bg-gold text-navy-deep' : 'bg-gold-soft text-gold-ink'}`}>{n.days === 0 ? '오늘' : n.days === 1 ? '내일' : `${n.days}일 뒤`}</span>}</div>
    {loading ? <Loading /> : n ? <div className="mt-3 space-y-1.5 [&_svg]:w-[22px] [&_svg]:h-[22px] [&_svg]:text-gold [&_svg]:shrink-0">
      <p className="flex items-center gap-3 text-[18px] font-semibold text-navy"><CalendarDays />{n.date ? longDate(n.date) : n.item.day}</p>
      <p className="flex items-center gap-3 text-[20px] font-bold text-navy"><Clock />{n.item.time}</p>
      {n.item.location && <p className="flex items-center gap-3"><MapPin />{n.item.location}</p>}
      {n.item.description && <p className="text-sub pl-[34px]">{n.item.description}</p>}
    </div> : <p className="text-sub py-6">예정된 연습이 없습니다.</p>}
    {more && <button className="btn btn-t self-start -ml-2 mt-auto" onClick={more}>전체 일정 보기<ChevronRight /></button>}
  </section>;
}
