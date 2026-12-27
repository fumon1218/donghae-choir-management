// 홈에 놓는 악보 첫 장. 자료가 없거나 읽지 못하면 fail을 불러 사진으로 바꾼다.
import { useEffect, useState } from 'react';
import type { LoadedSong } from '../harmony/Harmony';
import { loadSong } from '../harmony/loadSong';
import { getBooks, getIndex } from '../lib/hymnData';
import ScoreViewer from './ScoreViewer';
const none = () => {};
export default function ScoreSheet({ book, n, title, fail }: { book: string; n: number; title: string; fail: (missing: boolean) => void }) {
  const [song, setSong] = useState<LoadedSong | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const b = (await getBooks()).find(x => x.id === book), h = b && (await getIndex(b.id)).find(x => x.n === n);
      if (!b || !h) throw new Error('자료에 없는 곡');
      const s = await loadSong(b, h);
      if (live) setSong(s);
    })().catch(e => { console.warn('홈 악보', e); if (live) fail(e instanceof Error && e.message.includes('자료에 없는')); });
    return () => { live = false; };
  }, [book, n]);
  return song && <ScoreViewer sheet score={song.score} title={title} onClose={none} />;
}
