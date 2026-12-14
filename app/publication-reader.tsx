"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export function PublicationReader({ documents }: { documents: Array<{ label: string; src: string }> }) {
  const [index, setIndex] = useState(0);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(640);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const document = documents[index] ?? documents[0];
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(200, element.clientWidth - 24)));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let loading: ReturnType<typeof import("pdfjs-dist").getDocument> | undefined;
    setPdf(null); setPage(1); setZoom(1); setBusy(true); setError("");
    import("pdfjs-dist").then(library => {
      if (cancelled) return;
      library.GlobalWorkerOptions.workerSrc = workerUrl;
      loading = library.getDocument({ url: document.src, wasmUrl: "/pdfjs/wasm/", standardFontDataUrl: "/pdfjs/standard_fonts/", cMapUrl: "/pdfjs/cmaps/", cMapPacked: true });
      return loading.promise.then(result => { if (!cancelled) setPdf(result); });
    }).catch(() => { if (!cancelled) { setError("Unable to load PDF. Please select Open PDF."); setBusy(false); } });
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
      const fit = Math.min(Math.min(width, 900) / view.width, Math.max(320, (viewport.current?.clientHeight ?? 600) - 24) / view.height);
      const sized = content.getViewport({ scale: fit * zoom });
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const element = canvas.current;
      element.width = Math.ceil(sized.width * density);
      element.height = Math.ceil(sized.height * density);
      element.style.width = `${sized.width}px`;
      element.style.height = `${sized.height}px`;
      render = content.render({ canvas: element, viewport: sized, transform: [density, 0, 0, density, 0, 0] });
      await render.promise;
      if (!cancelled) { setBusy(false); viewport.current?.scrollTo(0, 0); }
    }).catch(reason => { if (!cancelled && reason?.name !== "RenderingCancelledException") { setError("Unable to display this page. Please select Open PDF."); setBusy(false); } });
    return () => { cancelled = true; render?.cancel(); };
  }, [pdf, page, width, zoom]);
  return <section className="publication-reader" aria-label="PDF publications">
    <div className="publication-reader-toolbar">
      <div className="publication-reader-tabs" role="group" aria-label="Choose publication">
        {documents.map((item, position) => <button key={item.src} type="button" aria-pressed={position === index} onClick={() => setIndex(position)}>{/zine/i.test(item.label) ? "Zine" : "Thesis"}</button>)}
      </div>
      <a href={document.src} target="_blank" rel="noopener noreferrer">Open PDF</a>
    </div>
    <div className="publication-reader-controls">
      <button disabled={!pdf || page === 1} onClick={() => setPage(value => value - 1)}>Previous</button>
      <label>Page <input aria-label="PDF page number" type="number" min="1" max={pdf?.numPages ?? 1} value={page} disabled={!pdf} onChange={event => { const value = Number(event.target.value); if (pdf && value >= 1 && value <= pdf.numPages) setPage(value); }} /> / {pdf?.numPages ?? "—"}</label>
      <button disabled={!pdf || page === pdf.numPages} onClick={() => setPage(value => value + 1)}>Next</button>
      <button aria-label="Zoom out" disabled={zoom <= 0.6} onClick={() => setZoom(value => Math.max(0.6, value - 0.2))}>−</button>
      <button aria-label="Zoom in" disabled={zoom >= 2} onClick={() => setZoom(value => Math.min(2, value + 0.2))}>+</button>
    </div>
    <div ref={viewport} className="publication-reader-viewport" aria-busy={busy}>
      <p role="status" className="publication-reader-status">{error || (busy ? "Loading PDF…" : "")}</p>
      <canvas ref={canvas} aria-label={`${/zine/i.test(document.label) ? "Zine" : "Thesis"}, page ${page}`} style={{ visibility: pdf && !error ? "visible" : "hidden" }} />
    </div>
  </section>;
}
