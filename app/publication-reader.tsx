"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export function PublicationReader({ documents }: { documents: Array<{ label: string; src: string }> }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [renderedPage, setRenderedPage] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const document = documents[0];
  const isZineCover = /zine/i.test(document.label) && (page === 1 || (!!pdf && page === pdf.numPages));
  const shownCover = /zine/i.test(document.label) && (renderedPage === 1 || (!!pdf && renderedPage === pdf.numPages));
  const step = (delta: number) => { if (pdf) setPage(value => Math.max(1, Math.min(pdf.numPages, value + delta))); };
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(120, element.clientWidth)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let loading: ReturnType<typeof import("pdfjs-dist").getDocument> | undefined;
    setPdf(null); setPage(1); setRenderedPage(null); setBusy(true); setError("");
    import("pdfjs-dist").then(library => {
      if (cancelled) return;
      library.GlobalWorkerOptions.workerSrc = workerUrl;
      loading = library.getDocument({ url: document.src, wasmUrl: "/pdfjs/wasm/", standardFontDataUrl: "/pdfjs/standard_fonts/", cMapUrl: "/pdfjs/cmaps/", cMapPacked: true });
      return loading.promise.then(result => { if (!cancelled) setPdf(result); });
    }).catch(() => { if (!cancelled) { setError("Unable to load PDF. Please refresh to retry."); setBusy(false); } });
    return () => { cancelled = true; void loading?.destroy(); };
  }, [document.src]);
  useEffect(() => {
    if (!pdf || !canvas.current) return;
    let cancelled = false;
    let render: RenderTask | undefined;
    setBusy(true); setError("");
    pdf.getPage(page).then(async content => {
      if (cancelled || !canvas.current) return;
      const view = content.getViewport({ scale: 1 });
      const sized = content.getViewport({ scale: width / view.width * (isZineCover ? 0.5 : 1) });
      const density = Math.min(window.devicePixelRatio || 1, 2);
      // Render offscreen; keep the previous complete page visible throughout.
      const element = window.document.createElement("canvas");
      element.width = Math.ceil(sized.width * density);
      element.height = Math.ceil(sized.height * density);
      element.style.width = `${sized.width}px`;
      element.style.height = `${sized.height}px`;
      render = content.render({ canvas: element, viewport: sized, transform: [density, 0, 0, density, 0, 0] });
      await render.promise;
      if (!cancelled && canvas.current) {
        const visible = canvas.current;
        visible.width = element.width;
        visible.height = element.height;
        visible.style.width = element.style.width;
        visible.style.height = element.style.height;
        visible.getContext("2d")?.drawImage(element, 0, 0);
        setRenderedPage(page);
        setBusy(false);
      }
    }).catch(reason => { if (!cancelled && reason?.name !== "RenderingCancelledException") { setError("Unable to display this page. Please refresh to retry."); setBusy(false); } });
    return () => { cancelled = true; render?.cancel(); };
  }, [pdf, page, width, isZineCover]);
  return <section className="publication-reader is-inline" aria-label={/zine/i.test(document.label) ? "Zine reader" : "Thesis reader"} tabIndex={0} onKeyDown={event => { if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); step(event.key === "ArrowLeft" ? -1 : 1); } }}>
    <div ref={viewport} className={`publication-reader-viewport${shownCover ? " is-zine-cover" : ""}`} aria-busy={busy} onContextMenu={event => event.preventDefault()} onTouchStart={event => { touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={event => { if (!touch.current) return; const dx = event.changedTouches[0].clientX - touch.current.x; const dy = event.changedTouches[0].clientY - touch.current.y; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1); touch.current = null; }}>
      <p role="status" className="publication-reader-status">{error || (busy && renderedPage === null ? "Loading PDF…" : "")}</p>
      <canvas ref={canvas} aria-label={`${/zine/i.test(document.label) ? "Zine" : "Thesis"}, page ${renderedPage ?? 1}`} style={{ visibility: renderedPage !== null ? "visible" : "hidden" }} />
      <button className="publication-page-prev" aria-label="Previous page" disabled={!pdf || busy || page === 1} onClick={() => step(-1)}>‹</button>
      <button className="publication-page-next" aria-label="Next page" disabled={!pdf || busy || page === pdf.numPages} onClick={() => step(1)}>›</button>
    </div>
    <div className="publication-page-caption"><span>{/zine/i.test(document.label) ? "Zine" : "Thesis"}</span><span aria-live="polite">{String(renderedPage ?? 1).padStart(2, "0")} / {pdf ? String(pdf.numPages).padStart(2, "0") : "—"}</span></div>
  </section>;
}
