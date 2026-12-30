"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { useRef, useState } from "react";

export type Shot = { src: string; alt: string; width: number; height: number };

type Props = {
  title: string;
  shots: readonly Shot[];
  /** Positions in `shots` to show as large previews beside the button. */
  preview?: readonly number[];
  /** Links to show beside the button. */
  children?: React.ReactNode;
};

export default function Gallery({ title, shots, preview = [], children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = (by: number) => setIndex((i) => (i + by + shots.length) % shots.length);
  const shot = shots[index];

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };

  return (
    <div className="gallery">
      {preview.length > 0 && (
        <ul className="previews">
          {preview.map((i) => (
            <li key={shots[i].src}>
              <button type="button" onClick={() => open(i)} aria-label={`Enlarge: ${shots[i].alt}`}>
                <Image src={shots[i].src} alt="" fill sizes="(max-width: 820px) 60vw, 380px" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="gallery-actions">
        {children}
        <button type="button" className="button button-view" onClick={() => open(0)} aria-label={`View ${title} screenshots`}>
          <Expand size={18} aria-hidden />
          {shots.length > 1 ? <span><span className="wide-only">View all </span>{shots.length} images</span> : "View full image"}
        </button>
      </div>
      <dialog
        ref={dialog}
        className="viewer"
        aria-label={`${title} screenshots`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        <div className="viewer-frame" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
          <Image key={shot.src} src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} sizes="90vw" />
        </div>
        <div className="viewer-bar">
          <p aria-live="polite">
            {shot.alt}
            {shots.length > 1 && <span className="viewer-count">{index + 1} of {shots.length}</span>}
          </p>
          {shots.length > 1 && (
            <>
              <button type="button" onClick={() => step(-1)} aria-label="Previous image"><ChevronLeft aria-hidden /></button>
              <button type="button" onClick={() => step(1)} aria-label="Next image"><ChevronRight aria-hidden /></button>
            </>
          )}
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close"><X aria-hidden /></button>
        </div>
      </dialog>
    </div>
  );
}
