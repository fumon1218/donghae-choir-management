import { useState, type FormEvent } from 'react';
import { Clock, LogOut } from 'lucide-react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import { PARTS } from '../lib/people';
import logo from '../assets/logo.jpg';
import { say } from './ui';
/** 로그인은 했지만 아직 승인되지 않은 사람이 보는 화면 */
export default function Join({ user, name: first, waiting, joined, out }: { user: User; name?: string; waiting: boolean; joined: () => void; out: () => void }) {
  const [name, setName] = useState(first && first !== '이름 없음' ? first : ''), [part, setPart] = useState(''), [busy, setBusy] = useState(false);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!part) { alert('파트를 골라 주세요.'); return; }
    setBusy(true);
    try { await addDoc(collection(db, 'join_requests'), { uid: user.uid, email: user.email?.endsWith('@easy.donghae.church') ? '간편 가입 (이름+숫자)' : user.email || '', name: name.trim(), part, status: 'pending', createdAt: serverTimestamp() }); joined(); }
    catch (x) { say(x, '가입 신청'); } finally { setBusy(false); }
  };
  return <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-8"><img src={logo} alt="" className="w-[118px] h-[100px] object-contain mix-blend-multiply" />
    <div className="card w-full max-w-[440px] p-5 sm:p-7 mt-5">{waiting ? <div className="text-center space-y-3 py-3"><Clock className="w-11 h-11 text-gold mx-auto" strokeWidth={1.6} /><h1 className="h1">승인을 기다리고 있습니다</h1><p>{first ? `${first} 님, 환영합니다.` : '환영합니다.'}<br />지휘자님이 승인하면 이 화면이 바로 바뀝니다.</p></div>
      : <form className="space-y-5" onSubmit={send}><div><h1 className="h1">찬양대 가입 신청</h1><p className="text-sub mt-1">지휘자님이 확인하고 승인합니다.</p></div>
        <div><label className="label" htmlFor="jn">성함</label><input id="jn" required className="field" value={name} onChange={e => setName(e.target.value)} /></div>
        <fieldset><legend className="label">파트</legend><div className="grid grid-cols-2 gap-2.5">{PARTS.map(p => <button key={p.id} type="button" aria-pressed={part === p.id} onClick={() => setPart(p.id)} className={`min-h-[56px] rounded-xl border text-[18px] font-semibold ${part === p.id ? 'bg-navy border-navy text-white' : 'bg-white border-[#CFC8B8]'} last:col-span-2`}>{p.label}</button>)}</div></fieldset>
        <button className="btn btn-1 w-full min-h-[56px]" disabled={busy}>{busy ? '보내는 중' : '가입 신청하기'}</button></form>}
      <button className="btn btn-t text-sub font-medium w-full mt-3" onClick={out}><LogOut />로그아웃</button></div></main>;
}
