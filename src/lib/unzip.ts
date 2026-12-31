// 압축 파일(.zip) 하나를 풀어 File 목록으로 돌려준다. 휴대폰은 폴더를 통째로 고를 수 없어서 쓴다.
const u16 = (d: DataView, p: number) => d.getUint16(p, true), u32 = (d: DataView, p: number) => d.getUint32(p, true);

export async function unzip(zip: File): Promise<File[]> {
  const buf = await zip.arrayBuffer(), d = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && u32(d, e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('압축 파일을 읽지 못했어요. 파일을 다시 받아 주세요.');
  const out: File[] = [], dec = new TextDecoder();
  let p = u32(d, e + 16);
  for (let i = u16(d, e + 10); i > 0; i--) {
    if (u32(d, p) !== 0x02014b50) throw new Error('압축 파일이 손상됐어요. 파일을 다시 받아 주세요.');
    const method = u16(d, p + 10), size = u32(d, p + 20), nl = u16(d, p + 28), at = u32(d, p + 42);
    const path = dec.decode(new Uint8Array(buf, p + 46, nl));
    p += 46 + nl + u16(d, p + 30) + u16(d, p + 32);
    if (path.endsWith('/') || path.includes('__MACOSX')) continue;
    const from = at + 30 + u16(d, at + 26) + u16(d, at + 28);
    let body = new Blob([new Uint8Array(buf, from, size)]);
    if (method === 8) body = await new Response(body.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    else if (method !== 0) throw new Error('이 압축 방식은 읽을 수 없어요.');
    const f = new File([body], path.split('/').pop()!);
    Object.defineProperty(f, 'webkitRelativePath', { value: path });
    out.push(f);
  }
  return out;
}
