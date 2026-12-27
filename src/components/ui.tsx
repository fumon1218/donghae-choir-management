// 모든 화면이 함께 쓰는 조각들. 화면마다 따로 꾸미지 않는다.
import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Music2, Play, X } from 'lucide-react';
import { shiftYM, sameYM, thisMonth, parseDate, DAYS, type YM } from '../lib/dates';
import { partOf } from '../lib/people';

export const IMG = import.meta.env.BASE_URL + 'images/';

export function Page({ title, action, bar, children, narrow }: { title: string; action?: ReactNode; /** 달·게시판 고르기. 휴대폰에서는 단추보다 먼저 보인다 */ bar?: ReactNode; children: ReactNode; narrow?: boolean }) {
  return <div className={`space-y-4 lg:space-y-5 ${narrow ? 'max-w-[860px]' : ''}`}>
    <div className="flex flex-wrap items-center justify-between gap-3 min-h-[48px]"><h1 className="h1">{title}</h1>{action && <div className="flex flex-wrap gap-2.5 max-sm:order-2 max-sm:w-full max-sm:*:flex-1">{action}</div>}{bar && <div className="w-full max-sm:order-1 lg:mt-2">{bar}</div>}</div>
    {children}
  </div>;
}
export function MonthBar({ ym, set, disabled }: { ym: YM; set: (v: YM) => void; disabled?: boolean }) {
  const now = thisMonth();
  return <div className="card flex items-center h-[60px] px-1">
    <button className="icon-btn" aria-label="이전 달" disabled={disabled} onClick={() => set(shiftYM(ym, -1))}><ChevronLeft /></button>
    <div className="flex-1 flex items-center justify-center gap-3"><b className="text-[20px] text-navy" aria-live="polite">{ym.y}년 {ym.m}월</b>
      {!sameYM(ym, now) && !disabled && <button className="tag bg-gold-soft text-gold-ink min-h-[34px] px-3" onClick={() => set(now)}>이번 달</button>}</div>
    <button className="icon-btn" aria-label="다음 달" disabled={disabled} onClick={() => set(shiftYM(ym, 1))}><ChevronRight /></button>
  </div>;
}
export function Seg<T extends string>({ items, value, set, label }: { items: [T, string][]; value: T; set: (v: T) => void; label: string }) {
  return <div role="tablist" aria-label={label} className="card flex p-1 gap-1 overflow-x-auto">{items.map(([id, name]) =>
    <button key={id} role="tab" aria-selected={value === id} onClick={() => set(id)} className={`flex-1 min-h-[48px] px-4 rounded-[10px] text-[17px] font-semibold whitespace-nowrap transition-colors ${value === id ? 'bg-navy text-white' : 'text-sub hover:bg-navy/5'}`}>{name}</button>)}</div>;
}
export function Empty({ text, icon, action }: { text: string; icon?: ReactNode; action?: ReactNode }) {
  return <div className="min-h-[200px] flex flex-col items-center justify-center gap-3 p-6 text-center text-sub [&>svg]:w-10 [&>svg]:h-10 [&>svg]:text-gold [&>svg]:stroke-[1.5]">{icon ?? <Music2 />}<p>{text}</p>{action}</div>;
}
export const Loading = () => <div className="min-h-[200px] flex items-center justify-center text-navy" role="status" aria-label="불러오는 중"><Loader2 className="w-8 h-8 animate-spin" /></div>;

export function Modal({ title, close, children, foot, wide }: { title: string; close: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null), end = useRef(close); end.current = close;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null, key = (e: KeyboardEvent) => { if (e.key === 'Escape') end.current(); };
    if (!box.current?.contains(document.activeElement)) box.current?.focus(); document.addEventListener('keydown', key); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; back?.focus?.(); };
  }, []);
  return <div className="fixed inset-0 z-[80] bg-navy-deep/55 flex items-end sm:items-center justify-center sm:p-5" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`bg-white w-full ${wide ? 'sm:max-w-[760px]' : 'sm:max-w-[520px]'} max-h-[92dvh] flex flex-col rounded-t-[20px] sm:rounded-[20px] outline-none`}>
      <div className="flex items-center justify-between pl-5 pr-2 h-16 border-b border-line shrink-0"><h2 className="text-[20px] font-bold text-navy">{title}</h2><button className="icon-btn" aria-label="닫기" onClick={close}><X /></button></div>
      <div className="p-5 overflow-y-auto flex-1">{children}</div>
      {foot && <div className="flex gap-2.5 p-4 border-t border-line shrink-0 pb-[calc(16px+env(safe-area-inset-bottom))] *:flex-1">{foot}</div>}
    </div></div>;
}
export function Avatar({ name, url, part, size = 48 }: { name: string; url?: string | null; part?: string; size?: number }) {
  const p = partOf(part);
  return <span className="inline-flex items-center justify-center rounded-full overflow-hidden shrink-0 font-bold" style={{ width: size, height: size, background: p.soft, color: p.color, fontSize: size * .4 }}>
    {url ? <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" /> : (name || '?').charAt(0)}</span>;
}
/** 찬송 한 줄: 날짜 · 곡명 · 오른쪽 단추 */
export function HymnRow({ date, title, sub, now, past, play, extra }: { date?: string; title: string; sub: ReactNode; now?: boolean; past?: boolean; play?: () => void; extra?: ReactNode }) {
  const d = parseDate(date);
  return <div className={`flex items-center gap-3 min-h-[80px] px-3 lg:px-4 py-3 ${now ? 'bg-gold-soft shadow-[inset_3px_0_0_#C99A2E]' : ''}`}>
    <div className={`w-[52px] shrink-0 text-center leading-tight ${past ? 'text-sub' : 'text-navy'}`}><b className="block text-[19px]">{d ? `${d.getDate()}일` : '-'}</b><span className="text-[15px] font-medium text-sub">{d ? DAYS[d.getDay()] + '요일' : ''}</span></div>
    <span className={`w-px self-stretch my-1 ${now ? 'bg-gold' : 'bg-line'}`} />
    <div className="flex-1 min-w-0"><div className="flex flex-wrap items-center gap-x-2"><b className={`text-[19px] lg:text-[18px] font-semibold leading-snug ${past ? 'text-sub' : 'text-ink'}`}>{title || '제목 없음'}</b></div><div className="small">{sub}{now && <b className="text-gold-ink">{sub ? ' · ' : ''}이번 주</b>}</div>{extra}</div>
    {play && <button className={`icon-btn ${now ? 'bg-navy text-white hover:bg-navy-deep' : 'bg-navy/[.06]'}`} aria-label={`${title} 연습하기`} onClick={play}><Play fill="currentColor" strokeWidth={0} /></button>}
  </div>;
}
export const say = (e: unknown, what: string) => {
  console.error(e);
  const code = (e as { code?: string })?.code ?? '';
  alert(code.includes('permission') ? `${what} 권한이 없어요. 지휘자님께 문의해 주세요.` : e instanceof Error && /[가-힣]/.test(e.message) ? e.message : `${what} 중에 문제가 생겼어요. 인터넷 연결을 확인하고 다시 해 주세요.`);
};
