import { useEffect, useState } from 'react';
import { ChevronRight, CopyX, Loader2, Settings2, Trash2, TriangleAlert, UserPlus, Users } from 'lucide-react';
import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PARTS, partOf } from '../lib/people';
import { normName } from '../lib/dedupe';
import { uploadPhoto } from '../lib/photo';
import { usePeople, useSettings, type Person } from '../lib/live';
import { Avatar, Empty, Loading, Modal, Page, say } from './ui';
import { Find, PartChips, roleTag, useFilter } from './People';
import DuplicateMembers from './DuplicateMembers';

const ROLES = ['대장', '지휘자', '파트장', '메인반주', '부반주', '게시판 관리자', '자유게시판 관리자', '시작찬송 관리자', '총무', '서기'];
interface Request { id: string; uid?: string; name: string; part: string; email?: string; imageUrl?: string }

export default function Members({ me }: { me?: string }) {
  const { people, loading } = usePeople(), f = useFilter(people), saved = useSettings<{ list?: string[] }>('roles'), roles = saved.data?.list ?? ROLES;
  const [asks, setAsks] = useState<Request[]>([]), [sel, setSel] = useState<Person | null>(null), [roleOpen, setRoleOpen] = useState(false), [dup, setDup] = useState(false), [busy, setBusy] = useState(''), [fresh, setFresh] = useState('');
  useEffect(() => onSnapshot(query(collection(db, 'join_requests'), where('status', '==', 'pending')), s => setAsks(s.docs.map(d => ({ id: d.id, ...d.data() }) as Request)), e => console.error('join_requests', e)), []);

  const approve = async (r: Request) => {
    const same = people.filter(p => normName(p.name) === normName(r.name));
    if (same.length && !confirm(`「${r.name}」 이름의 대원이 이미 있습니다 (${same.map(p => partOf(p.part).label).join(', ')}).\n같은 분이 다시 가입한 것이면 승인한 뒤 「중복 정리」에서 하나로 합쳐 주세요.\n\n승인할까요?`)) return;
    setBusy(r.id);
    try {
      const b = writeBatch(db);
      if (r.uid) b.set(doc(db, 'users', r.uid), { role: '일반대원', part: r.part, name: r.name, email: r.email || '', imageUrl: r.imageUrl || '', approvedAt: Date.now() }, { merge: true });
      b.update(doc(db, 'join_requests', r.id), { status: 'approved' });
      await b.commit();
    } catch (e) { say(e, '가입 승인'); } finally { setBusy(''); }
  };
  const refuse = async (r: Request) => { if (!confirm(`${r.name} 님의 가입 신청을 거절할까요?`)) return; try { await deleteDoc(doc(db, 'join_requests', r.id)); } catch (e) { say(e, '거절'); } };
  const saveRoles = async (list: string[]) => { try { await setDoc(doc(db, 'settings', 'roles'), { list }, { merge: true }); setFresh(''); } catch (e) { say(e, '직분 저장'); } };

  return <Page inline title="인원 관리" action={<><button className="btn btn-2" onClick={() => setRoleOpen(true)}><Settings2 />직분 설정</button><button className="btn btn-2" onClick={() => setDup(true)}><CopyX />중복 정리</button></>}>
    {asks.length > 0 && <section className="rounded-2xl border border-gold/50 bg-gold-soft overflow-hidden"><h2 className="h2 flex items-center gap-2.5 px-4 lg:px-6 py-3.5"><UserPlus className="w-[22px] h-[22px] text-gold-ink" />가입 대기 {asks.length}명</h2>
      <ul className="rows bg-white border-t border-gold/40">{asks.map(r => { const same = people.some(p => normName(p.name) === normName(r.name)); return <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 lg:px-6 py-3"><Avatar name={r.name} part={r.part} /><div className="flex-1 min-w-[130px]"><b className="text-[18px]">{r.name}</b><div className="small">{partOf(r.part).label}</div>{same && <div className="small text-bad flex items-center gap-1"><TriangleAlert className="w-4 h-4" />같은 이름의 대원이 있어요</div>}</div>
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1"><button className="btn btn-bad" disabled={!!busy} onClick={() => void refuse(r)}>거절</button><button className="btn btn-1" disabled={!!busy} onClick={() => void approve(r)}>{busy === r.id ? '승인하는 중' : '승인'}</button></div></li>; })}</ul></section>}
    <div className="sticky z-20 top-[calc(60px+env(safe-area-inset-top))] lg:top-0 bg-cream -mx-4 px-4 lg:mx-0 lg:px-0 py-2 space-y-2.5"><Find q={f.q} set={f.setQ} /><PartChips people={people} value={f.part} set={f.setPart} /></div>
    <section className="card overflow-hidden">{loading ? <Loading /> : f.list.length ? <ul className="rows">{f.list.map(m => <li key={m.id}><button onClick={() => setSel(m)} className="w-full text-left flex items-center gap-3 min-h-[76px] px-4 lg:px-6 py-2 hover:bg-gold-soft/60"><Avatar name={m.name} url={m.imageUrl} part={m.part} /><span className="flex-1 min-w-0"><span className="flex flex-wrap items-center gap-2"><b className="text-[18px] font-semibold">{m.name}</b>{roleTag(m.role)}{m.id === me && <span className="small">나</span>}</span><span className="small">{partOf(m.part).label}</span></span><ChevronRight className="w-[22px] h-[22px] text-sub" /></button></li>)}</ul> : <Empty icon={<Users />} text={people.length ? '검색한 이름의 대원이 없습니다.' : '등록된 대원이 없습니다.'} />}</section>
    {sel && <EditPerson person={people.find(p => p.id === sel.id) ?? sel} roles={roles} self={sel.id === me} close={() => setSel(null)} />}
    {dup && <DuplicateMembers selfId={me} onClose={() => setDup(false)} />}
    {roleOpen && <Modal title="직분 설정" close={() => setRoleOpen(false)}><form className="flex gap-2 mb-4" onSubmit={e => { e.preventDefault(); const v = fresh.trim(); if (!v) return; if (roles.includes(v)) { alert('이미 있는 직분입니다.'); return; } void saveRoles([...roles, v]); }}><input aria-label="새 직분" className="field" placeholder="새 직분 이름" value={fresh} onChange={e => setFresh(e.target.value)} /><button className="btn btn-1">추가</button></form>
      <ul className="rows card px-4">{roles.map(r => <li key={r} className="flex items-center justify-between min-h-[56px]"><span>{r}</span>{r !== '지휘자' && r !== '대장' && <button className="icon-btn text-bad -mr-2" aria-label={`${r} 지우기`} onClick={() => { const n = people.filter(p => p.role === r).length; if (confirm(`「${r}」 직분을 목록에서 지울까요?${n ? `\n지금 이 직분인 대원 ${n}명의 직분은 그대로 남습니다.` : ''}`)) void saveRoles(roles.filter(x => x !== r)); }}><Trash2 /></button>}</li>)}</ul>
      <p className="small mt-3">이름이 「관리자」로 끝나는 직분은 공지와 연습 일정을 고칠 수 있습니다.</p></Modal>}
  </Page>;
}

function EditPerson({ person, roles, self, close }: { person: Person; roles: string[]; self: boolean; close: () => void }) {
  const [name, setName] = useState(person.name), [part, setPart] = useState<string>(person.part), [role, setRole] = useState(person.role ?? '일반대원'), [img, setImg] = useState(person.imageUrl ?? ''), [busy, setBusy] = useState(false), [up, setUp] = useState(false);
  const save = async () => {
    if (!name.trim()) { alert('이름을 적어 주세요.'); return; }
    if (self && role !== person.role && !confirm('내 직분을 바꾸면 인원 관리를 못 하게 될 수 있습니다. 바꿀까요?')) return;
    setBusy(true);
    try { await updateDoc(doc(db, 'users', person.id), { name: name.trim(), displayName: name.trim(), part, role, imageUrl: img }); close(); } catch (e) { say(e, '대원 정보 저장'); } finally { setBusy(false); }
  };
  const remove = async () => { if (!confirm(`${person.name} 대원을 명단에서 지울까요?\n로그인 계정은 남아 있어서, 다시 들어오면 가입 신청부터 하게 됩니다.`)) return; try { await deleteDoc(doc(db, 'users', person.id)); close(); } catch (e) { say(e, '대원 지우기'); } };
  return <Modal title="대원 정보" close={close} foot={<><button className="btn btn-2" onClick={close}>취소</button><button className="btn btn-1" disabled={busy || up} onClick={save}>저장하기</button></>}>
    <div className="space-y-4"><PhotoField name={name} part={part} url={img} set={setImg} up={up} setUp={setUp} />
      <label className="block"><span className="label">이름</span><input className="field" value={name} maxLength={20} onChange={e => setName(e.target.value)} /></label>
      <label className="block"><span className="label">파트</span><select className="field" value={part} onChange={e => setPart(e.target.value)}>{PARTS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
      <label className="block"><span className="label">직분</span><select className="field" value={role} onChange={e => setRole(e.target.value)}>{[...new Set(['일반대원', ...roles, role])].map(r => <option key={r}>{r}</option>)}</select></label>
      {!self && <button className="btn btn-bad w-full" onClick={() => void remove()}><Trash2 />명단에서 지우기</button>}</div></Modal>;
}
export function PhotoField({ name, part, url, set, up, setUp }: { name: string; part?: string; url: string; set: (v: string) => void; up: boolean; setUp: (v: boolean) => void }) {
  const pick = async (file?: File) => { if (!file) return; setUp(true); try { set(await uploadPhoto(file, 480)); } catch (e) { say(e, '사진 올리기'); } finally { setUp(false); } };
  return <div className="flex items-center gap-4"><Avatar name={name} url={url} part={part} size={76} /><div className="flex flex-wrap gap-2"><label className={`btn btn-2 cursor-pointer ${up ? 'opacity-50' : ''}`}>{up && <Loader2 className="animate-spin" />}{up ? '올리는 중' : url ? '사진 바꾸기' : '사진 넣기'}<input type="file" accept="image/*" className="sr-only" disabled={up} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>{url && <button className="btn btn-t" onClick={() => set('')}>사진 빼기</button>}</div></div>;
}
