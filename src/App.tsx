import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import { isConductor } from './lib/people';
import { useSettings } from './lib/live';
import type { MenuConfig } from './lib/nav';
import Frame from './components/Frame';
import Dashboard from './components/Dashboard';
import Login from './components/Login';
import Join from './components/Join';
import { Loading } from './components/ui';
import type { PracticeTarget } from './components/HymnPractice';
// 처음 열 때 필요한 것만 먼저 받는다
const Hymns = lazy(() => import('./components/Hymns')), OpeningHymns = lazy(() => import('./components/OpeningHymns')), Schedule = lazy(() => import('./components/Schedule'));
const Boards = lazy(() => import('./components/Boards')), People = lazy(() => import('./components/People')), Members = lazy(() => import('./components/Members')), BackupCard = lazy(() => import('./components/BackupCard'));
const HymnPractice = lazy(() => import('./components/HymnPractice')), EmbedPage = lazy(() => import('./components/EmbedPage')), BoardManager = lazy(() => import('./components/BoardManager')), Account = lazy(() => import('./components/Account'));

interface Me { uid: string; name: string; imageUrl: string; part?: string; role?: string }
/** 최고 관리자 이메일의 SHA-256. 저장소가 공개라서 주소를 적지 않는다. 실제 권한은 firestore.rules가 정한다. */
const OWNER = '65bf0acc47ec0c42df3c9fe4e3ed9e8fd8c45dbac63d1f9e647f78abcb004d31';
const isOwner = async (email: string | null) => {
  if (!email || !crypto.subtle) return false;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase()));
  return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join('') === OWNER;
};

export default function App() {
  const [user, setUser] = useState<User | null>(null), [me, setMe] = useState<Me | null>(null), [role, setRole] = useState<string | null>(null), [ready, setReady] = useState(false), [late, setLate] = useState(false), [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 5000);
    let stop: (() => void) | undefined, turn = 0;
    const end = onAuthStateChanged(auth, u => {
      stop?.(); stop = undefined; const mine = ++turn;
      setUser(u); setWaiting(false);
      if (!u) { setMe(null); setRole(null); setReady(true); clearTimeout(timer); return; }
      setReady(false);
      const owner = isOwner(u.email).catch(() => false);
      stop = onSnapshot(doc(db, 'users', u.uid), async s => {
        const d = s.data() ?? {}, saved = d.role || '대기권한', now = saved === '대기권한' && await owner ? '지휘자' : saved;
        if (mine !== turn) return;
        setMe({ uid: u.uid, name: d.name || u.displayName || '', imageUrl: d.imageUrl || d.photoURL || u.photoURL || '', part: d.part });
        setRole(now); setReady(true); clearTimeout(timer);
      }, e => { console.error('내 정보', e); if (mine !== turn) return; setMe({ uid: u.uid, name: u.displayName || '', imageUrl: '' }); setRole('대기권한'); setReady(true); clearTimeout(timer); });
    });
    return () => { clearTimeout(timer); end(); stop?.(); };
  }, []);
  const pending = !!user && ready && role === '대기권한';
  useEffect(() => { if (!pending || !user) return; return onSnapshot(query(collection(db, 'join_requests'), where('uid', '==', user.uid), where('status', '==', 'pending')), s => setWaiting(!s.empty), e => console.error('가입 신청', e)); }, [pending, user]);
  const out = () => { void signOut(auth).catch(e => console.error(e)); };

  if (!ready) return <div className="min-h-dvh flex flex-col items-center justify-center"><Loading />{late && <p className="text-sub">연결하고 있습니다. 잠시만 기다려 주세요.</p>}</div>;
  if (!user) return <Login />;
  if (pending) return <Join key={user.uid + (me?.name ?? '')} user={user} name={me?.name} waiting={waiting} joined={() => setWaiting(true)} out={out} />;
  return <Inside key={user.uid} me={me!} role={role!} out={out} />;
}

/** 자료가 그려지며 길이가 바뀌는 동안 보던 자리를 지킨다. 손을 대면 바로 그만둔다 */
function restore(y: number) {
  const end = Date.now() + 700; let on = true;
  const stop = () => { on = false; };
  addEventListener('touchstart', stop, { once: true, passive: true }); addEventListener('wheel', stop, { once: true, passive: true });
  const f = () => { if (!on) return; scrollTo(0, y); if (Date.now() < end) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}
function Inside({ me, role, out }: { me: Me; role: string; out: () => void }) {
  const [tab, setTab] = useState('dashboard'), [target, setTarget] = useState<PracticeTarget | null>(null), [manage, setManage] = useState(false), [profile, setProfile] = useState(false);
  const { data: config } = useSettings<MenuConfig>('menu_config');
  // 휴대폰의 「뒤로」가 앱을 닫지 않고 앞 화면으로 가게 한다
  // 새로 연 화면은 맨 위에서, 「뒤로」 간 화면은 보던 자리에서
  const seen = useRef<Record<string, number>>({}), here = useRef(tab); here.current = tab;
  const go = (t: string) => { seen.current[tab] = scrollY; if (t !== tab) history.pushState({ tab: t }, ''); setTarget(null); setTab(t); scrollTo(0, 0); };
  useEffect(() => { history.scrollRestoration = 'manual'; history.replaceState({ tab: 'dashboard' }, ''); const back = (e: PopStateEvent) => { const t = e.state?.tab ?? 'dashboard'; seen.current[here.current] = scrollY; setTarget(null); setTab(t); restore(seen.current[t] ?? 0); }; addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  const practice = (book: string, n: number) => { go('mp3-player'); setTarget({ book, n }); };
  const lead = isConductor(role);
  const view = () => {
    switch (tab) {
      case 'hymns': return <Hymns userRole={role} practice={practice} />;
      case 'opening-hymns': return <OpeningHymns userRole={role} />;
      case 'schedule': return <Schedule userRole={role} />;
      case 'mp3-player': return <HymnPractice userRole={role} target={target} onExit={() => go('dashboard')} />;
      case 'bible-memory': return <EmbedPage title="암송수첩" url="https://fumon1218.github.io/bible-memory-app/" />;
      case 'boards': return <Boards userRole={role} userData={me} manage={() => setManage(true)} />;
      case 'member-status': return <People />;
      case 'members': if (lead) return <Members me={me.uid} />; break;
      case 'backup': if (lead) return <BackupCard />; break;
    }
    return <Dashboard userRole={role} userData={me} go={go} practice={practice} />;
  };
  return <><Frame tab={tab} go={go} role={role} me={me} config={config} profile={() => setProfile(true)} out={out} manage={() => setManage(true)}><Suspense fallback={<Loading />}>{view()}</Suspense></Frame>
    <Suspense fallback={null}>{manage && <BoardManager onClose={() => setManage(false)} />}{profile && <Account me={me} close={() => setProfile(false)} out={out} />}</Suspense></>;
}
