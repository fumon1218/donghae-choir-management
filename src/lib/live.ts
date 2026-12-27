import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';
import type { BoardCategory, Member } from '../data';
export interface Person extends Member { email?: string }
type Live<T> = { data: T | null; loading: boolean; failed: boolean };

/** settings/<id> 문서를 실시간으로 본다. 문서가 없으면 data는 null */
export function useSettings<T>(id: string): Live<T> {
  const [s, set] = useState<Live<T>>({ data: null, loading: true, failed: false });
  useEffect(() => onSnapshot(doc(db, 'settings', id), d => set({ data: d.exists() ? (d.data() as T) : null, loading: false, failed: false }),
    e => { console.error('settings/' + id, e); set({ data: null, loading: false, failed: true }); }), [id]);
  return s;
}
/** 승인된 대원 */
export function usePeople(): { people: Person[]; loading: boolean } {
  const [s, set] = useState<{ people: Person[]; loading: boolean }>({ people: [], loading: true });
  useEffect(() => onSnapshot(collection(db, 'users'), q => {
    const people: Person[] = [];
    q.forEach(d => { const v = d.data(); if (!v.role || v.role !== '대기권한') people.push({ id: d.id, name: v.name || v.displayName || '이름 없음', part: v.part || 'Orchestra', role: v.role || '일반대원', imageUrl: v.imageUrl || v.photoURL, email: v.email }); });
    const order = ['Soprano', 'Alto', 'Tenor', 'Bass', 'Orchestra'];
    set({ people: people.sort((a, b) => order.indexOf(a.part) - order.indexOf(b.part) || a.name.localeCompare(b.name, 'ko')), loading: false });
  }, e => { console.error('users', e); set({ people: [], loading: false }); }), []);
  return s;
}
export function useBoards(): BoardCategory[] | null {
  const [s, set] = useState<BoardCategory[] | null>(null);
  useEffect(() => onSnapshot(query(collection(db, 'board_categories'), orderBy('order', 'asc')), q => set(q.docs.map(d => ({ id: d.id, ...d.data() }) as BoardCategory)), e => { console.error('boards', e); set([]); }), []);
  return s;
}
