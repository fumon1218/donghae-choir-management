import { useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, getDocs, limit, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useBoards, useSettings } from '../lib/live';
import { NAV, type MenuConfig } from '../lib/nav';
import { Loading, Modal, say, Seg } from './ui';
type Tab = 'boards' | 'menus';

export default function BoardManager({ onClose }: { onClose: () => void }) {
  const boards = useBoards(), saved = useSettings<MenuConfig>('menu_config');
  const [tab, setTab] = useState<Tab>('boards'), [form, setForm] = useState<{ id?: string; name: string; description: string } | null>(null), [menu, setMenu] = useState<MenuConfig | null>(null), [busy, setBusy] = useState(false);
  const config = menu ?? saved.data ?? {};
  const save = async () => {
    if (!form?.name.trim()) return;
    const v = { name: form.name.trim(), description: form.description.trim() };
    setBusy(true);
    try { if (form.id) await updateDoc(doc(db, 'board_categories', form.id), v); else await addDoc(collection(db, 'board_categories'), { ...v, order: Math.max(-1, ...(boards ?? []).map(b => b.order ?? 0)) + 1 }); setForm(null); } catch (e) { say(e, '게시판 저장'); } finally { setBusy(false); }
  };
  const remove = async (id: string, name: string) => {
    try {
      const any = !(await getDocs(query(collection(db, 'board_posts'), where('boardId', '==', id), limit(1)))).empty;
      if (confirm(any ? `「${name}」 게시판에 글이 있습니다. 게시판을 지우면 글도 볼 수 없게 됩니다.\n정말 지울까요?` : `「${name}」 게시판을 지울까요?`)) await deleteDoc(doc(db, 'board_categories', id));
    } catch (e) { say(e, '게시판 지우기'); }
  };
  const move = async (i: number, by: number) => {
    const l = [...boards!], [x] = l.splice(i, 1); l.splice(i + by, 0, x);
    try { const b = writeBatch(db); l.forEach((c, n) => b.update(doc(db, 'board_categories', c.id), { order: n })); await b.commit(); } catch (e) { say(e, '순서 바꾸기'); }
  };
  const saveMenu = async () => { setBusy(true); try { await setDoc(doc(db, 'settings', 'menu_config'), config); onClose(); } catch (e) { say(e, '메뉴 저장'); } finally { setBusy(false); } };
  const put = (id: string, v: MenuConfig[string]) => setMenu({ ...config, [id]: { ...config[id], ...v } });
  return <Modal wide title="게시판과 메뉴 관리" close={onClose} foot={tab === 'menus' ? <><button className="btn btn-2" onClick={onClose}>취소</button><button className="btn btn-1" disabled={busy || saved.loading} onClick={saveMenu}>저장하기</button></> : undefined}>
    <Seg<Tab> label="관리 종류" items={[['boards', '게시판'], ['menus', '메뉴 이름']]} value={tab} set={setTab} />
    <div className="mt-4">{tab === 'boards' ? !boards ? <Loading /> : <>
      <ul className="rows card">{boards.map((b, i) => <li key={b.id} className="flex flex-wrap items-center pl-4 pr-1 py-2 min-h-[64px]"><div className="flex-1 min-w-[120px]"><b className="text-navy">{b.name}</b>{b.description && <div className="small">{b.description}</div>}</div><div className="flex">
        <button className="icon-btn" aria-label={`${b.name} 위로`} disabled={!i} onClick={() => void move(i, -1)}><ChevronUp /></button><button className="icon-btn" aria-label={`${b.name} 아래로`} disabled={i === boards.length - 1} onClick={() => void move(i, 1)}><ChevronDown /></button><button className="icon-btn" aria-label={`${b.name} 고치기`} onClick={() => setForm({ id: b.id, name: b.name, description: b.description ?? '' })}><Pencil /></button><button className="icon-btn text-bad" aria-label={`${b.name} 지우기`} onClick={() => void remove(b.id, b.name)}><Trash2 /></button></div></li>)}{!boards.length && <li className="p-6 text-center text-sub">만든 게시판이 없습니다. 지금은 자유게시판 하나가 보입니다.</li>}</ul>
      {form ? <form className="card pad mt-4 space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}><label className="block"><span className="label">게시판 이름</span><input autoFocus required className="field" value={form.name} placeholder="기도제목 나눔" onChange={e => setForm({ ...form, name: e.target.value })} /></label><label className="block"><span className="label">설명 (없어도 됩니다)</span><input className="field" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label><div className="flex gap-2.5 *:flex-1"><button type="button" className="btn btn-2" onClick={() => setForm(null)}>취소</button><button className="btn btn-1" disabled={busy}>{form.id ? '저장하기' : '만들기'}</button></div></form>
        : <button className="btn btn-2 w-full min-h-[56px] border-dashed mt-4" onClick={() => setForm({ name: '', description: '' })}><Plus />게시판 만들기</button>}</>
      : saved.loading ? <Loading /> : <ul className="rows card">{NAV.flatMap(g => g.items).filter(i => !i.fixed && i.id !== 'backup').map(i => { const on = config[i.id]?.visible !== false; return <li key={i.id} className="flex items-center gap-3 px-4 py-3"><input aria-label={`${i.label} 메뉴 이름`} className="field flex-1" value={config[i.id]?.label ?? i.label} onChange={e => put(i.id, { visible: on, label: e.target.value })} /><label className="flex items-center gap-2 min-h-[48px] whitespace-nowrap"><input type="checkbox" className="w-6 h-6 accent-navy" checked={on} onChange={e => put(i.id, { label: config[i.id]?.label ?? i.label, visible: e.target.checked })} />보이기</label></li>; })}</ul>}</div>
  </Modal>;
}
