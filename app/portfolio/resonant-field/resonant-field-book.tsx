"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type BookPage = {
  page: number;
  title: string;
  chapter: string;
  chapterNumber: string;
  filmHref?: string;
};

type Direction = "next" | "previous";

const chapterStarts = [
  { number: "01", title: "Overview", page: 3 },
  { number: "02", title: "Technology", page: 6 },
  { number: "03", title: "Design", page: 14 },
  { number: "04", title: "Performance", page: 28 },
  { number: "A", title: "Appendix", page: 31 },
] as const;

function pageSrc(page: number) {
  return `/images/resonant-field/pages/resonant-field-${String(page).padStart(2, "0")}.webp`;
}

export function ResonantFieldBook({ pages }: { pages: BookPage[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [targetIndex, setTargetIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<Direction>("next");
  const [indexOpen, setIndexOpen] = useState(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);

  const currentPage = pages[currentIndex];
  const targetPage = targetIndex === null ? null : pages[targetIndex];
  const activeChapter = currentPage.chapterNumber;

  const pagesByChapter = useMemo(() => {
    const groups: Array<{ label: string; number: string; pages: Array<{ item: BookPage; index: number }> }> = [];
    pages.forEach((item, index) => {
      const label = item.chapterNumber === "00" ? "Front Matter" : item.chapter;
      const previous = groups.at(-1);
      if (!previous || previous.number !== item.chapterNumber || previous.label !== label) {
        groups.push({ label, number: item.chapterNumber, pages: [{ item, index }] });
      } else {
        previous.pages.push({ item, index });
      }
    });
    return groups;
  }, [pages]);

  const goTo = useCallback((nextIndex: number) => {
    if (targetIndex !== null) return;
    const bounded = Math.max(0, Math.min(nextIndex, pages.length - 1));
    if (bounded === currentIndex) return;
    setDirection(bounded > currentIndex ? "next" : "previous");
    setTargetIndex(bounded);
  }, [currentIndex, pages.length, targetIndex]);

  const completeTurn = () => {
    if (targetIndex === null) return;
    setCurrentIndex(targetIndex);
    setTargetIndex(null);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && indexOpen) {
        setIndexOpen(false);
        return;
      }
      if (indexOpen) return;
      if (event.key === "ArrowRight" || event.key === "PageDown" || event.key === " ") {
        event.preventDefault();
        goTo(currentIndex + 1);
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        goTo(currentIndex - 1);
      }
      if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      }
      if (event.key === "End") {
        event.preventDefault();
        goTo(pages.length - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentIndex, goTo, indexOpen, pages.length]);

  const jumpFromIndex = (pageIndex: number) => {
    setIndexOpen(false);
    goTo(pageIndex);
  };

  const adjacentPages = [pages[currentIndex - 1], pages[currentIndex + 1]].filter(Boolean);

  return (
    <main
      className="rf-detail"
      onPointerDown={(event) => {
        pointerStart.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        if (!pointerStart.current || indexOpen) return;
        const deltaX = event.clientX - pointerStart.current.x;
        const deltaY = event.clientY - pointerStart.current.y;
        pointerStart.current = null;
        if (Math.abs(deltaX) > 52 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
          goTo(deltaX < 0 ? currentIndex + 1 : currentIndex - 1);
        }
      }}
    >
      <header className="rf-project-bar">
        <nav className="rf-project-links" aria-label="Project navigation">
          <a href="/">YUJIN®</a>
          <a href="/portfolio" aria-label="Back to Selected Works">SELECTED WORKS</a>
        </nav>
        <p>RESONANT FIELD</p>
        <div>
          <a href="/resume">CV / RESUME</a>
          <a href="mailto:jyu29012@gmail.com">CONTACT</a>
          <button type="button" onClick={() => setIndexOpen(true)} aria-expanded={indexOpen}>
            INDEX
          </button>
          <span>{String(currentPage.page).padStart(2, "0")} / {pages.length}</span>
        </div>
      </header>

      <section className="rf-book-stage" aria-label="Resonant Field portfolio page viewer">
        <div className="rf-rail rf-rail-left" aria-hidden="true">
          <span>{currentPage.chapterNumber}</span>
          <span>{currentPage.chapter}</span>
        </div>

        <div className="rf-page-area">
          <div className="rf-page-frame">
            {targetPage ? (
              <div className="rf-page-layer rf-page-layer-under" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pageSrc(targetPage.page)} alt="" width="1920" height="1080" />
              </div>
            ) : null}

            <div
              className={`rf-page-layer rf-page-layer-current ${targetPage ? `is-turning-${direction}` : ""}`}
              onAnimationEnd={completeTurn}
            >
              {currentPage.filmHref ? (
                <a
                  className="rf-film-link"
                  href={currentPage.filmHref}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Watch the Resonant Field film on Vimeo"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pageSrc(currentPage.page)}
                    alt={`${currentPage.title}, page ${currentPage.page} of the Resonant Field portfolio`}
                    width="1920"
                    height="1080"
                  />
                  <span>WATCH FILM ↗</span>
                </a>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={pageSrc(currentPage.page)}
                  alt={`${currentPage.title}, page ${currentPage.page} of the Resonant Field portfolio`}
                  width="1920"
                  height="1080"
                />
              )}
            </div>
          </div>

          <div className="rf-page-caption" aria-live="polite">
            <span>{currentPage.title}</span>
            <span>{currentPage.chapterNumber}&nbsp;&nbsp;{currentPage.chapter}</span>
          </div>
        </div>

        <div className="rf-rail rf-rail-right" aria-hidden="true">
          <span>PROJECT 001</span>
          <span>2026</span>
        </div>

        <button
          className="rf-turn-control rf-turn-previous"
          type="button"
          onClick={() => goTo(currentIndex - 1)}
          disabled={currentIndex === 0 || targetIndex !== null}
          aria-label="Previous portfolio page"
        >
          <span>←</span><span>PREV</span>
        </button>
        <button
          className="rf-turn-control rf-turn-next"
          type="button"
          onClick={() => goTo(currentIndex + 1)}
          disabled={currentIndex === pages.length - 1 || targetIndex !== null}
          aria-label="Next portfolio page"
        >
          <span>NEXT</span><span>→</span>
        </button>
      </section>

      <nav className="rf-chapter-nav" aria-label="Portfolio chapters">
        <button type="button" onClick={() => goTo(0)} className={activeChapter === "00" ? "is-active" : ""}>
          <span>00</span><span>Cover / Index</span>
        </button>
        {chapterStarts.map((chapter) => (
          <button
            type="button"
            onClick={() => goTo(chapter.page - 1)}
            className={activeChapter === chapter.number ? "is-active" : ""}
            key={chapter.number}
          >
            <span>{chapter.number}</span><span>{chapter.title}</span>
          </button>
        ))}
        <div className="rf-progress" aria-hidden="true">
          <span style={{ width: `${((currentIndex + 1) / pages.length) * 100}%` }} />
        </div>
      </nav>

      {indexOpen ? (
        <section className="rf-index-overlay" role="dialog" aria-modal="true" aria-label="Complete project index">
          <header>
            <p>RESONANT FIELD / COMPLETE INDEX</p>
            <p>33 PAGES / 05 CHAPTERS</p>
            <button type="button" onClick={() => setIndexOpen(false)} aria-label="Close project index">CLOSE ×</button>
          </header>
          <div className="rf-index-groups">
            {pagesByChapter.map((group) => (
              <section className="rf-index-group" key={`${group.number}-${group.label}`}>
                <h2><span>{group.number}</span><span>{group.label}</span></h2>
                <ol>
                  {group.pages.map(({ item, index }) => (
                    <li key={item.page}>
                      <button
                        type="button"
                        onClick={() => jumpFromIndex(index)}
                        className={index === currentIndex ? "is-current" : ""}
                      >
                        <span>{String(item.page).padStart(2, "0")}</span>
                        <span>{item.title}</span>
                        <span>{index === currentIndex ? "CURRENT" : "OPEN ↗"}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </section>
      ) : null}

      <p className="rf-reader-hint" aria-hidden="true">CLICK / SWIPE / ← → TO TURN</p>

      <div className="rf-preload" aria-hidden="true">
        {adjacentPages.map((item) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pageSrc(item.page)} alt="" key={item.page} />
        ))}
      </div>
    </main>
  );
}
