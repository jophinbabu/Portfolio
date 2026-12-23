/** The checks a print shop does by eye before it accepts a design, done from the real measurements. */
export type Check = { id: "read" | "letters" | "seam" | "pattern" | "logo" | "logo-colour"; ok: boolean; text: string };
export type Measured = {
  cup: string; ink: string;
  /** Height in mm of the smallest line of text, or null when there is none. */
  smallest: number | null;
  /** Free space in mm between the design and the glued seam. */
  seamGap: number;
  /** How often the pattern repeats around the cup. Zero for a plain cup. */
  repeats: number;
  logo: { px: number; mm: number; cleaned: boolean; tone: string } | null;
};
export const LIMITS = { contrast: 2.5, logo: 1.8, letters: 2, seam: 6, dpi: 300 };

function light(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
export const dpi = (px: number, mm: number) => px / (mm / 25.4);
const one = (n: number) => (Math.floor(n * 10) / 10).toFixed(1);

export function check(m: Measured): Check[] {
  const out: Check[] = [];
  const c = contrast(m.cup, m.ink);
  out.push({ id: "read", ok: c >= LIMITS.contrast, text: c >= LIMITS.contrast ? "The print stands out from the cup colour." : "The print is too close to the cup colour. Pick a lighter or darker one." });
  if (m.smallest !== null) {
    const ok = m.smallest >= LIMITS.letters;
    out.push({ id: "letters", ok, text: ok ? `The smallest text is ${one(m.smallest)} mm tall. It will print cleanly.` : `The smallest text is only ${one(m.smallest)} mm tall. Keep it at ${LIMITS.letters} mm or more, or use a shorter name.` });
  }
  const gap = m.seamGap >= LIMITS.seam;
  out.push({ id: "seam", ok: gap, text: gap ? `The name stays ${one(m.seamGap)} mm away from the glued seam.` : `The name is ${one(m.seamGap)} mm from the glued seam. Leave ${LIMITS.seam} mm.` });
  if (m.repeats) out.push({ id: "pattern", ok: true, text: `The pattern repeats exactly ${m.repeats} times, so it joins at the seam.` });
  if (m.logo) {
    const d = dpi(m.logo.px, m.logo.mm);
    const ok = d >= LIMITS.dpi;
    out.push({ id: "logo", ok, text: (ok ? `The logo prints at ${Math.floor(d)} dpi. That is sharp.` : `The logo prints at ${Math.floor(d)} dpi and will look soft. Ask for a file at least ${Math.ceil((m.logo.mm / 25.4) * LIMITS.dpi)} pixels wide.`) + (m.logo.cleaned ? " Its white background was removed." : "") });
    if (contrast(m.cup, m.logo.tone) < LIMITS.logo) out.push({ id: "logo-colour", ok: false, text: "The logo is hard to see on this cup colour. Print it in one colour, or change the cup." });
  }
  return out;
}
