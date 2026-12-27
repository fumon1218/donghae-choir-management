import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Loading, Page } from './ui';
export default function EmbedPage({ title, url }: { title: string; url: string }) {
  const [ready, setReady] = useState(false);
  return <Page title={title} action={<a className="btn btn-2" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink />새 창으로 열기</a>}>
    <div className="card relative overflow-hidden h-[calc(100dvh-240px)] min-h-[480px] lg:h-[calc(100dvh-150px)]">{!ready && <Loading />}<iframe src={url} title={title} onLoad={() => setReady(true)} className="absolute inset-0 w-full h-full" allow="clipboard-write; fullscreen" /></div></Page>;
}
