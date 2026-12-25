import { SELLERS } from "./lib/types.ts";
import type { Money } from "./lib/types.ts";
import styles from "./pay.module.css";

/** The same jars without 3D, for browsers that cannot draw it. */
export default function Flat({ paid, wanted }: { paid: Money; wanted: Money }) {
  return (
    <div className={styles.flat} aria-hidden="true">
      {SELLERS.map((s) => {
        const share = Math.min(1.35, paid[s] / wanted[s]);
        return (
          <div key={s} className={styles.flatJar}>
            <span className={styles.flatWrong} style={{ height: `${share * 70}%` }} />
            <span className={styles.flatCoins} style={{ height: `${Math.min(1, share) * 70}%` }} />
            <span className={styles.flatLine} />
          </div>
        );
      })}
    </div>
  );
}
