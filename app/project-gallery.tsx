"use client";

import { useRef, useState } from "react";

type GalleryImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  kind?: "image" | "video";
};

type ProjectGalleryProps = {
  projectNumber: string;
  images: GalleryImage[];
  href?: string;
  projectTitle?: string;
};

export function ProjectGallery({
  projectNumber,
  images,
  href,
  projectTitle,
}: ProjectGalleryProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  const goTo = (index: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const next = (index + images.length) % images.length;
    viewport.scrollTo({
      left: next * viewport.clientWidth,
      behavior: "smooth",
    });
    setCurrent(next);
  };

  const syncCurrentSlide = () => {
    const viewport = viewportRef.current;
    if (!viewport || viewport.clientWidth === 0) return;

    const next = Math.round(viewport.scrollLeft / viewport.clientWidth);
    setCurrent(Math.max(0, Math.min(next, images.length - 1)));
  };

  return (
    <div className="project-gallery">
      <div
        className="project-gallery-viewport"
        ref={viewportRef}
        onScroll={syncCurrentSlide}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            goTo(current - 1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            goTo(current + 1);
          }
        }}
        role="listbox"
        aria-orientation="horizontal"
        aria-label={`Project ${projectNumber} image gallery`}
        tabIndex={0}
      >
        {images.map((image, index) => (
          <div
            className="project-gallery-slide"
            key={image.src}
            role="option"
            aria-selected={index === current}
          >
            {image.kind === "video" ? (
              <video src={image.src} controls playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            ) : href ? (
              <a
                className="project-gallery-project-link"
                href={href}
                aria-label={`Open ${projectTitle ?? `project ${projectNumber}`} detail page`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.src}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  draggable="false"
                />
              </a>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.src}
                alt={image.alt}
                width={image.width}
                height={image.height}
                draggable="false"
              />
            )}
          </div>
        ))}
      </div>

      <button
        className="project-gallery-arrow project-gallery-arrow-left"
        type="button"
        onClick={() => goTo(current - 1)}
        aria-label="Previous image"
      >
        ←
      </button>
      <button
        className="project-gallery-arrow project-gallery-arrow-right"
        type="button"
        onClick={() => goTo(current + 1)}
        aria-label="Next image"
      >
        →
      </button>

      <div className="project-gallery-controls" aria-live="polite">
        <span>
          {projectNumber}.{current + 1}
        </span>
        <span>
          {String(current + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}
