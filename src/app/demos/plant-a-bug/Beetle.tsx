const LOOKS: [body: string, mark: string, pattern: "split" | "spots" | "bands" | "stripes"][] = [
  ["#0b7a4b", "#7fd6a5", "split"], ["#2446c8", "#b9c8ff", "spots"], ["#b3441a", "#ffc78f", "bands"], ["#7a1f5c", "#f2a6d3", "stripes"], ["#1d6f86", "#a5e4f2", "spots"],
  ["#c22a35", "#25140a", "spots"], ["#3b3a36", "#e9c44a", "bands"], ["#5a7a12", "#dcef8f", "stripes"], ["#4a2f8f", "#cbb8ff", "split"], ["#e08a00", "#25140a", "stripes"],
];

/** One beetle per bug, drawn from three numbers: colour, marking and pattern. */
export default function Beetle({ n, className }: { n: number; className?: string }) {
  const [body, mark, pattern] = LOOKS[n % LOOKS.length];
  return (
    <svg viewBox="0 0 64 74" className={className} aria-hidden>
      <g stroke="#25140a" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M27 9C24 4 19 3 15 5M37 9c3-5 8-6 12-4" />
        <path data-leg="a" d="M19 30 9 25 5 17M16 45H6l-5 6M21 58l-8 6-2 8" />
        <path data-leg="b" d="M45 30l10-5 4-8M48 45h10l5 6M43 58l8 6 2 8" />
      </g>
      <circle cx="32" cy="14" r="6.5" fill="#25140a" />
      <path d="M21 25c0-6 5-8 11-8s11 2 11 8l1 4H20Z" fill={body} stroke="#25140a" strokeWidth="1.6" />
      <ellipse cx="32" cy="46" rx="16.5" ry="21" fill={body} stroke="#25140a" strokeWidth="1.6" />
      {pattern === "spots" && <g fill={mark}><circle cx="24.5" cy="38" r="3.4" /><circle cx="39.5" cy="38" r="3.4" /><circle cx="23" cy="51" r="3.8" /><circle cx="41" cy="51" r="3.8" /></g>}
      {pattern === "bands" && <path d="M17 39c9 4 21 4 30 0M17 52c9 4 21 4 30 0" stroke={mark} strokeWidth="4.5" fill="none" />}
      {pattern === "stripes" && <path d="M25 29c-3 10-3 24 1 34M39 29c3 10 3 24-1 34" stroke={mark} strokeWidth="3.4" fill="none" strokeLinecap="round" />}
      {pattern === "split" && <path d="M22 33c-3 7-3 17 2 24M42 33c3 7 3 17-2 24" stroke={mark} strokeWidth="5" fill="none" strokeLinecap="round" opacity=".75" />}
      <path d="M32 26v41" stroke="#25140a" strokeWidth="1.6" />
    </svg>
  );
}
