import { useState } from 'react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { Modal, say } from './ui';
import { PhotoField } from './Members';
interface Me { uid?: string; name?: string; part?: string; imageUrl?: string }
/** 내 프로필: 이름, 사진, 탈퇴 */
export default function Account({ me, close, out }: { me: Me; close: () => void; out: () => void }) {
  const [name, setName] = useState(me.name ?? ''), [img, setImg] = useState(me.imageUrl ?? ''), [up, setUp] = useState(false), [busy, setBusy] = useState(false);
  const save = async () => {
    if (!me.uid || !name.trim()) return;
    setBusy(true);
    try { await updateDoc(doc(db, 'users', me.uid), { name: name.trim(), imageUrl: img }); close(); } catch (e) { say(e, '프로필 저장'); } finally { setBusy(false); }
  };
  const leave = async () => {
    if (!me.uid || !confirm('정말 탈퇴할까요?\n내 정보가 바로 지워지고 되돌릴 수 없습니다.')) return;
    if (prompt("탈퇴하려면 '탈퇴'라고 적어 주세요.")?.trim() !== '탈퇴') return;
    try { await deleteDoc(doc(db, 'users', me.uid)); await auth.currentUser?.delete(); alert('탈퇴했습니다. 그동안 함께해 주셔서 감사합니다.'); out(); }
    catch (e) { if ((e as { code?: string }).code === 'auth/requires-recent-login') { alert('명단에서는 지워졌습니다. 로그인 계정까지 지우려면 다시 로그인한 뒤 바로 탈퇴해 주세요.'); out(); } else say(e, '탈퇴'); }
  };
  return <Modal title="내 프로필" close={close} foot={<><button className="btn btn-2" onClick={close}>취소</button><button className="btn btn-1" disabled={busy || up || !name.trim()} onClick={save}>저장하기</button></>}>
    <div className="space-y-5"><PhotoField name={name} part={me.part} url={img} set={setImg} up={up} setUp={setUp} /><label className="block"><span className="label">이름</span><input className="field" maxLength={20} value={name} onChange={e => setName(e.target.value)} /></label>
      <button className="btn btn-t text-sub font-medium mx-auto flex" onClick={() => void leave()}>회원 탈퇴</button></div></Modal>;
}
