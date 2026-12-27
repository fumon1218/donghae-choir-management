// 사진 올리기. 휴대폰 사진은 커서 그대로 저장하면 문서 한도(1MiB)를 넘으므로 먼저 줄인다.
const KEY: string = (import.meta as any).env?.VITE_IMGBB_API_KEY || '';

async function shrink(file: File, side: number, quality: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.')); img.src = url; });
    const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d')!;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('사진을 줄이지 못했어요.'))), 'image/jpeg', quality));
  } finally { URL.revokeObjectURL(url); }
}

/** 사진을 줄여 올리고 주소를 돌려준다. side: 긴 쪽 크기 */
export async function uploadPhoto(file: File, side = 1600): Promise<string> {
  if (file.type && !file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있어요.');
  if (!KEY) throw new Error('사진 서버 설정이 빠져 있어요. 지휘자님께 알려 주세요.');
  const body = new FormData();
  body.append('image', await shrink(file, side, side > 1000 ? 0.85 : 0.88), 'photo.jpg');
  const res = await fetch(`https://api.imgbb.com/1/upload?key=${KEY}`, { method: 'POST', body });
  const data = await res.json().catch(() => null);
  if (!data?.success) throw new Error('사진을 올리지 못했어요. 잠시 뒤 다시 해 주세요.');
  return data.data.url as string;
}
