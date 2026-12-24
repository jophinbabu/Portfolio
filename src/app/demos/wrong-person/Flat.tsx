import type { CSSProperties } from "react";
import type { View } from "./lib/words.ts";
import styles from "./person.module.css";

/** The building without WebGL. Also the small one next to the results on a phone. */
export default function Flat({ windows, print, small }: { windows: View[]; print: string; small?: boolean }) {
  return (
    <div className={small ? styles.small : styles.flat} aria-hidden>
      {windows.map((w, i) => (
        <i key={i} data-wrong={w.wrong || undefined}>
          <b style={{ height: `${Math.round((1 - w.open) * 100)}%`, backgroundImage: print ? `url(${print})` : undefined, "--c": i % 6, "--r": Math.floor(i / 6) } as CSSProperties} />
        </i>
      ))}
    </div>
  );
}
