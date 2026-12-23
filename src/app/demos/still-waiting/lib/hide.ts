import { all, get, moment } from "./hl7.ts";
import type { Message } from "./hl7.ts";

/**
 * Hides who the patient is, so a message can go to a vendor. The shape stays: a number with 14 digits keeps 14 digits
 * and lost zeros stay lost, because that is often the mistake itself. Order numbers stay too, so the vendor can find the message.
 */
const PEOPLE: Record<string, { names?: number[]; numbers?: number[]; dates?: number[]; texts?: number[] }> = {
  PID: { numbers: [2, 3, 4, 18, 19, 20, 21], names: [5, 6, 9], dates: [7, 29], texts: [11, 12, 13, 14, 23] },
  PV1: { numbers: [5, 19, 50], names: [7, 8, 9, 17, 52] }, PV2: { names: [13] }, PD1: { names: [4] },
  NK1: { names: [2, 30], texts: [4, 5, 6, 31, 32], numbers: [12, 33], dates: [16] },
  GT1: { numbers: [2, 12, 19], names: [3, 4], texts: [5, 6, 7, 16, 17], dates: [8] }, IN1: { numbers: [2, 36, 49], names: [16], texts: [19], dates: [18] }, IN2: { numbers: [1, 2, 6, 8, 61, 63] },
  ORC: { names: [10, 11, 12, 19], texts: [14] }, OBR: { names: [10, 16, 28, 32, 33, 34, 35], texts: [17] }, OBX: { names: [16] }, TXA: { names: [5, 9, 10, 11] }, ROL: { names: [4] }, DG1: { names: [16] }, PR1: { names: [8, 11, 12] }, AL1: {}, MRG: { numbers: [1, 2, 3, 4, 5], names: [7] },
};
const FREE: Record<string, number[]> = { NTE: [3], OBX: [5], OBR: [13, 31], DG1: [4], PV2: [3], TXA: [], AL1: [5], MSA: [3], ERR: [8] };

export function hide(m: Message): Message {
  const { part, repeat } = m.marks, seen: string[] = [], turn = digitTurner(), born = moment(get(m, "PID-7")), idYear = born && get(m, "PID-19").replace(/\D/g, "").slice(3, 7) === String(born.year);
  const parts = (value: string, change: (p: string, i: number) => string) => value.split(repeat).map((r) => r.split(part).map((p, i) => (p === "" || p === '""' ? p : change(p, i))).join(part)).join(repeat);
  // The first part of an ID is the number. What follows says who gave it, and that is no secret.
  const number = (value: string, field: string) => parts(value, (p, i) => { if (i || !/\d/.test(p)) return i ? p : "HIDDEN"; seen.push(p); return field === "PID19" ? emirates(p) : turn(p); });
  const emirates = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("784") && idYear ? p.slice(0, spot(p, 7)) + turn(p.slice(spot(p, 7))) : d.startsWith("784") ? p.slice(0, spot(p, 3)) + turn(p.slice(spot(p, 3))) : turn(p); };
  const spot = (p: string, n: number) => { let k = 0; for (let i = 0; i < p.length; i++) { if (/\d/.test(p[i])) k++; if (k === n) return i + 1; } return p.length; };
  const staff = new Set(["PV1", "PV2", "PD1", "ORC", "OBR", "OBX", "TXA", "ROL", "DG1", "PR1"]);
  const name = (value: string, segment: string) => parts(value, (p, i) => { const person = staff.has(segment), id = person ? i === 0 : false; if (id && /\d/.test(p)) { seen.push(p); return turn(p); } const at = person ? i - 1 : i; if (at < 0 || at > 5) return at < 0 ? "HIDDEN" : p; seen.push(p); return at === 0 ? (person ? "STAFF" : "PATIENT") : at === 1 ? "HIDDEN" : "X"; });
  // The year stays, because normal ranges depend on age. A date that cannot be read stays unreadable.
  const date = (value: string) => { if (!value || value === '""') return value; seen.push(value, value.slice(0, 8)); const t = moment(value); if (t) return `${t.year}0101${"0".repeat(Math.max(0, t.size - 8))}`.slice(0, Math.max(4, t.size)) + t.zone; return /^\d{8}/.test(value) ? `${value.slice(0, 4)}9999${value.slice(8)}` : value.replace(/\d/g, "9").replace(/[A-Za-z]/g, "X"); };
  const segments = m.segments.map((s) => {
    const p = PEOPLE[s.name]; if (s.name.startsWith("Z")) return { ...s, fields: s.fields.map((f, i) => (i && f ? "HIDDEN" : f)) }; if (!p) return s;
    return { ...s, fields: s.fields.map((f, i) => (!i || !f ? f : p.numbers?.includes(i) ? number(f, s.name + i) : p.names?.includes(i) ? name(f, s.name) : p.dates?.includes(i) ? date(f) : p.texts?.includes(i) ? parts(f, () => "HIDDEN") : f)) };
  });
  // Notes can repeat a name or a number that was hidden above.
  const words = [...new Set(seen.flatMap((w) => [w, ...(/\d/.test(w) ? [w.replace(/^\D*0*/, "")] : w.split(/[\s,.-]+/))]))].filter((w) => w.length > 2).sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), find = words.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join("|")})(?![\\p{L}\\p{N}])`, "giu") : null;
  const clean = (text: string) => { const t = find ? text.replace(find, (w) => (/\d/.test(w) ? turn(w) : "HIDDEN")) : text; return t.replace(/\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}[./-]\d{1,2}[./-]\d{1,2})\b/g, "HIDDEN").replace(/\+?\d[\d\s()-]{7,}\d/g, "HIDDEN").replace(/\d{5,}/g, (w) => turn(w)).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "HIDDEN"); };
  const numeric = new Set(["NM", "SN", "DT", "TM", "TS"]);
  return { ...m, broken: m.broken.map((b) => ({ ...b, text: clean(b.text) })), segments: segments.map((s) => ({ ...s, fields: s.fields.map((f, i) => (FREE[s.name]?.includes(i) && f && !(s.name === "OBX" && numeric.has(s.fields[2])) ? clean(f) : f)) })) };
}
/** True if somebody should read the notes once before sharing. */
export const hasNotes = (m: Message) => all(m, "NTE").length > 0 || m.broken.length > 0 || all(m, "OBX").some((s) => /^(TX|FT|ST|ED)$/.test(s.fields[2] ?? "") && (s.fields[5] ?? "").length > 12);

/** The first number becomes 1111, the second 2222, so nobody takes them for real ones. Zeros at the front stay. */
function digitTurner() {
  const done = new Map<string, string>();
  return (value: string) => { const old = done.get(value); if (old) return old; const d = String(1 + (done.size % 9)); let lead = true; const out = value.replace(/\d/g, (c) => { if (lead && c === "0") return "0"; lead = false; return d; }); done.set(value, out); return out; };
}
