"use client";
import { useEffect, useRef, useState } from "react";

export function MediaLightbox({ items, initialIndex, onClose }: { items: { src: string; alt: string; kind?: string }[]; initialIndex: number; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const start = useRef<{x: number; y: number} | null>(null);
  const wheelTime = useRef(0);
  const media = items[index];
  const step = (delta: number) => setIndex(value => (value + delta + items.length) % items.length);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="media-lightbox" aria-label="作品放大预览" onKeyDown={event => { if(event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); step(event.key === "ArrowLeft" ? -1 : 1); } }} onTouchStart={event => { start.current = {x:event.touches[0].clientX,y:event.touches[0].clientY}; }} onTouchEnd={event => { if(!start.current)return; const dx=event.changedTouches[0].clientX-start.current.x,dy=event.changedTouches[0].clientY-start.current.y; if(Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)) step(dx<0?1:-1);start.current=null; }} onWheel={event => { if(Math.abs(event.deltaX)>40){const now=Date.now();if(now-wheelTime.current>500){wheelTime.current=now;step(event.deltaX>0?1:-1)}} }} onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <button autoFocus className="lightbox-close" onClick={onClose} aria-label="关闭放大预览">×</button>
    {media.kind === "video" ? <video key={media.src} src={media.src} controls playsInline /> : <img key={media.src} src={media.src} alt={media.alt} draggable={false} />}
    {items.length>1 && <><button className="lightbox-prev" onClick={()=>step(-1)} aria-label="上一张">‹</button><button className="lightbox-next" onClick={()=>step(1)} aria-label="下一张">›</button></>}
    <span className="lightbox-count" aria-live="polite">{index+1} / {items.length}</span>
  </dialog>;
}
