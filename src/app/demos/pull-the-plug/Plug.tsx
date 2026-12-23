import styles from "./plug.module.css";

/** A UK and Gulf style wall socket with the agent's power lead. */
export default function Plug({ on, urgent, onClick }: { on: boolean; urgent: boolean; onClick: () => void }) {
  const cable = on ? "M364 138 C364 250 262 142 206 186 S60 206 60 312" : "M234 226 C250 296 158 300 128 250 S60 226 60 312";
  return (
    <button type="button" className={styles.plug} data-on={on} data-urgent={urgent} onClick={onClick}>
      <svg viewBox="0 0 460 310" aria-hidden>
        <rect x="300" y="22" width="128" height="132" rx="12" fill="#fff" stroke="#9aa9a3" strokeWidth="2" />
        <g fill="#10201d"><rect x="357" y="44" width="14" height="28" rx="2" /><rect x="326" y="104" width="27" height="13" rx="2" /><rect x="375" y="104" width="27" height="13" rx="2" /></g>
        <path className={styles.cable} d={cable} fill="none" stroke="#b83b0b" strokeWidth="15" />
        <path className={styles.cable} d={cable} fill="none" stroke="#f4571a" strokeWidth="11" />
        <g className={styles.head}>
          <g className={styles.pins} fill="#c9a24b" stroke="#8a6a22"><rect x="357" y="16" width="14" height="30" /><rect x="328" y="24" width="13" height="22" /><rect x="387" y="24" width="13" height="22" /></g>
          <path d="M332 40h64a20 20 0 0 1 20 20v40a40 40 0 0 1-40 40h-24a40 40 0 0 1-40-40V60a20 20 0 0 1 20-20Z" fill="#f4571a" stroke="#b83b0b" strokeWidth="2.5" />
          <path d="M346 62h36M346 74h36M346 86h36" stroke="#b83b0b" strokeWidth="4" strokeLinecap="round" />
        </g>
      </svg>
      <span>{on ? (urgent ? "Pull it now" : "Pull the plug") : "Plug it back in"}</span>
    </button>
  );
}
