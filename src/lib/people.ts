import { Part } from '../data';
export const PARTS: { id: Part; label: string; color: string; soft: string }[] = [
  { id: 'Soprano', label: '소프라노', color: '#1F2D4D', soft: '#E9ECF3' },
  { id: 'Alto', label: '알토', color: '#3E6FB0', soft: '#E7EEF7' },
  { id: 'Tenor', label: '테너', color: '#9A7112', soft: '#F8EFD8' },
  { id: 'Bass', label: '베이스', color: '#24756B', soft: '#E2F0EE' },
  { id: 'Orchestra', label: '오케스트라', color: '#7D4671', soft: '#F3E8F0' },
];
export const partOf = (id?: string) => PARTS.find(p => p.id === id) ?? PARTS[4];
export const isConductor = (r?: string | null) => r === '대장' || r === '지휘자';
export const isManager = (r?: string | null) => !!r && r.endsWith('관리자');
/** 서버 규칙(firestore.rules)과 같은 기준 */
export const canEditNotice = (r?: string | null) => isConductor(r) || isManager(r);
export const canEditHymns = (r?: string | null) => isConductor(r) || r === '시작찬송 관리자';
