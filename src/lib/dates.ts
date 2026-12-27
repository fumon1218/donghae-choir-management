// 찬송 목록의 날짜 계산. 달만 보면 해가 바뀔 때 지난해 곡과 섞이므로 언제나 연도까지 함께 본다.
export interface Dated { month: number | string; date?: string }
export interface YM { y: number; m: number }

/** 연도 없이 저장된 옛 자료(예: "03-15")는 앱을 처음 쓴 2026년 것으로 본다. */
const FIRST_YEAR = 2026;
const pad = (n: number) => String(n).padStart(2, '0');

export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const thisMonth = (now = new Date()): YM => ({ y: now.getFullYear(), m: now.getMonth() + 1 });
export const shiftYM = ({ y, m }: YM, by: number): YM => { const d = new Date(y, m - 1 + by, 1); return { y: d.getFullYear(), m: d.getMonth() + 1 }; };
export const sameYM = (a: YM, b: YM) => a.y === b.y && a.m === b.m;
export const labelYM = (a: YM, now = new Date()) => (a.y === now.getFullYear() ? `${a.m}월` : `${a.y}년 ${a.m}월`);

export function parseDate(date: string | undefined): Date | null {
  const p = String(date ?? '').split('-').map(Number);
  if (p.some(n => !Number.isFinite(n) || n <= 0)) return null;
  if (p.length === 3) return new Date(p[0], p[1] - 1, p[2]);
  if (p.length === 2) return new Date(FIRST_YEAR, p[0] - 1, p[1]);
  return null;
}
export function monthOf(h: Dated): YM {
  const d = parseDate(h.date);
  return d ? { y: d.getFullYear(), m: d.getMonth() + 1 } : { y: FIRST_YEAR, m: Number(h.month) };
}
const order = (a: Dated, b: Dated) => {
  const x = monthOf(a), y = monthOf(b);
  return x.y - y.y || x.m - y.m || (parseDate(a.date)?.getTime() ?? 0) - (parseDate(b.date)?.getTime() ?? 0);
};
export const inMonth = <T extends Dated>(list: T[], ym: YM): T[] =>
  (Array.isArray(list) ? list : []).filter(h => sameYM(monthOf(h), ym)).sort(order);

/** 한 달치를 고친 것으로 바꾼다. 다른 달은 그대로 두고, 날짜를 옮긴 곡은 그 달로 보낸다. */
export function replaceMonth<T extends Dated>(all: T[], ym: YM, edited: T[]): T[] {
  const rest = (Array.isArray(all) ? all : []).filter(h => !sameYM(monthOf(h), ym));
  const next = edited.map(h => ({ ...h, month: parseDate(h.date) ? monthOf(h).m : ym.m }));
  // Firestore는 undefined를 저장할 수 없다
  return (JSON.parse(JSON.stringify([...rest, ...next])) as T[]).sort(order);
}

/** 그 달에서 아직 쓰지 않은 첫 요일(0=일 … 6=토) */
export function freeDay(ym: YM, weekday: number, used: Iterable<string | undefined>): string {
  const taken = new Set(used), d = new Date(ym.y, ym.m - 1, 1);
  while (d.getDay() !== weekday) d.setDate(d.getDate() + 1);
  const first = ymd(d);
  for (; d.getMonth() === ym.m - 1; d.setDate(d.getDate() + 7)) if (!taken.has(ymd(d))) return ymd(d);
  return first;
}

/** 오늘 이후 가장 가까운 곡. 달이 바뀌는 주에도 다음 달 첫 주를 찾는다. */
export function nextOne<T extends Dated>(list: T[], now = new Date()): { item: T; date: Date; days: number } | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let best: { item: T; date: Date; days: number } | null = null;
  for (const item of Array.isArray(list) ? list : []) {
    const date = parseDate(item.date);
    if (!date) continue;
    const days = Math.round((date.getTime() - today.getTime()) / 864e5);
    if (days >= 0 && (!best || days < best.days)) best = { item, date, days };
  }
  return best;
}
export const DAYS = '일월화수목금토';
/** 요일 글자에서 요일 번호를 찾는다. "주일 (일요일)", "수요일", "토" */
export function weekdayOf(day: string): number | null {
  const m = day.match(/([일월화수목금토])요일/);
  if (m) return DAYS.indexOf(m[1]);
  if (day.includes('주일')) return 0;
  const i = DAYS.indexOf(day.trim().charAt(0) || '?');
  return i < 0 ? null : i;
}
/** 다음 연습. 오늘 연습이 이미 끝났으면 그다음 것을 찾는다. */
export function nextPractice<T extends { day: string; time: string }>(list: T[], now = new Date()): { item: T; date: Date | null; days: number | null } | null {
  let best: { item: T; date: Date | null; days: number | null; start: number } | null = null;
  for (const item of Array.isArray(list) ? list : []) {
    const w = weekdayOf(item.day || ''), t = [...String(item.time || '').matchAll(/(\d{1,2}):(\d{2})/g)].map(x => +x[1] * 60 + +x[2]);
    if (w === null) { if (!best) best = { item, date: null, days: null, start: 0 }; continue; }
    let days = (w - now.getDay() + 7) % 7;
    if (days === 0 && t.length && now.getHours() * 60 + now.getMinutes() > t[t.length - 1]) days = 7;
    const start = t[0] ?? 0;
    if (!best || best.days === null || days < best.days || (days === best.days && start < best.start))
      best = { item, days, start, date: new Date(now.getFullYear(), now.getMonth(), now.getDate() + days) };
  }
  return best;
}
export const longDate = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})`;
export const postDate = (ms: number, now = new Date()) => { const d = new Date(ms); return `${d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '년 '}${d.getMonth() + 1}월 ${d.getDate()}일`; };
