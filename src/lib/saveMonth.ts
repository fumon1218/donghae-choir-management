import { doc, runTransaction } from 'firebase/firestore';
import { db } from './firebase';
import { replaceMonth, type Dated, type YM } from './dates';
/** 서버의 지금 목록을 다시 읽어 이 달만 바꾼다. 두 사람이 함께 고쳐도 다른 달이 지워지지 않는다. */
export const saveMonth = <T extends Dated>(id: 'hymns_data' | 'opening_hymns', ym: YM, edited: T[]) => runTransaction(db, async tx => {
  const ref = doc(db, 'settings', id), snap = await tx.get(ref), now = snap.exists() ? snap.data().list : [];
  tx.set(ref, { list: replaceMonth<T>(Array.isArray(now) ? now : [], ym, edited) });
});
