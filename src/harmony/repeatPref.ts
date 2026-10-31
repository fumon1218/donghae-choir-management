// 반복 설정(끔 / 전체 / 한 곡)을 플레이어와 악보 연습 화면이 함께 씁니다. 기기에 기억됩니다.
export type RepeatMode = 'off' | 'all' | 'one';

const KEY = 'harmony_repeat_v1';
const EVT = 'harmony-repeat-change';

export function loadRepeat(): RepeatMode {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'off' || v === 'one' || v === 'all' ? v : 'all';
  } catch { return 'all'; }
}

export function saveRepeat(v: RepeatMode) {
  try { localStorage.setItem(KEY, v); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent<RepeatMode>(EVT, { detail: v }));
}

/** called when the other screen changes the setting */
export function onRepeatChange(f: (v: RepeatMode) => void): () => void {
  const h = (e: Event) => f((e as CustomEvent<RepeatMode>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
}
