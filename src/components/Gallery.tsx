"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRef, useState } from "react";

export type Shot = { src: string; alt: string; width: number; height: number };

export default function Gallery({ title, shots }: { title: string; shots: readonly Shot[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = (by: number) => setIndex((i) => (i + by + shots.length) % shots.length);
  const shot = shots[index];

  const open = (i: number) => {
    setIndex(i);
    dialog.current?.showModal();
  };

  return (
    <>
      <ul className="thumbs" aria-label={`${title} screenshots`}>
        {shots.map((s, i) => (
          <li key={s.src}>
            <button type="button" onClick={() => open(i)} aria-label={`Enlarge: ${s.alt}`}>
              <Image src={s.src} alt="" width={s.width} height={s.height} sizes="280px" />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        className="viewer"
        aria-label={`${title} screenshots`}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        <div className="viewer-frame">
          <Image key={shot.src} src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} sizes="90vw" />
        </div>
        <div className="viewer-bar">
          <p aria-live="polite">{shot.alt}</p>
          {shots.length > 1 && (
            <>
              <button type="button" onClick={() => step(-1)} aria-label="Previous image"><ChevronLeft aria-hidden /></button>
              <button type="button" onClick={() => step(1)} aria-label="Next image"><ChevronRight aria-hidden /></button>
            </>
          )}
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close"><X aria-hidden /></button>
        </div>
      </dialog>
    </>
  );
}
