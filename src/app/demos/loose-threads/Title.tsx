"use client";

import { useEffect, useState } from "react";
import Stitched from "./Stitched";

/** The page title, sewn once when the page opens. */
export default function Title() {
  const [size, setSize] = useState(0);
  // The words are about 6.5 times as wide as the letters are high.
  useEffect(() => {
    const fit = () => setSize(Math.round(Math.min(132, (document.documentElement.clientWidth - 36) / 6.6)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return <h1 style={{ minHeight: "min(172px, 19vw)" }}>{size > 0 ? <Stitched text="Loose threads" tone="gold" size={size} room={9999} enter /> : "Loose threads"}</h1>;
}
