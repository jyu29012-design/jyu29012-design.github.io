"use client";

import { useEffect, useRef, useState } from "react";

const desktopLinks = [
  { label: "About me.rtf", href: "/resume", kind: "document", mark: "“—" },
  { label: "CV_2026.PDF", href: "/resume", kind: "pdf", mark: "PDF" },
  { label: "SELECTED WORK", href: "/portfolio", kind: "folder", mark: "" },
  { label: "ceramic.gif", href: "https://porcelain-impact-study.jyu29012.chatgpt.site", kind: "sticker", mark: "YJ" },
  { label: "Contact", href: "mailto:jyu29012@gmail.com", kind: "monitor", mark: "MAIL" },
] as const;

export function DesktopShortcuts() {
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!portfolioOpen) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPortfolioOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [portfolioOpen]);

  const openPortfolio = () => {
    setPortfolioOpen(true);
    setMinimized(false);
  };

  return (
    <>
      <nav className="desktop-icons" aria-label="Portfolio shortcuts">
        {desktopLinks.map((item) => {
          const contents = (
            <>
              <span className={`desktop-glyph desktop-glyph-${item.kind}`} aria-hidden="true">
                {item.mark ? <b>{item.mark}</b> : null}
              </span>
              <span className="desktop-icon-label">{item.label}</span>
            </>
          );

          return item.kind === "folder" ? (
            <button className="desktop-icon desktop-icon-button" type="button" onClick={openPortfolio} key={item.label}>
              {contents}
            </button>
          ) : (
            <a className="desktop-icon" href={item.href} key={item.label}>
              {contents}
            </a>
          );
        })}
      </nav>

      {portfolioOpen ? (
        <div
          className="desktop-window-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPortfolioOpen(false);
          }}
        >
          <section
            className={`desktop-portfolio-window${maximized ? " is-maximized" : ""}${minimized ? " is-minimized" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-label="Selected Works window"
          >
            <header className="mac-window-titlebar">
              <div className="mac-traffic-lights" aria-label="Window controls">
                <button ref={closeButtonRef} className="mac-light mac-light-close" type="button" aria-label="Close Selected Works" onClick={() => setPortfolioOpen(false)} />
                <button className="mac-light mac-light-minimize" type="button" aria-label={minimized ? "Restore Selected Works" : "Minimize Selected Works"} onClick={() => setMinimized((value) => !value)} />
                <button className="mac-light mac-light-maximize" type="button" aria-label={maximized ? "Restore window size" : "Maximize Selected Works"} onClick={() => setMaximized((value) => !value)} />
              </div>
              <p>SELECTED WORKS — YUJIN</p>
              <span className="mac-window-status">PORTFOLIO</span>
            </header>
            {!minimized ? (
              <>
                <div className="mac-browser-toolbar" aria-hidden="true">
                  <span className="mac-browser-nav">‹</span>
                  <span className="mac-browser-nav is-muted">›</span>
                  <span className="mac-address-field">yujin.work / selected-works</span>
                  <span className="mac-browser-action">↗</span>
                </div>
                <iframe className="desktop-portfolio-frame" src="/portfolio?embed=1" title="Yujin selected works" />
              </>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  );
}
