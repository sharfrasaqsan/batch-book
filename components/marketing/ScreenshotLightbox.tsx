"use client";

import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X, ZoomIn, ChevronLeft, ChevronRight } from "lucide-react";

export interface ScreenshotItem {
  title: string;
  caption?: string;
  src: string;
  alt: string;
}

export function ScreenshotGallery({
  items,
  columns = 3,
}: {
  items: ScreenshotItem[];
  columns?: 1 | 2 | 3;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const close = useCallback(() => setActiveIndex(null), []);
  const prev = useCallback(() => {
    setActiveIndex((i) => (i === null ? null : (i - 1 + items.length) % items.length));
  }, [items.length]);
  const next = useCallback(() => {
    setActiveIndex((i) => (i === null ? null : (i + 1) % items.length));
  }, [items.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft" && items.length > 1) prev();
      else if (e.key === "ArrowRight" && items.length > 1) next();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, close, prev, next, items.length]);

  const gridClass =
    columns === 1
      ? "grid-cols-1"
      : columns === 2
        ? "grid-cols-1 sm:grid-cols-2"
        : "grid-cols-1 md:grid-cols-3";

  const activeItem = activeIndex !== null ? items[activeIndex] : null;

  return (
    <>
      <div className={`grid ${gridClass} gap-5`}>
        {items.map((shot, idx) => (
          <button
            key={`${shot.src}-${idx}`}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group text-left rounded-xl border border-border bg-surface overflow-hidden shadow-sm hover:shadow-xl hover:border-primary/50 transition-all duration-300 motion-safe-hover hover:-translate-y-0.5 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={`Preview screenshot: ${shot.title}`}
          >
            <div className="px-3.5 py-2 border-b border-border bg-background flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-border shrink-0" />
                <span className="w-2 h-2 rounded-full bg-border shrink-0" />
                <span className="w-2 h-2 rounded-full bg-border shrink-0" />
                <span className="ml-1.5 text-[10px] font-medium text-text-muted truncate">
                  {shot.title}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-primary opacity-80 group-hover:opacity-100 shrink-0">
                <ZoomIn className="w-3 h-3" aria-hidden="true" />
                <span className="hidden sm:inline">Preview</span>
              </span>
            </div>

            <div className="relative aspect-[16/10] w-full bg-background overflow-hidden">
              <Image
                src={shot.src}
                alt={shot.alt}
                fill
                sizes={
                  columns === 1
                    ? "(max-width: 1024px) 100vw, 50vw"
                    : columns === 2
                      ? "(max-width: 768px) 100vw, 45vw"
                      : "(max-width: 768px) 100vw, 33vw"
                }
                className="object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
              />
            </div>

            {shot.caption && (
              <div className="p-4 flex-1">
                <h3 className="text-sm font-semibold text-text-main">{shot.title}</h3>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">{shot.caption}</p>
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Full-Screen Viewport Lightbox rendered via Portal to escape any parent transform */}
      {activeItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex flex-col bg-black/92 backdrop-blur-sm animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label={`Screenshot preview: ${activeItem.title}`}
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            {/* Top Toolbar */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-black/50 text-white shrink-0">
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{activeItem.title}</div>
                {activeItem.caption && (
                  <div className="text-xs text-white/70 truncate">{activeItem.caption}</div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {items.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prev}
                      className="w-9 h-9 rounded-[6px] border border-white/20 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="Previous screenshot"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs text-white/80 tabular-nums px-1.5">
                      {(activeIndex ?? 0) + 1} / {items.length}
                    </span>
                    <button
                      type="button"
                      onClick={next}
                      className="w-9 h-9 rounded-[6px] border border-white/20 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                      aria-label="Next screenshot"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={close}
                  className="w-9 h-9 rounded-[6px] border border-white/20 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer ml-1 transition-colors"
                  aria-label="Close full-screen preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Full-Screen Image Canvas */}
            <div
              className="flex-1 flex items-center justify-center p-3 sm:p-6 overflow-auto"
              onClick={(e) => {
                if (e.target === e.currentTarget) close();
              }}
            >
              <img
                src={activeItem.src}
                alt={activeItem.alt}
                className="max-w-[96vw] max-h-[86vh] w-auto h-auto object-contain rounded-[8px] shadow-2xl border border-white/15 animate-scale-in"
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
