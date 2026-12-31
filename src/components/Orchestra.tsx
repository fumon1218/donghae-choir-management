// 곡 줄 아래 '관현악 듣기'·'관현악 악보' 단추, 재생 막대, 화면 아래 한 줄 재생 표시, 파트 고르기
import { useEffect, useState, useSyncExternalStore } from 'react';
import { FileMusic, Loader2, Pause, Play, X } from 'lucide-react';
import { getOrchIndex, getOrchUrl, myPart, PART_GROUPS, PART_LABEL, player, setMyPart, orchId, orchTitleId, watchOrchIndex, type OrchSong } from '../lib/orchestra';
import { Modal, say } from './ui';

const usePlayer = () => useSyncExternalStore(player.subscribe, player.get);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** 관현악 자료 목록 (로그인 회원). 없으면 빈 지도 */
export function useOrchIndex() {
  const [idx, setIdx] = useState<Map<string, OrchSong> | null>(null);
  useEffect(() => { let on = true; const load = () => { getOrchIndex().then(m => on && setIdx(m)).catch(() => on && setIdx(new Map())); }; load(); const off = watchOrchIndex(load); return () => { on = false; off(); }; }, []);
  return idx;
}

/** 한 곡의 단추 한 쌍. 자료가 없으면 아무것도 그리지 않는다 */
export function OrchButtons({ idx, book, n, title, caption, byTitle }: { idx: Map<string, OrchSong> | null; book?: string; n?: number; title: string; /** 한 날에 두 곡일 때 어느 곡인지 적는다 */ caption?: boolean; /** 장 번호가 없으면 제목으로 찾는다 (주일 찬송가) */ byTitle?: boolean }) {
  const p = usePlayer(); const [pick, setPick] = useState(false); const [opening, setOpening] = useState(false);
  const song = !idx ? undefined : book && n ? idx.get(orchId(book, n)) : byTitle && !n && title ? idx.get(orchTitleId(title)) : undefined;
  if (!song) return null;
  const mine = p.songId === song.id, name = n ? `${n}장` : '', full = [name, title].filter(Boolean).join(' '), short = name || title;
  const part = myPart(), partOk = part && song.pdfs.some(x => x.key === part);
  const open = async (key: string) => {
    const f = song.pdfs.find(x => x.key === key); if (!f) return;
    const w = window.open('', '_blank'); setOpening(true);
    try { const url = await getOrchUrl(song.id, f); if (w) w.location.href = url; else location.href = url; }
    catch (e) { w?.close(); say(e, '악보 열기'); } finally { setOpening(false); }
  };
  return <div className="px-3 lg:px-4 pb-3 space-y-2">
    {caption && <p className="small">{full}</p>}
    <div className="grid grid-cols-2 gap-2 *:px-2 *:whitespace-nowrap *:min-w-0">
      {song.audio ? <button className="btn btn-1 min-h-[48px] text-[16px]" aria-label={`${short} 관현악 ${mine && p.playing ? '일시정지' : '듣기'}`} onClick={() => void player.toggle(song, full)}>
        {mine && p.loading ? <Loader2 className="animate-spin" /> : mine && p.playing ? <Pause /> : <Play fill="currentColor" strokeWidth={0} />}
        {mine && p.loading ? '불러오는 중' : mine && p.playing ? '일시정지' : '관현악 듣기'}</button>
        : <span className="btn btn-2 min-h-[48px] opacity-60">관현악 준비 중</span>}
      <button className="btn btn-2 min-h-[48px] text-[16px] border-navy" aria-label={`${short} 관현악 악보`} disabled={opening} onClick={() => (partOk ? void open(part) : setPick(true))}>
        {opening ? <Loader2 className="animate-spin" /> : <FileMusic />}{partOk ? PART_LABEL[part] : '관현악 악보'}</button>
    </div>
    {partOk && <button className="btn btn-t -ml-2 min-h-[40px]" onClick={() => setPick(true)}>다른 악보 보기</button>}
    {mine && p.open && <PlayerBar />}
    {pick && <PartPicker song={song} title={full} close={() => setPick(false)} open={k => { setPick(false); void open(k); }} />}
  </div>;
}

function PlayerBar() {
  const p = usePlayer();
  return <div className="rounded-xl bg-navy/[.05] px-3 py-3 space-y-2" role="group" aria-label="관현악 재생">
    <div className="flex items-center justify-between small"><b className="text-navy">{p.loading ? '불러오는 중…' : p.playing ? '재생 중' : '멈춤'}</b><button className="btn btn-t min-h-[36px]" onClick={() => player.fold(false)}>접기</button></div>
    {p.error ? <p className="text-bad small">{p.error}</p> : <>
      <div className="flex items-center gap-2 text-[14px] tabular-nums"><span>{mmss(p.t)}</span>
        <input type="range" className="flex-1 min-w-0 h-11 accent-[#1F2D4D]" min={0} max={p.dur || 1} step={0.5} value={p.t} aria-label="재생 위치" onChange={e => player.seek(Number(e.target.value))} />
        <span>{mmss(p.dur)}</span></div>
      <div className="grid grid-cols-3 gap-2 *:px-1 *:whitespace-nowrap">
        <button className="btn btn-2 min-h-[44px]" onClick={() => player.seek(p.t - 10)}>−10초</button>
        <button className="btn btn-2 min-h-[44px]" onClick={() => player.restart()}>처음부터</button>
        <button className="btn btn-2 min-h-[44px]" onClick={() => player.seek(p.t + 10)}>+10초</button>
      </div></>}
  </div>;
}

function PartPicker({ song, title, close, open }: { song: OrchSong; title: string; close: () => void; open: (k: string) => void }) {
  const has = new Set(song.pdfs.map(x => x.key)); const [sel, setSel] = useState(myPart() && has.has(myPart()) ? myPart() : '00_총보'); const [keep, setKeep] = useState(!!myPart());
  return <Modal title="관현악 악보" close={close} foot={<button className="btn btn-1 w-full min-h-[52px]" onClick={() => { setMyPart(keep && sel !== '00_총보' ? sel : keep ? myPart() : ''); open(sel); }}>선택한 악보 열기</button>}>
    <div className="space-y-4">
      <p className="font-semibold text-navy">{title}</p>
      {PART_GROUPS.map(([g, keys]) => <div key={g}><p className="label">{g}</p><div className="grid grid-cols-1 gap-2">
        {keys.map(k => <label key={k} className={`flex items-center gap-3 min-h-[48px] px-3 rounded-xl border ${sel === k ? 'border-navy bg-navy/[.06]' : 'border-line'} ${has.has(k) ? '' : 'opacity-50'}`}>
          <input type="radio" name="orch-part" disabled={!has.has(k)} checked={sel === k} onChange={() => setSel(k)} /><span className="text-[17px]">{PART_LABEL[k]}</span>{!has.has(k) && <span className="small ml-auto">준비 중</span>}</label>)}
      </div></div>)}
      <label className="flex items-center gap-3 min-h-[48px]"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} /><span>이 악기를 '내 악기'로 기억하기</span></label>
    </div>
  </Modal>;
}

/** 재생 중인 곡이 화면 밖에 있어도 보이는 한 줄 (아래 탭 위) */
export function OrchMiniBar() {
  const p = usePlayer();
  useEffect(() => () => player.stop(), []); // 화면을 떠나면 멈춘다 (조작할 단추가 없어지므로)
  if (!p.songId || p.open) return null;
  return <div className="fixed left-3 right-3 lg:left-auto lg:right-6 lg:w-[380px] z-40 bottom-[calc(84px+env(safe-area-inset-bottom))] lg:bottom-6 card flex items-center gap-2 px-3 py-2 shadow-lg">
    <button className="flex-1 text-left min-h-[44px] truncate" onClick={() => player.fold(true)}><b className="text-navy">{p.title}</b><span className="small"> · {p.playing ? '재생 중' : '멈춤'}</span></button>
    <button className="icon-btn bg-navy text-white" aria-label={p.playing ? '일시정지' : '재생'} onClick={() => { const a = player.get(); if (a.songId) void player.toggle({ id: a.songId, book: '', n: 0, pdfs: [], at: 0 } as OrchSong, a.title); }}>{p.playing ? <Pause /> : <Play fill="currentColor" strokeWidth={0} />}</button>
    <button className="icon-btn bg-navy/[.06]" aria-label="재생 끝내기" onClick={() => player.stop()}><X /></button>
  </div>;
}
