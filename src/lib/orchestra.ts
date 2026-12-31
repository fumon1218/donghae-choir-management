// 관현악 편곡 자료(음원·총보·파트보). 로그인한 승인 회원만 읽고, 대장·지휘자만 올린다.
//   orch_meta/index              { json }  곡 목록 (OrchSong[])
//   orch_files/<곡 id>~<파일>~<n>  { b: Bytes }  파일 조각 (900KB씩)
// 공개 저장소에는 자료 파일을 두지 않는다.
import { Bytes, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

export interface OrchFile { key: string; label: string; chunks: number; size: number; mime: string }
export interface OrchSong { id: string; book: string; n: number; /** 장 번호가 없는 찬양곡의 이름 */ name?: string; audio?: OrchFile; pdfs: OrchFile[]; at: number }

export const PART_LABEL: Record<string, string> = {
  '00_총보': '실음 총보', '01_피아노': '피아노', '02_바이올린1': '바이올린 1', '03_바이올린2': '바이올린 2', '04_첼로': '첼로',
  '05_플루트': '플루트', '06_클라리넷1': 'B♭ 클라리넷 1', '07_클라리넷2': 'B♭ 클라리넷 2', '08_신디사이저': '신디사이저', '09_큰북': '큰북',
};
export const PART_GROUPS: [string, string[]][] = [
  ['총보', ['00_총보']], ['건반', ['01_피아노', '08_신디사이저']], ['현악', ['02_바이올린1', '03_바이올린2', '04_첼로']],
  ['목관', ['05_플루트', '06_클라리넷1', '07_클라리넷2']], ['타악', ['09_큰북']],
];
export const orchId = (book: string, n: number) => `${book}_${n}`;
/** 장 번호가 없는 찬양곡은 제목(띄어쓰기·문장부호 뺀 것)으로 찾는다. 예: 「내 삶의 주인」 → song_내삶의주인 */
export const orchTitleId = (title: string) => `song_${title.normalize('NFC').replace(/[^0-9A-Za-z가-힣]/g, '')}`;
const CHUNK = 900 * 1024;

let indexP: Promise<Map<string, OrchSong>> | null = null;
export function getOrchIndex(): Promise<Map<string, OrchSong>> {
  if (!indexP) indexP = getDoc(doc(db, 'orch_meta', 'index')).then(s => {
    const list = (s.exists() && typeof s.get('json') === 'string' ? JSON.parse(s.get('json')) : []) as OrchSong[];
    return new Map(list.map(x => [x.id, x]));
  }).catch(e => { indexP = null; throw e; });
  return indexP;
}
const watchers = new Set<() => void>();
/** 자료를 새로 올리면 열려 있는 화면의 단추도 바로 바뀌게 알린다 */
export const watchOrchIndex = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };
export const resetOrchIndex = () => { indexP = null; watchers.forEach(f => f()); };

const blobs = new Map<string, Promise<string>>();
/** 파일 조각을 모아 브라우저 안 주소(blob:)로 돌려준다. 같은 파일은 한 번만 받는다. */
export function getOrchUrl(songId: string, f: OrchFile): Promise<string> {
  const k = `${songId}~${f.key}`;
  if (!blobs.has(k)) blobs.set(k, (async () => {
    const parts = await Promise.all(Array.from({ length: f.chunks }, (_, i) => getDoc(doc(db, 'orch_files', `${k}~${i}`))));
    const bufs = parts.map(p => { const b = p.get('b'); if (!(b instanceof Bytes)) throw new Error('파일 조각을 찾지 못했어요.'); return b.toUint8Array(); });
    return URL.createObjectURL(new Blob(bufs, { type: f.mime }));
  })().catch(e => { blobs.delete(k); throw e; }));
  return blobs.get(k)!;
}

// ---- 올리기 (대장·지휘자) ----
export interface OrchPlanSong { id: string; book: string; n: number; name?: string; files: { key: string; label: string; mime: string; file: File }[] }
/** 월 폴더(예: 2027-01)를 통째로 고르면 곡별로 묶는다. 이름 규칙: 1_완성음원/214장_관현악.m4a, 2_악보/214장_관현악/00_총보.pdf (은혜찬송가는 '은혜136장', 장 번호가 없는 찬양곡은 '내삶의주인_관현악') */
export function planOrchUpload(files: File[]): OrchPlanSong[] {
  const map = new Map<string, OrchPlanSong>();
  const add = (book: string, n: number, key: string, label: string, mime: string, file: File, name?: string) => {
    const id = name ? orchTitleId(name) : orchId(book, n);
    if (!map.has(id)) map.set(id, { id, book, n, ...(name ? { name } : {}), files: [] });
    const s = map.get(id)!; s.files = s.files.filter(x => x.key !== key); s.files.push({ key, label, mime, file });
  };
  for (const f of files) {
    const path = ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name).normalize('NFC'); // 맥은 한글 이름을 자모로 나눠 주기도 한다
    let m = path.match(/(은혜)?(\d+)장_관현악\.(m4a|mp3)$/);
    if (m) { add(m[1] ? 'grace' : 'hymn', Number(m[2]), 'audio', '음원', m[3] === 'mp3' ? 'audio/mpeg' : 'audio/mp4', f); continue; }
    m = path.match(/(은혜)?(\d+)장_관현악\/(\d\d_[^/]+)\.pdf$/);
    if (m && PART_LABEL[m[3]]) add(m[1] ? 'grace' : 'hymn', Number(m[2]), m[3], PART_LABEL[m[3]], 'application/pdf', f);
    if (m) continue;
    m = path.match(/([^/]*[가-힣A-Za-z][^/]*)_관현악\.(m4a|mp3)$/);
    if (m) { add('song', 0, 'audio', '음원', m[2] === 'mp3' ? 'audio/mpeg' : 'audio/mp4', f, m[1]); continue; }
    m = path.match(/([^/]*[가-힣A-Za-z][^/]*)_관현악\/(\d\d_[^/]+)\.pdf$/);
    if (m && PART_LABEL[m[2]]) add('song', 0, m[2], PART_LABEL[m[2]], 'application/pdf', f, m[1]);
  }
  return [...map.values()].sort((a, b) => a.book.localeCompare(b.book) || a.n - b.n);
}
export const orchPlanLabel = (s: OrchPlanSong) => s.name ?? `${s.book === 'grace' ? '은혜' : ''}${s.n}장`;
export async function runOrchUpload(plan: OrchPlanSong[], onProgress: (done: number, total: number) => void, signal?: { cancelled: boolean }) {
  const snap = await getDoc(doc(db, 'orch_meta', 'index'));
  const list = (snap.exists() && typeof snap.get('json') === 'string' ? JSON.parse(snap.get('json')) : []) as OrchSong[];
  const idx = new Map(list.map(x => [x.id, x]));
  let done = 0; const failed: string[] = [];
  for (const s of plan) {
    if (signal?.cancelled) break;
    try {
      const old = idx.get(s.id);
      const song: OrchSong = { id: s.id, book: s.book, n: s.n, ...(s.name ? { name: s.name } : {}), audio: old?.audio, pdfs: [...(old?.pdfs ?? [])], at: Date.now() };
      for (const f of s.files) {
        const buf = new Uint8Array(await f.file.arrayBuffer()); const chunks = Math.max(1, Math.ceil(buf.length / CHUNK));
        for (let i = 0; i < chunks; i++) await setDoc(doc(db, 'orch_files', `${s.id}~${f.key}~${i}`), { b: Bytes.fromUint8Array(buf.subarray(i * CHUNK, (i + 1) * CHUNK)) });
        const meta: OrchFile = { key: f.key, label: f.label, chunks, size: buf.length, mime: f.mime };
        if (f.key === 'audio') song.audio = meta; else song.pdfs = [...song.pdfs.filter(x => x.key !== f.key), meta].sort((a, b) => a.key.localeCompare(b.key));
      }
      idx.set(s.id, song);
      await setDoc(doc(db, 'orch_meta', 'index'), { json: JSON.stringify([...idx.values()]) });
    } catch (e) { console.error(e); failed.push(orchPlanLabel(s)); }
    onProgress(++done, plan.length);
  }
  blobs.clear(); resetOrchIndex();
  return { done, failed };
}

// ---- 하나만 재생하는 공용 플레이어 ----
type PlayerState = { songId: string | null; title: string; playing: boolean; loading: boolean; t: number; dur: number; error: string; open: boolean };
let state: PlayerState = { songId: null, title: '', playing: false, loading: false, t: 0, dur: 0, error: '', open: false };
const subs = new Set<() => void>();
const set = (v: Partial<PlayerState>) => { state = { ...state, ...v }; subs.forEach(f => f()); };
let audio: HTMLAudioElement | null = null;
const el = () => {
  if (!audio) {
    audio = new Audio(); audio.preload = 'auto';
    audio.addEventListener('timeupdate', () => { if (!state.loading) set({ t: audio!.currentTime }); });
    audio.addEventListener('loadedmetadata', () => { if (!state.loading) set({ dur: audio!.duration || 0 }); });
    audio.addEventListener('play', () => { if (!state.loading) set({ playing: true }); });
    audio.addEventListener('pause', () => { if (!state.loading) set({ playing: false }); });
    audio.addEventListener('ended', () => { if (!state.loading) set({ playing: false, t: 0 }); });
  }
  return audio;
};
// 아이폰은 누른 순간에 소리를 내지 않으면 재생을 막는다. 받는 동안 아주 짧은 무음을 먼저 틀어 둔다
const SILENT = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
export const player = {
  subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; },
  get: () => state,
  async toggle(song: OrchSong, title: string) {
    const a = el();
    if (state.songId === song.id && !state.error) { if (state.loading) return; if (a.paused) await a.play().catch(() => {}); else a.pause(); return; }
    if (!song.audio) return;
    a.pause();
    set({ songId: song.id, title, loading: true, playing: false, error: '', t: 0, dur: 0, open: true });
    a.src = SILENT; void a.play().catch(() => {});
    try {
      const url = await getOrchUrl(song.id, song.audio);
      if (state.songId !== song.id) return; // 받는 사이 다른 곡을 눌렀다
      set({ loading: false }); a.src = url;
      await a.play().catch(e => { if ((e as Error).name !== 'NotAllowedError' && (e as Error).name !== 'AbortError') throw e; });
    } catch (e) { if (state.songId === song.id) set({ loading: false, playing: false, error: e instanceof Error && /[가-힣]/.test(e.message) ? e.message : '재생하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.' }); }
  },
  seek(t: number) { const a = el(); a.currentTime = Math.max(0, Math.min(t, state.dur || t)); },
  restart() { const a = el(); a.currentTime = 0; void a.play().catch(() => {}); },
  fold(v: boolean) { set({ open: v }); },
  stop() { audio?.pause(); set({ songId: null, title: '', playing: false, loading: false, error: '', open: false, t: 0 }); },
};
const MY = 'orch_my_part';
export const myPart = () => { try { return localStorage.getItem(MY) || ''; } catch { return ''; } };
export const setMyPart = (k: string) => { try { if (k) localStorage.setItem(MY, k); else localStorage.removeItem(MY); } catch { /* 없어도 된다 */ } };
