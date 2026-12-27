// 앱의 틀: PC는 왼쪽 메뉴, 휴대폰과 태블릿은 아래쪽 탭 다섯 개
import type { ReactNode } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Ellipsis, Headphones, House, LogOut, MessageSquare, Settings } from 'lucide-react';
import logo from '../assets/logo.jpg';
import { menuFor, type MenuConfig } from '../lib/nav';
import { isConductor } from '../lib/people';
import { APP_VERSION } from '../version';
import { Avatar } from './ui';
interface Props { tab: string; go: (tab: string) => void; role: string | null; me: { name?: string; imageUrl?: string; part?: string } | null; config: MenuConfig | null; profile: () => void; out: () => void; manage: () => void; children: ReactNode }

const TABS = [['dashboard', '홈', House], ['hymns', '찬송가', BookOpen], ['mp3-player', '연습', Headphones], ['boards', '게시판', MessageSquare], ['more', '더보기', Ellipsis]] as const;

export default function Frame(p: Props) {
  const groups = menuFor(p.role, p.config), now = TABS.some(t => t[0] === p.tab) ? p.tab : 'more';
  const title = p.tab === 'more' ? '더보기' : groups.flatMap(g => g.items).find(i => i.id === p.tab)?.label ?? '';
  // 더보기에는 아래쪽 단추에 없는 메뉴만 놓는다
  const rest = groups.map(g => ({ ...g, items: g.items.filter(i => !TABS.some(t => t[0] === i.id)) })).filter(g => g.items.length);
  const links = (big: boolean) => (big ? rest : groups).map(g => <div key={g.title} className={big ? '' : 'mt-5 first:mt-0'}>{g.title && <h2 className={`flex items-center gap-3 text-[15px] font-semibold text-gold-ink ${big ? 'px-1 mb-2' : 'px-3 mb-1 after:flex-1 after:h-px after:bg-line'}`}>{g.title}</h2>}
    <div className={big ? 'card rows overflow-hidden' : 'space-y-0.5'}>{g.items.map(({ id, label, icon: Icon }) => { const on = p.tab === id; return <button key={id} aria-current={on ? 'page' : undefined} onClick={() => p.go(id)} className={big ? 'w-full flex items-center gap-3.5 min-h-[60px] px-4 text-left text-[18px] font-semibold text-navy hover:bg-gold-soft/60' : `w-full flex items-center gap-3 h-[48px] px-3 rounded-xl text-left text-[17px] font-medium transition-colors ${on ? 'bg-navy text-white font-semibold' : 'text-ink hover:bg-navy/5'}`}><Icon className={`w-[22px] h-[22px] shrink-0 ${big ? 'text-gold-ink' : on ? 'text-[#F0CB72]' : 'text-sub'}`} strokeWidth={1.8} /><span className="flex-1">{label}</span>{big && <ChevronRight className="w-5 h-5 text-sub" />}</button>; })}</div></div>);
  const mine = <button onClick={p.profile} className="w-full flex items-center gap-3 p-3 rounded-xl text-left hover:bg-navy/5"><Avatar name={p.me?.name ?? ''} url={p.me?.imageUrl} part={p.me?.part} size={44} /><span className="flex-1 min-w-0"><b className="block text-navy truncate">{p.me?.name || '이름 없음'}</b><span className="small">{p.role}</span></span><ChevronRight className="w-5 h-5 text-sub" /></button>;
  return <div className="min-h-dvh lg:pl-[248px]">
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[248px] bg-white border-r border-line flex-col z-40">
      <button onClick={() => p.go('dashboard')} className="flex items-center gap-3 h-[96px] px-5 shrink-0 text-left"><img src={logo} alt="" className="w-[60px] h-[52px] object-contain" /><b className="text-[19px] text-navy leading-[1.3]">동해교회<br />찬양대</b></button>
      <nav aria-label="메뉴" className="flex-1 overflow-y-auto px-3 pb-4">{links(false)}</nav>
      <div className="border-t border-line p-3 shrink-0">{mine}<div className="flex items-center justify-between pl-3"><button className="btn btn-t text-sub px-0 font-medium" onClick={p.out}><LogOut />로그아웃</button><span className="text-[14px] text-sub pr-2">{APP_VERSION}</span></div></div>
    </aside>
    <header className="lg:hidden sticky top-0 z-30 bg-cream/95 backdrop-blur border-b border-line pt-[env(safe-area-inset-top)]"><div className="flex items-center h-[60px] pr-3">
      {p.tab === 'dashboard' ? <h1 className="flex items-center gap-2.5 px-4 text-[20px] font-bold text-navy"><img src={logo} alt="" className="w-11 h-10 object-contain mix-blend-multiply" />동해교회 찬양대</h1>
        : <>{now === 'more' && p.tab !== 'more' && <button className="icon-btn ml-1 -mr-2 back" aria-label="더보기로 돌아가기" onClick={() => p.go('more')}><ChevronLeft className="!w-7 !h-7" /></button>}<h1 className="px-4 text-[23px] font-bold text-navy whitespace-nowrap">{title}</h1></>}
      <div id="page-action" className="ml-auto flex items-center gap-1.5" /></div></header>
    <main className="px-4 lg:px-8 py-4 lg:py-7 pb-[calc(100px+env(safe-area-inset-bottom))] lg:pb-10 max-w-[1344px] mx-auto">
      {p.tab === 'more' ? <div className="space-y-5 lg:hidden"><div className="card">{mine}</div>{links(true)}
        <div className="card rows overflow-hidden">{isConductor(p.role) && <button onClick={p.manage} className="w-full flex items-center gap-3.5 min-h-[60px] px-4 text-[18px] font-semibold text-navy"><Settings className="w-[22px] h-[22px] text-gold-ink" />게시판과 메뉴 관리</button>}<button onClick={p.out} className="w-full flex items-center gap-3.5 min-h-[60px] px-4 text-[18px] font-semibold text-sub"><LogOut className="w-[22px] h-[22px]" />로그아웃</button></div>
        <p className="small text-center">{APP_VERSION}</p></div> : p.children}
    </main>
    <nav aria-label="아래쪽 메뉴" className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-line pb-[env(safe-area-inset-bottom)]"><div className="flex h-[76px] p-1.5 gap-1 max-w-[640px] mx-auto">{TABS.map(([id, label, Icon]) => { const on = now === id; return <button key={id} aria-current={on ? 'page' : undefined} onClick={() => (p.tab === id ? scrollTo({ top: 0, behavior: 'smooth' }) : p.go(id))} className={`flex-1 flex flex-col items-center justify-center gap-1 rounded-xl text-[14px] font-semibold ${on ? 'bg-navy text-white' : 'text-sub'}`}><Icon className={`w-[25px] h-[25px] ${on ? 'text-[#F0CB72]' : ''}`} strokeWidth={1.9} />{label}</button>; })}</div></nav>
  </div>;
}
