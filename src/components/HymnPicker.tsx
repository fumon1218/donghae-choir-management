// 월별 찬송가 편집용: 찬송가/은혜찬송가에서 번호나 제목으로 곡을 찾아 고릅니다.
import { useEffect, useMemo, useState } from 'react';
import { Loading, Modal, Seg } from './ui';
import { getBooks, getIndex, type HymnEntry } from '../lib/hymnData';

const PICK_BOOKS = ['hymn', 'grace'];
export const BOOK_LABEL: Record<string, string> = { hymn: '찬송가', grace: '은혜찬송' };

export default function HymnPicker({ initialBook, onPick, onClose }: {
  initialBook?: string;
  onPick: (book: string, entry: HymnEntry) => void;
  onClose: () => void;
}) {
  const [book, setBook] = useState(initialBook && PICK_BOOKS.includes(initialBook) ? initialBook : 'hymn');
  const [lists, setLists] = useState<Record<string, HymnEntry[]>>({});
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    getBooks()
      .then(bs => Promise.all(PICK_BOOKS.filter(id => bs.some(b => b.id === id)).map(async id => [id, await getIndex(id)] as const)))
      .then(rows => { if (live) setLists(Object.fromEntries(rows)); })
      .catch(e => { if (live) setErr(e instanceof Error ? e.message : String(e)); });
    return () => { live = false; };
  }, []);

  const list = lists[book];
  const shown = useMemo(() => {
    if (!list) return [];
    const t = q.trim().replace(/장$/, '');
    if (!t) return list.slice(0, 60);
    if (/^\d+$/.test(t)) {
      const n = Number(t);
      return list.filter(h => h.n === n || String(h.n).startsWith(t)).slice(0, 60);
    }
    const low = t.toLowerCase();
    return list.filter(h => h.title.toLowerCase().includes(low)).slice(0, 60);
  }, [list, q]);

  return <Modal title="찬송가 찾기" close={onClose}>
    <div className="space-y-3">
      <Seg label="찬송가 책" items={PICK_BOOKS.map(id => [id, BOOK_LABEL[id]] as [string, string])} value={book} set={setBook} />
      <input autoFocus aria-label="번호 또는 제목" className="field" value={q} onChange={e => setQ(e.target.value)} placeholder="번호 또는 제목 (예: 305)" />
      {err ? <p className="text-bad py-4">{err}</p> : !list ? <Loading /> : shown.length === 0 ? <p className="py-8 text-center text-sub">찾는 곡이 없어요.</p> : <ul className="rows">{shown.map(h =>
        <li key={h.n}><button onClick={() => onPick(book, h)} className="w-full text-left flex gap-3 min-h-[56px] items-center py-2 px-1 hover:bg-gold-soft rounded-lg"><b className="w-[64px] shrink-0 text-gold-ink">{h.n}장</b><span className="flex-1">{h.title}</span></button></li>)}</ul>}
      {list && !q.trim() && <p className="small text-center">처음 60곡만 보여요. 번호나 제목으로 찾아 주세요.</p>}
    </div>
  </Modal>;
}
