import { useState, type FormEvent } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { browserLocalPersistence, createUserWithEmailAndPassword, setPersistence, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import logo from '../assets/logo.jpg';
import { APP_VERSION } from '../version';
import { Seg } from './ui';
type Mode = 'in' | 'new';
const slow = <T,>(p: Promise<T>, ms = 10000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(Object.assign(new Error('slow'), { code: 'slow' })), ms))]);
/** 이름과 숫자 네 자리를 로그인 계정으로 바꾼다. 이미 쓰고 있는 계정이 있으므로 형식을 바꾸면 안 된다. */
const easy = (name: string, pin: string) => ({ email: `${name.trim().replace(/\s/g, '')}_${pin}@easy.donghae.church`.toLowerCase(), pass: `${pin}0000` });

async function makeUser(uid: string, email: string | null, name: string | null, photoURL: string | null) {
  try {
    const ref = doc(db, 'users', uid);
    if (!(await slow(getDoc(ref), 6000)).exists()) await slow(setDoc(ref, { name: name || '이름 없음', email: email || '', photoURL: photoURL || '', role: '대기권한', createdAt: new Date() }), 6000);
  } catch (e) { console.warn('회원 문서 만들기를 미룸', e); }
}
export default function Login() {
  const [mode, setMode] = useState<Mode>('in'), [name, setName] = useState(''), [pin, setPin] = useState(''), [again, setAgain] = useState('');
  const [more, setMore] = useState(false), [id, setId] = useState(''), [pass, setPass] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const run = async (what: () => Promise<void>, wrong: string, taken: string) => {
    setBusy(true); setErr('');
    try { await setPersistence(auth, browserLocalPersistence); await what(); }
    catch (e) {
      const c = (e as { code?: string }).code ?? '';
      console.error('login', c || e);
      setErr(['auth/invalid-credential', 'auth/user-not-found', 'auth/wrong-password', 'auth/invalid-email', 'auth/invalid-login-credentials'].includes(c) ? wrong
        : c === 'auth/email-already-in-use' ? taken : c === 'auth/weak-password' ? '비밀번호는 여섯 글자 이상이어야 합니다.'
        : c === 'auth/too-many-requests' ? '여러 번 틀려서 잠시 막혔습니다. 몇 분 뒤에 다시 해 주세요.'
        : c === 'slow' || c === 'auth/network-request-failed' ? '인터넷 연결이 느립니다. 잠시 뒤 다시 해 주세요.'
        : c.startsWith('auth/popup') || c === 'auth/cancelled-popup-request' ? '구글 로그인 창이 닫혔거나 막혔습니다. 팝업을 허용하거나 이름으로 로그인해 주세요.' : '로그인하지 못했습니다. 잠시 뒤 다시 해 주세요.');
    } finally { setBusy(false); }
  };
  const byName = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('성함을 적어 주세요.');
    if (!/^\d{4}$/.test(pin)) return setErr('숫자 네 자리를 적어 주세요.');
    const a = easy(name, pin);
    if (mode === 'in') return void run(async () => { await slow(signInWithEmailAndPassword(auth, a.email, a.pass)); }, '성함이나 숫자가 맞지 않습니다. 가입할 때 정한 숫자 네 자리인지 확인해 주세요. 숫자를 잊으셨으면 지휘자님께 말씀해 주세요.', '');
    if (pin !== again) return setErr('숫자 네 자리가 서로 다릅니다. 다시 적어 주세요.');
    void run(async () => { const r = await slow(createUserWithEmailAndPassword(auth, a.email, a.pass)); await makeUser(r.user.uid, r.user.email, name.trim(), null); }, '', '이미 가입하셨습니다. 위에서 「로그인」을 눌러 들어오세요.');
  };
  const byId = (e: FormEvent) => {
    e.preventDefault();
    const mail = (id.includes('@') ? id : `${id}@donghae.church`).trim().toLowerCase();
    if (mode === 'in') return void run(async () => { await slow(signInWithEmailAndPassword(auth, mail, pass)); }, '아이디나 비밀번호가 맞지 않습니다.', '');
    if (!name.trim()) return setErr('위 칸에 성함을 먼저 적어 주세요.');
    void run(async () => { const r = await slow(createUserWithEmailAndPassword(auth, mail, pass)); await makeUser(r.user.uid, r.user.email, name.trim(), null); }, '쓸 수 없는 아이디입니다. 영문과 숫자로 적어 주세요.', '이미 있는 아이디입니다.');
  };
  const google = () => void run(async () => { const r = await signInWithPopup(auth, googleProvider); await makeUser(r.user.uid, r.user.email, r.user.displayName, r.user.photoURL); }, '구글 로그인을 하지 못했습니다.', '');
  const pinField = (label: string, v: string, set: (s: string) => void, id: string) => <div><label className="label" htmlFor={id}>{label}</label><input id={id} type="password" inputMode="numeric" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} maxLength={4} className="field text-center tracking-[.6em] text-[22px] font-bold" value={v} onChange={e => set(e.target.value.replace(/\D/g, ''))} /></div>;
  return <main className="min-h-dvh flex flex-col items-center justify-center px-4 py-8">
    <img src={logo} alt="" className="w-[132px] h-[112px] object-contain mix-blend-multiply" /><h1 className="h1 mt-3">동해교회 찬양대</h1>
    <div className="card w-full max-w-[440px] p-5 sm:p-7 mt-6 space-y-5">
      <Seg<Mode> label="로그인 또는 가입" items={[['in', '로그인'], ['new', '처음이에요']]} value={mode} set={m => { setMode(m); setErr(''); setAgain(''); }} />
      <form className="space-y-4" onSubmit={byName}>
        <div><label className="label" htmlFor="nm">성함</label><input id="nm" autoComplete="name" className="field" value={name} onChange={e => setName(e.target.value)} /></div>
        {pinField(mode === 'in' ? '숫자 네 자리' : '앞으로 쓸 숫자 네 자리', pin, setPin, 'pin')}
        {mode === 'new' && pinField('숫자 네 자리 한 번 더', again, setAgain, 'pin2')}
        {err && <p role="alert" className="rounded-xl bg-bad/[.07] text-bad font-semibold p-3.5">{err}</p>}
        <button className="btn btn-1 w-full min-h-[56px]" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{mode === 'in' ? '로그인' : '가입 신청하기'}</button>
        <p className="small text-center">{mode === 'in' ? '전에 가입하셨으면 같은 성함과 숫자로 들어오세요.' : '전에 가입한 적이 있으면 새로 가입하지 말고 「로그인」을 눌러 주세요.'}</p>
      </form>
      <button className="btn btn-t w-full text-sub font-medium border-t border-line rounded-none pt-3" aria-expanded={more} onClick={() => setMore(v => !v)}>다른 방법으로 {mode === 'in' ? '로그인' : '가입'}<ChevronDown className={more ? 'rotate-180' : ''} /></button>
      {more && <div className="space-y-4"><button className="btn btn-2 w-full min-h-[54px]" disabled={busy} onClick={google}>Google 계정으로 {mode === 'in' ? '로그인' : '가입'}</button>
        <form className="space-y-3" onSubmit={byId}><div><label className="label" htmlFor="uid">아이디</label><input id="uid" required autoCapitalize="none" autoComplete="username" className="field" value={id} onChange={e => setId(e.target.value)} /></div><div><label className="label" htmlFor="pw">비밀번호</label><input id="pw" required type="password" autoComplete={mode === 'in' ? 'current-password' : 'new-password'} className="field" value={pass} onChange={e => setPass(e.target.value)} /></div><button className="btn btn-2 w-full" disabled={busy}>아이디로 {mode === 'in' ? '로그인' : '가입 신청'}</button></form></div>}
    </div><p className="small mt-5">{APP_VERSION}</p></main>;
}
