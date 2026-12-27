import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, ExternalLink, ImagePlus, Loader2, MessageSquare, Pencil, Settings, Smile, Trash2, X, Youtube } from 'lucide-react';
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { BoardPost, Comment } from '../data';
import { isConductor } from '../lib/people';
import { postDate } from '../lib/dates';
import { uploadPhoto } from '../lib/photo';
import { useBoards } from '../lib/live';
import { Avatar, Empty, Loading, Modal, Page, say, Seg } from './ui';

const EMOJI = ['😀', '😂', '🥰', '😍', '😎', '🤔', '👍', '👏', '🙏', '🎉', '❤️', '🔥', '✨', '💯', '✅', '👌', '🙌', '💪'];
const OLD = 'choir_board_posts';   // 예전 게시판은 글을 그 기기에만 저장했다
type OldPost = { id: string; author: string; content: string; imageUrl?: string; youtubeUrl?: string; createdAt: number };
const oldPosts = (): OldPost[] => { try { const v = JSON.parse(localStorage.getItem(OLD) ?? '[]'); return Array.isArray(v) ? v.filter(p => p?.content) : []; } catch { return []; } };
const tube = (url?: string) => { const id = url?.match(/(?:youtu\.be\/|\/embed\/|\/shorts\/|\/live\/|[?&]v=)([\w-]{11})/)?.[1]; return id ? `https://www.youtube.com/embed/${id}` : null; };
const link = (url: string) => (/^https?:\/\//i.test(url) ? url : 'https://' + url);
type Draft = { id?: string; content: string; imageUrl: string; youtubeUrl: string };

export default function Boards({ userRole, userData, manage }: { userRole: string | null; userData?: { uid?: string; name?: string } | null; manage: () => void }) {
  const boards = useBoards(), [board, setBoard] = useState<string | null>(null);
  const id = board ?? boards?.[0]?.id ?? (boards ? 'default' : null);
  const [posts, setPosts] = useState<BoardPost[] | null>(null), [open, setOpen] = useState<string | null>(null), [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false), [up, setUp] = useState(false), [old, setOld] = useState(oldPosts), [bring, setBring] = useState(false);
  const from = useRef(0);
  const me = userData?.uid, moderator = isConductor(userRole) || userRole === '게시판 관리자' || (userRole === '자유게시판 관리자' && id === 'default');

  useEffect(() => {
    setPosts(null); setOpen(null);
    if (!id) return;
    return onSnapshot(query(collection(db, 'board_posts'), where('boardId', '==', id)), s => setPosts(s.docs.map(d => ({ id: d.id, ...d.data() }) as BoardPost).sort((a, b) => b.createdAt - a.createdAt)), e => { console.error('board_posts', e); setPosts([]); });
  }, [id]);
  const post = posts?.find(p => p.id === open);

  const photo = async (f: File | undefined, done: (url: string) => void) => { if (!f) return; setUp(true); try { done(await uploadPhoto(f, 1600)); } catch (e) { say(e, '사진 올리기'); } finally { setUp(false); } };
  const save = async () => {
    if (!draft?.content.trim() || busy || !me) return;
    setBusy(true);
    const v = { content: draft.content.trim(), imageUrl: draft.imageUrl || null, youtubeUrl: draft.youtubeUrl.trim() || null };
    try {
      if (draft.id) await updateDoc(doc(db, 'board_posts', draft.id), v);
      else await addDoc(collection(db, 'board_posts'), { boardId: id, author: userData?.name || '이름 없음', authorUid: me, createdAt: Date.now(), ...v });
      setDraft(null);
    } catch (e) { say(e, '글 저장'); } finally { setBusy(false); }
  };
  const remove = async (p: BoardPost) => { if (!confirm('이 글을 지울까요? 댓글도 함께 지워지고 되돌릴 수 없습니다.')) return; try { await deleteDoc(doc(db, 'board_posts', p.id)); setOpen(null); } catch (e) { say(e, '글 지우기'); } };
  const move = async () => {
    if (!me || !id) return;
    setBusy(true);
    let left = old;
    try { for (const p of old) {
      let image = p.imageUrl || null;
      if (image?.startsWith('data:')) image = await uploadPhoto(new File([await (await fetch(image)).blob()], 'photo.jpg', { type: 'image/jpeg' }));
      await addDoc(collection(db, 'board_posts'), { boardId: id, author: userData?.name || p.author, authorUid: me, content: p.content, createdAt: p.createdAt || Date.now(), imageUrl: image, youtubeUrl: p.youtubeUrl || null });
      left = left.filter(x => x !== p); localStorage.setItem(OLD, JSON.stringify(left)); setOld(left); } setBring(false); }
    catch (e) { say(e, '글 옮기기'); } finally { setBusy(false); }
  };
  const tabs: [string, string][] = boards?.length ? boards.map(b => [b.id, b.name]) : [['default', '자유게시판']];

  if (!boards || !id) return <Page narrow title="게시판"><div className="card"><Loading /></div></Page>;
  if (post) return <div className="max-w-[860px] space-y-4">
    <button className="btn btn-t -ml-2" onClick={() => { setOpen(null); requestAnimationFrame(() => scrollTo(0, from.current)); }}><ArrowLeft />목록으로</button>
    <article className="card pad">
      <div className="flex items-center gap-3"><Avatar name={post.author} size={44} /><div className="flex-1 min-w-0"><b className="text-navy">{post.author}</b><div className="small">{postDate(post.createdAt)}</div></div>
        {post.authorUid === me && <button className="icon-btn" aria-label="글 고치기" onClick={() => setDraft({ id: post.id, content: post.content, imageUrl: post.imageUrl || '', youtubeUrl: post.youtubeUrl || '' })}><Pencil /></button>}
        {(post.authorUid === me || moderator) && <button className="icon-btn text-bad" aria-label="글 지우기" onClick={() => void remove(post)}><Trash2 /></button>}</div>
      <p className="mt-4 whitespace-pre-wrap text-[18px] leading-[1.7]">{post.content}</p>
      {post.imageUrl && <img src={post.imageUrl} alt="" className="mt-4 rounded-xl max-h-[70vh] mx-auto" />}
      {post.youtubeUrl && (tube(post.youtubeUrl) ? <iframe title="유튜브 영상" className="mt-4 w-full aspect-video rounded-xl" src={tube(post.youtubeUrl)!} allow="encrypted-media; picture-in-picture" allowFullScreen /> : <a className="btn btn-2 mt-4" href={link(post.youtubeUrl)} target="_blank" rel="noopener noreferrer"><Youtube />링크 열기<ExternalLink /></a>)}
    </article>
    <Comments post={post} me={me} name={userData?.name} moderator={moderator} photo={photo} up={up} />
    {draft && editor()}
  </div>;
  function editor() {
    return <Modal wide title={draft!.id ? '글 고치기' : '글쓰기'} close={() => { if (!draft!.content.trim() || confirm('쓰던 글을 닫을까요?')) setDraft(null); }} foot={<><button className="btn btn-2" onClick={() => setDraft(null)}>취소</button><button className="btn btn-1" disabled={busy || up || !draft!.content.trim()} onClick={save}>{busy ? '저장하는 중' : '올리기'}</button></>}>
      <div className="space-y-4"><label className="block"><span className="label">내용</span><textarea autoFocus className="field min-h-[200px]" value={draft!.content} placeholder="첫 줄이 제목으로 보입니다." onChange={e => setDraft({ ...draft!, content: e.target.value })} /></label>
        {draft!.imageUrl ? <div className="relative inline-block"><img src={draft!.imageUrl} alt="올릴 사진" className="max-h-52 rounded-xl" /><button className="icon-btn absolute top-1 right-1 bg-white" aria-label="사진 빼기" onClick={() => setDraft({ ...draft!, imageUrl: '' })}><X /></button></div>
          : <label className={`btn btn-2 cursor-pointer ${up ? 'opacity-50' : ''}`}>{up ? <Loader2 className="animate-spin" /> : <ImagePlus />}{up ? '올리는 중' : '사진 넣기'}<input type="file" accept="image/*" className="sr-only" disabled={up} onChange={e => { void photo(e.target.files?.[0], url => setDraft(d => d && { ...d, imageUrl: url })); e.target.value = ''; }} /></label>}
        <label className="block"><span className="label">유튜브 주소 (없으면 비워 두세요)</span><input className="field" inputMode="url" value={draft!.youtubeUrl} onChange={e => setDraft({ ...draft!, youtubeUrl: e.target.value })} /></label></div></Modal>;
  }
  return <Page narrow title="게시판" bar={tabs.length > 1 && <Seg label="게시판 고르기" items={tabs} value={id} set={setBoard} />} action={<>{isConductor(userRole) && <button className="btn btn-t text-sub max-lg:hidden" onClick={manage}><Settings />게시판 관리</button>}<button className="btn btn-1" onClick={() => setDraft({ content: '', imageUrl: '', youtubeUrl: '' })}><Pencil />글쓰기</button></>}>
    {old.length > 0 && <div className="bg-gold-soft border border-gold/40 rounded-2xl pad flex flex-wrap items-center gap-3"><p className="flex-1 min-w-[220px]"><b className="text-navy">다른 대원에게 보이지 않던 글 {old.length}개가 있어요.</b><br />예전 게시판의 글은 이 기기에만 저장돼 있었습니다.</p><button className="btn btn-1" onClick={() => setBring(true)}>확인하기</button></div>}
    <section className="card overflow-hidden">{!posts ? <Loading /> : posts.length ? <ul className="rows">{posts.map(p => { const [head, ...rest] = p.content.trim().split('\n'); return <li key={p.id}><button onClick={() => { from.current = scrollY; setOpen(p.id); scrollTo(0, 0); }} className="w-full text-left flex items-center gap-3 min-h-[84px] px-4 lg:px-6 py-3 hover:bg-gold-soft/60">
      <span className="flex-1 min-w-0"><b className="block text-[18px] font-semibold leading-snug line-clamp-2">{head}</b>{rest.join(' ').trim() && <span className="block text-sub truncate">{rest.join(' ')}</span>}<span className="small flex flex-wrap items-center gap-x-2">{p.author}<i className="w-px h-3.5 bg-line" />{postDate(p.createdAt)}{!!p.comments?.length && <><i className="w-px h-3.5 bg-line" /><span className="text-gold-ink font-semibold">댓글 {p.comments.length}</span></>}{(p.imageUrl || p.youtubeUrl) && <><i className="w-px h-3.5 bg-line" />{p.imageUrl ? '사진' : '영상'}</>}</span></span>
      <ChevronRight className="w-[22px] h-[22px] text-sub shrink-0" /></button></li>; })}</ul> : <Empty icon={<MessageSquare />} text="아직 등록된 글이 없습니다." />}</section>
    {draft && editor()}
    {bring && <Modal title="이 기기에만 있던 글" close={() => setBring(false)} foot={<><button className="btn btn-bad" disabled={busy} onClick={() => { if (confirm(`${old.length}개를 이 기기에서 지울까요? 되돌릴 수 없습니다.`)) { localStorage.removeItem(OLD); setOld([]); setBring(false); } }}>모두 지우기</button><button className="btn btn-1" disabled={busy} onClick={move}>게시판에 올리기</button></>}>
      <p>「{tabs.find(t => t[0] === id)?.[1]}」에 {userData?.name || '내'} 이름으로 올립니다. 올리면 모든 대원이 볼 수 있어요.</p><ul className="rows mt-3 card px-4">{old.map(p => <li key={p.id} className="py-3"><p className="line-clamp-2">{p.content}</p><span className="small">{postDate(p.createdAt || Date.now())}</span></li>)}</ul></Modal>}
  </Page>;
}

function Comments({ post, me, name, moderator, photo, up }: { post: BoardPost; me?: string; name?: string; moderator: boolean; photo: (f: File | undefined, done: (url: string) => void) => Promise<void>; up: boolean }) {
  const [text, setText] = useState(''), [img, setImg] = useState(''), [faces, setFaces] = useState(false), [busy, setBusy] = useState(false), input = useRef<HTMLTextAreaElement>(null);
  const list = post.comments ?? [], ref = doc(db, 'board_posts', post.id);
  const add = async () => {
    if ((!text.trim() && !img) || !me || busy) return;
    setBusy(true);
    const c: Comment = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), author: name || '이름 없음', authorUid: me, content: text.trim(), createdAt: Date.now(), ...(img ? { imageUrl: img } : {}) };
    try { await updateDoc(ref, { comments: arrayUnion(c) }); setText(''); setImg(''); setFaces(false); } catch (e) { say(e, '댓글 올리기'); } finally { setBusy(false); }
  };
  const del = async (c: Comment) => { if (!confirm('이 댓글을 지울까요?')) return; try { await updateDoc(ref, { comments: arrayRemove(c) }); } catch (e) { say(e, '댓글 지우기'); } };
  return <section className="card pad"><h2 className="h2">댓글 {list.length > 0 && <span className="text-gold-ink">{list.length}</span>}</h2>
    {list.length > 0 && <ul className="rows mt-2">{list.map(c => <li key={c.id} className="py-3 flex gap-3"><Avatar name={c.author} size={38} /><div className="flex-1 min-w-0"><b className="text-navy">{c.author}</b> <span className="small">{postDate(c.createdAt)}</span><p className="whitespace-pre-wrap">{c.content}</p>{c.imageUrl && <img src={c.imageUrl} alt="" className="mt-2 rounded-xl max-h-72" />}</div>{(c.authorUid === me || moderator) && <button className="icon-btn text-bad -mr-2" aria-label="댓글 지우기" onClick={() => void del(c)}><Trash2 /></button>}</li>)}</ul>}
    <div className="mt-4 space-y-3"><textarea ref={input} aria-label="댓글" className="field min-h-[84px]" placeholder="댓글을 적어 주세요" value={text} onChange={e => setText(e.target.value)} />
      {img && <div className="relative inline-block"><img src={img} alt="올릴 사진" className="max-h-36 rounded-xl" /><button className="icon-btn absolute top-1 right-1 bg-white" aria-label="사진 빼기" onClick={() => setImg('')}><X /></button></div>}
      {faces && <div className="grid grid-cols-6 sm:grid-cols-9 gap-1 bg-cream rounded-xl p-2">{EMOJI.map(e => <button key={e} className="h-12 text-[26px] rounded-lg hover:bg-white" onClick={() => { setText(t => t + e); input.current?.focus(); }}>{e}</button>)}</div>}
      <div className="flex items-center gap-1"><button className="icon-btn" aria-label="그림 글자" aria-expanded={faces} onClick={() => setFaces(v => !v)}><Smile /></button><label className="icon-btn cursor-pointer" title="사진 넣기">{up ? <Loader2 className="animate-spin" /> : <ImagePlus />}<span className="sr-only">사진 넣기</span><input type="file" accept="image/*" className="sr-only" disabled={up} onChange={e => { void photo(e.target.files?.[0], setImg); e.target.value = ''; }} /></label><button className="btn btn-1 ml-auto" disabled={busy || up || (!text.trim() && !img)} onClick={() => void add()}>댓글 올리기</button></div></div>
  </section>;
}
