import { BookMarked, BookOpen, CalendarDays, Database, Headphones, House, MessageSquare, Music, UserCog, Users, type LucideIcon } from 'lucide-react';
import { isConductor } from './people';
export interface NavItem { id: string; label: string; icon: LucideIcon; only?: 'conductor'; fixed?: boolean }
export const NAV: { title: string; items: NavItem[] }[] = [
  { title: '', items: [{ id: 'dashboard', label: '홈', icon: House, fixed: true }] },
  { title: '찬양과 연습', items: [{ id: 'hymns', label: '월별 찬송가', icon: BookOpen }, { id: 'opening-hymns', label: '시작찬송', icon: Music }, { id: 'schedule', label: '연습 스케줄', icon: CalendarDays }, { id: 'mp3-player', label: '찬송가 연습', icon: Headphones }, { id: 'bible-memory', label: '암송수첩', icon: BookMarked }] },
  { title: '소통', items: [{ id: 'boards', label: '게시판', icon: MessageSquare, fixed: true }] },
  { title: '대원과 관리', items: [{ id: 'member-status', label: '인원 현황', icon: Users }, { id: 'members', label: '인원 관리', icon: UserCog, only: 'conductor' }, { id: 'backup', label: '데이터 백업', icon: Database, only: 'conductor' }] },
];
export type MenuConfig = Record<string, { label?: string; visible?: boolean }>;
/** 지휘자가 정한 메뉴 이름과 숨김을 적용한다 */
export const menuFor = (role: string | null, config: MenuConfig | null) => NAV.map(g => ({ ...g, items: g.items
  .filter(i => (i.only !== 'conductor' || isConductor(role)) && (i.fixed || config?.[i.id]?.visible !== false))
  .map(i => { const l = config?.[i.id]?.label; return i.fixed || !l || l === '시작찬송 관리' ? i : { ...i, label: l }; }) })).filter(g => g.items.length);
