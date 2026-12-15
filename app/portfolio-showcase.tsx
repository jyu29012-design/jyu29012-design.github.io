"use client";

import { useEffect, useRef, useState, type ReactNode, type CSSProperties, type MouseEvent } from "react";
import savedContent from "../public/portfolio-content.json";
import optimizedImages from "../public/optimized-images.json";
import imageDimensions from "../public/image-dimensions.json";
import { MediaLightbox } from "./media-lightbox";
import { FloatingEyes } from "./floating-eyes";
import { CeramicMaskInteraction } from "./ceramic-mask-interaction";
import { PublicationReader } from "./publication-reader";
import { HelmholtzBottles } from "./helmholtz-bottles";

const displayImage = (src: string) => (optimizedImages as Record<string, string>)[src] ?? src;
const imageSize = (item: { src: string; width: number; height: number }) => (imageDimensions as Record<string, { width: number; height: number }>)[item.src] ?? item;

type Project = {
  id: string;
  number: string;
  title: string;
  indexType: string;
  type: string;
  year: string;
  image: string;
  alt: string;
  width: number;
  height: number;
  href?: string;
  description: ReactNode;
  detailDescription?: string;
  coverAspect?: string;
  documents?: Array<{ label: string; src: string }>;
  detailLayout?: "single" | "masonry";
  detailStyle?: Record<string, string>;
  detailImages?: NonNullable<Project["images"]>;
  images?: Array<{
    kind?: "image" | "video" | "pdf";
    placement?: "auto" | "left" | "right" | "full";
    displayWidth?: number;
    displayAspect?: string;
    src: string;
    alt: string;
    width: number;
    height: number;
  }>;
};


export function PortfolioShowcase({ embedded = false, projectId: initialProjectId }: { embedded?: boolean; projectId?: string }) {
  const [projectId, setProjectId] = useState(initialProjectId);
  const [mobileDescriptionExpanded, setMobileDescriptionExpanded] = useState(false);
  useEffect(() => { setMobileDescriptionExpanded(false); }, [projectId]);
  useEffect(() => {
    const sync = () => { const match = location.pathname.match(/^\/portfolio\/([^/]+)$/); setProjectId(match ? decodeURIComponent(match[1]) : undefined); };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const navigate = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as HTMLElement).closest("a");
    if (!anchor || anchor.target === "_blank") return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin) return;
    const match = url.pathname.match(/^\/portfolio\/([^/]+)$/);
    if (!match && !(projectId && url.pathname === "/")) return;
    event.preventDefault();
    history.pushState(null, "", url.pathname + url.hash);
    setProjectId(match ? decodeURIComponent(match[1]) : undefined);
  };
  const [projects, setProjects] = useState(savedContent.projects as unknown as Project[]);
  const [editing, setEditing] = useState(false);
  const [zoom, setZoom] = useState<{src: string; alt: string; kind?: string} | null>(null);
  const [layout, setLayout] = useState<Record<string, string>>(savedContent.layout);
  const [profile, setProfile] = useState({ name: "YUJIN.", info: "ARTIST / DESIGNER\nART / ARCHITECTURE / LANDSCAPE\nLONDON", email: "JYU29012@GMAIL.COM", extra: "SELECTED WORKS — 2023–2026\nSPATIAL / SOUND / SYSTEMS", linkLabel: "CV / INFORMATION", linkUrl: "/resume", ...savedContent.profile });
  useEffect(() => {
    const apply = (data: { projects?: Project[]; layout?: Record<string, string>; profile?: Partial<typeof profile> }) => {
      if (data.projects?.length) setProjects(data.projects);
      if (data.profile) setProfile(previous => ({ ...previous, ...data.profile }));
      if (data.layout) setLayout(data.layout);
    };
    const receive = (event: MessageEvent) => {
      if (event.origin === "http://localhost:3001" && event.data?.type === "portfolio-preview") { apply(event.data.content); setEditing(!!event.data.editing); }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, []);
  const streamRef = useRef<HTMLElement>(null);
  const [activeId, setActiveId] = useState(projects[0].id);

  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const update = () => {
      const mobile = matchMedia("(max-width: 760px)").matches;
      const boundary = mobile ? innerHeight * 0.3 : stream.getBoundingClientRect().top + stream.clientHeight * 0.3;
      let active = mobile ? "" : projects[0].id;
      for (const article of stream.querySelectorAll<HTMLElement>(".project")) {
        if (article.getBoundingClientRect().top <= boundary) active = article.id;
      }
      setActiveId(active);
    };
    stream.addEventListener("scroll", update, { passive: true });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      stream.removeEventListener("scroll", update);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [projects, projectId]);
  const selectedProject = projects.find((project) => project.id === projectId);
  const flowRef = useRef<HTMLDivElement>(null);
  const [readyProject, setReadyProject] = useState<string | null>(null);
  useEffect(() => {
    const stream = document.querySelector(".project-stream");
    if (!stream || editing || (projectId && readyProject !== projectId) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const node = entry.target as HTMLImageElement;
        observer.unobserve(node);
        const ready = node.tagName === "IMG" ? node.decode().catch(() => {}) : Promise.resolve();
        ready.then(() => { if (!cancelled) { node.classList.remove("media-reveal-wait"); node.classList.add("media-reveal-soft"); } });
      });
    }, { root: stream, rootMargin: "0px 0px 50px 0px", threshold: 0 });
    const nodes = Array.from(stream.querySelectorAll<HTMLElement>("img, video"));
    const bounds = stream.getBoundingClientRect();
    nodes.forEach(node => {
      if (node.classList.contains("media-reveal-soft")) return;
      // Keep already-visible media stable; gently reveal only incoming content.
      if (node.getBoundingClientRect().top < bounds.bottom) return;
      node.classList.add("media-reveal-wait"); observer.observe(node);
    });
    return () => { cancelled = true; observer.disconnect(); nodes.forEach(node => node.classList.remove("media-reveal-wait")); };
  }, [projects, projectId, editing, readyProject]);
  useEffect(() => {
    const flow = flowRef.current;
    if (!flow) return;
    let frame = 0;
    let cancelled = false;
    let assetsReady = false;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const masonry = getComputedStyle(flow).display === "grid";
        for (const item of flow.querySelectorAll<HTMLElement>(".project-detail-item")) {
          const gap = parseFloat(getComputedStyle(item).marginBottom) || 0;
          item.style.gridRowEnd = masonry ? `span ${Math.ceil(item.getBoundingClientRect().height + gap)}` : "auto";
        }
        if (assetsReady && !cancelled) setReadyProject(projectId ?? null);
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(flow);
    flow.querySelectorAll(".project-detail-item").forEach(item => observer.observe(item));
    flow.addEventListener("load", measure, true);
    window.addEventListener("resize", measure);
    // Dimensions reserve the layout before downloads finish. Never block the
    // whole project on offscreen media (or slow video metadata).
    assetsReady = true;
    measure();
    return () => { cancelled = true; observer.disconnect(); cancelAnimationFrame(frame); flow.removeEventListener("load", measure, true); window.removeEventListener("resize", measure); };
  }, [projects, editing, projectId]);
  if (projectId && selectedProject) {
    const allMedia = selectedProject.detailImages ?? selectedProject.images ?? [{ kind: "image" as const, src: selectedProject.image, alt: selectedProject.alt, width: selectedProject.width, height: selectedProject.height }];
    const media = selectedProject.documents?.length ? allMedia.filter(item => item.src === "/thesis/manifesto.png") : allMedia;
    return (
      <div className="mac-portfolio-desktop is-embedded" onClick={navigate} style={{ ...layout, ...selectedProject.detailStyle } as CSSProperties}>
      {/soft\s*identity/i.test(selectedProject.title) && !selectedProject.documents?.length && !editing && !zoom && <FloatingEyes key={selectedProject.id} />}
      <section className="mac-portfolio-window">
      <main className="portfolio-shell project-detail-shell">
        <aside key="sidebar" className="index-panel project-detail-intro">
          <header className="identity">
            <a className="site-title" href="/" aria-label="Selected Works home">{profile.name}</a>
            <p className="identity-summary"><span>{profile.info}</span><br /><span>Based in London</span><br /><span>IG: </span><a href="https://www.instagram.com/yuuuuu_geel/" target="_blank" rel="noopener noreferrer">yuuuuu_geel</a><br /><span>TEL: </span><a href="tel:07721723166">07721723166</a><br /><span>EMAIL: </span><a href={`mailto:${profile.email}`}>{profile.email}</a></p>
            <p className="identity-details"><span>{profile.linkLabel}</span></p>
          </header>
          <div className="portfolio-index project-detail-overview">
            <div className="index-heading"><h1>{selectedProject.title}</h1></div>
            <p>{selectedProject.type.toLowerCase()} · {selectedProject.year}</p>
            <div id="detail-description" className={`project-description project-detail-description${mobileDescriptionExpanded ? "" : " is-mobile-collapsed"}`}>{selectedProject.detailDescription ?? selectedProject.description}</div>
            <button className="mobile-description-toggle" aria-expanded={mobileDescriptionExpanded} aria-controls="detail-description" onClick={() => setMobileDescriptionExpanded(value => !value)}>{mobileDescriptionExpanded ? "Read less −" : "Read more +"}</button>
            <a className="project-open-link" href={`/#${selectedProject.id}`}>Back to selected works</a>
          </div>
          <footer className="index-footer">
            <p>ADDITIONAL WORKS TO FOLLOW.</p>
            <p>© 2026 ALL RIGHTS RESERVED LAST UPDATED 12-08-2026</p>
          </footer>
          {selectedProject.id === "resonant-field" && !editing && <HelmholtzBottles />}
        </aside>
        <section className="project-stream project-detail-material" aria-label="Project images and captions" tabIndex={0}>
          <header className="project-meta">
            <p>{selectedProject.title}</p>
            <p>{selectedProject.type.toLowerCase()}</p>
            <p>{selectedProject.year}</p>
          </header>
          <div ref={flowRef} data-ready={readyProject === projectId} aria-busy={readyProject !== projectId} className={`detail-media-flow${selectedProject.documents?.length ? " is-masonry publication-flow" : selectedProject.detailLayout === "single" ? " is-single" : " is-masonry"}`}>
          {selectedProject.documents?.[0] && <figure className="project-detail-item publication-thesis" style={{ gridColumn: "1 / 7" }}><PublicationReader documents={[selectedProject.documents[0]]} /></figure>}
          {media.map((item, index) => (
            <figure className={`project-detail-item${selectedProject.documents?.length ? " publication-manifesto" : ""}${editing ? " is-editable" : ""}`} key={`${item.src}-${index}`} style={{ gridColumn: selectedProject.documents?.length ? "7 / -1" : item.placement === "full" ? "1 / -1" : item.placement === "left" ? "1 / 7" : item.placement === "right" ? "7 / -1" : "span 6", width: `${item.displayWidth ?? 100}%` }} onClick={event => { if (!editing && (event.target as HTMLElement).tagName === "IMG") setZoom(item); }} draggable={editing} onDragStart={event => { event.dataTransfer.setData("text/plain", String(index)); }} onDragOver={event => { if (editing) event.preventDefault(); }} onDrop={event => {
              if (!editing) return; event.preventDefault();
              const from = Number(event.dataTransfer.getData("text/plain"));
              if (Number.isInteger(from) && from >= 0 && from < media.length) window.parent.postMessage({type:"detail-reorder", projectId, from, to:index}, "http://localhost:3001");
            }}>
              {editing && <div className="detail-drag-label">拖动排序 · {index + 1}</div>}
              {item.kind === "pdf" ? <PublicationReader documents={[{ label: item.alt || "Portfolio", src: item.src }]} /> : item.kind === "video" ? <video src={item.src} width={item.width} height={item.height} style={{ aspectRatio: `${item.width} / ${item.height}` }} controls playsInline preload="none" onDoubleClick={() => { if (!editing) setZoom(item); }} /> : (
                // eslint-disable-next-line @next/next/no-img-element
                item.src === "/images/resonant-field-detail.jpg" ? (
                  <div style={{ position: "relative", overflow: "hidden", aspectRatio: "1532 / 801" }}>
                    <img src={displayImage(item.src)} alt={item.alt} loading={index < 2 ? "eager" : "lazy"} decoding="async" style={{ position: "absolute", width: "109.14%", maxWidth: "none", height: "117.48%", left: "-4.57%", top: "-8.74%", aspectRatio: "auto" }} />
                  </div>
                ) : <img src={displayImage(item.src)} alt={item.alt} width={imageSize(item).width} height={imageSize(item).height} loading={index < 2 ? "eager" : "lazy"} decoding="async" fetchPriority={index === 0 ? "high" : "auto"} style={{ aspectRatio: item.displayAspect ?? `auto ${imageSize(item).width} / ${imageSize(item).height}`, objectFit: item.displayAspect ? "cover" : "fill" }} />
              )}
              {item.kind !== "pdf" && <figcaption>
                <div className="project-gallery-controls"><span>{selectedProject.number}.{index + 1}</span><span>{String(index + 1).padStart(2, "0")} / {String(media.length).padStart(2, "0")}</span></div>
                <p className="project-description">{item.alt}</p>
              </figcaption>}
              {editing && <button className="detail-resize-handle" aria-label="拖动调整宽度" onPointerDown={event => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={event => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                const figure = event.currentTarget.closest("figure")!;
                const grid = figure.parentElement!;
                const fullWidth = grid.clientWidth * (item.placement === "full" || selectedProject.detailLayout === "single" ? 1 : .5);
                const width = Math.max(30, Math.min(100, Math.round((event.clientX - figure.getBoundingClientRect().left) / fullWidth * 100)));
                window.parent.postMessage({type:"detail-resize", projectId, index, width}, "http://localhost:3001");
              }}>↔</button>}
            </figure>
          ))}
          {selectedProject.documents?.[1] && <figure className="project-detail-item publication-zine" style={{ gridColumn: "1 / 7" }}><PublicationReader documents={[selectedProject.documents[1]]} /></figure>}
          </div>
        </section>
      </main>
      </section>
      {zoom && <MediaLightbox items={media.filter(item => item.kind !== "pdf")} initialIndex={Math.max(0, media.filter(item => item.kind !== "pdf").findIndex(item => item.src === zoom.src))} onClose={() => setZoom(null)} />}
      </div>
    );
  }
  return (
    <div className={`mac-portfolio-desktop${embedded ? " is-embedded" : ""}`} onClick={navigate} style={layout as CSSProperties}>
      <section className="mac-portfolio-window">
        <main className="portfolio-shell" id="top">
      <header className="portfolio-site-bar">
        <a href="/" aria-label="Return to landing page">YUJIN®</a>
        <p>SELECTED WORKS · 2023—2026</p>
        <nav aria-label="Portfolio navigation">
          <a href="/portfolio">SELECTED WORKS</a>
          <span>CV / RESUME</span>
          <a href="mailto:jyu29012@gmail.com">CONTACT ↗</a>
        </nav>
      </header>
      <aside key="sidebar" className="index-panel" aria-label="Portfolio index">
        <header className="identity">
          <a className="site-title" href="#top" aria-label="Selected Works home">{profile.name}</a>
          <p className="identity-summary"><span>{profile.info}</span><br /><span>Based in London</span><br /><span>IG: </span><a href="https://www.instagram.com/yuuuuu_geel/" target="_blank" rel="noopener noreferrer">yuuuuu_geel</a><br /><span>TEL: </span><a href="tel:07721723166">07721723166</a><br /><span>EMAIL: </span><a href={`mailto:${profile.email}`}>{profile.email}</a></p>
          <p className="identity-details"><span>{profile.linkLabel}</span></p>
        </header>

        <nav className="portfolio-index" aria-label="Selected projects">
          <div className="index-heading" aria-hidden="true">
            <span>SELECTED WORK</span><span>TYPE</span><span>YR</span>
          </div>
          {projects.map((project) => (
            <a className={`index-row${activeId === project.id ? " is-active" : ""}`} aria-current={activeId === project.id ? "location" : undefined} href={`#${project.id}`} key={project.id} onClick={(event) => {
              event.preventDefault();
              document.getElementById(project.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}>
              <sup>{project.number}</sup><span>{project.title}</span><span>{project.indexType.toLowerCase()}</span><span>{project.year}</span>
            </a>
          ))}
        </nav>

        <footer className="index-footer">
          <p>ADDITIONAL WORKS TO FOLLOW.</p>
          <p>© 2026 ALL RIGHTS RESERVED LAST UPDATED 12-08-2026</p>
        </footer>
        <div className="homepage-ceramic" aria-label="敲碎陶瓷面具互动">
          <CeramicMaskInteraction />
        </div>
      </aside>

      <section className="project-stream" ref={streamRef} aria-label="Project details" tabIndex={0}>
        {projects.map((project, index) => (
          <article className="project" id={project.id} key={project.id}>
            <header className="project-meta">
              <p>{project.title}</p>
              <p>{project.type.toLowerCase()}</p>
              <p>{project.year}</p>
            </header>

              <figure className="project-figure">
                <a href={`/portfolio/${project.id}`} aria-label={`Open ${project.title}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={displayImage(project.images?.[0]?.src ?? project.image)} alt={project.images?.[0]?.alt ?? project.alt} width={project.images?.[0]?.width ?? project.width} height={project.images?.[0]?.height ?? project.height} loading={index === 0 ? "eager" : "lazy"} decoding="async" fetchPriority={index === 0 ? "high" : "auto"} style={project.coverAspect ? { aspectRatio: project.coverAspect, height: "auto", background: "transparent" } : undefined} />
                </a>
              </figure>

            <p className="project-description">{project.description}</p>
            {(
              <a className="project-open-link" href={`/portfolio/${project.id}`}>
                View full project
              </a>
            )}
            {index === projects.length - 1 && <div className="project-end" aria-hidden="true" />}
          </article>
        ))}
      </section>
        </main>
      </section>
    </div>
  );
}
