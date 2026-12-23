/** Reads and writes HL7 v2 messages, the pipe-and-hat text that hospital systems send to each other. */
export type Marks = { field: string; part: string; repeat: string; escape: string; sub: string };
export type Segment = { name: string; /** fields[1] is the first field, as in "PID-1". For MSH, field 1 is the mark itself. */ fields: string[]; line: number };
export type Message = { marks: Marks; segments: Segment[]; /** Lines that are not a segment, mostly the rest of a note with a line break in it. */ broken: { line: number; text: string }[] };

export const NORMAL: Marks = { field: "|", part: "^", repeat: "~", escape: "\\", sub: "&" };

/** Returns null if the text is not an HL7 v2 message at all. */
export function parse(text: string): Message | null {
  // Systems wrap a message in two control characters when they send it. People copy them along.
  const lines = text.replace(/^\uFEFF/, "").replace(/[\u000b\u001c]/g, "").split(/\r\n|\r|\n/), start = lines.findIndex((l) => l.trim());
  if (start < 0 || !/^MSH[^\w\s]/.test(lines[start].trimStart())) return null;
  const head = lines[start].trimStart(), field = head[3], signs = head.slice(4).split(field)[0], marks: Marks = { field, part: signs[0] ?? "^", repeat: signs[1] ?? "~", escape: signs[2] ?? "\\", sub: signs[3] ?? "&" };
  const segments: Segment[] = [], broken: Message["broken"] = [];
  lines.forEach((raw, i) => {
    const l = i === start ? head : raw; if (i < start || !l.trim()) return;
    if (!/^[A-Z][A-Z0-9]{2}$/.test(l.slice(0, 3)) || (l.length > 3 && l[3] !== field)) { broken.push({ line: i + 1, text: l }); return; }
    const parts = l.split(field), name = parts[0];
    segments.push({ name, fields: name === "MSH" ? ["MSH", field, ...parts.slice(1)] : parts, line: i + 1 });
  });
  return { marks, segments, broken };
}
export const write = (m: Message) => m.segments.map((s) => (s.name === "MSH" ? ["MSH", ...s.fields.slice(2)] : s.fields).join(m.marks.field)).join("\n");

/** A place in a message, as people write it: PID-3, PID-3.4 or OBX[2]-5. */
export type Place = { segment: string; nth: number; field: number; part: number };
export function place(text: string): Place {
  const f = /^([A-Z][A-Z0-9]{2})(?:\[(\d+)\])?-(\d+)(?:\.(\d+))?$/.exec(text); if (!f) throw new Error(`Not a place in a message: ${text}`);
  return { segment: f[1], nth: Number(f[2] ?? 1), field: Number(f[3]), part: Number(f[4] ?? 0) };
}
export const all = (m: Message, name: string) => m.segments.filter((s) => s.name === name);
export function get(m: Message, at: string): string {
  const p = place(at), value = all(m, p.segment)[p.nth - 1]?.fields[p.field] ?? ""; if (!p.part) return value;
  return value.split(m.marks.repeat)[0].split(m.marks.part)[p.part - 1] ?? "";
}
/** Gives back a changed copy. */
export function set(m: Message, at: string, value: string): Message {
  const p = place(at), target = all(m, p.segment)[p.nth - 1]; if (!target) return m;
  const fields = [...target.fields]; while (fields.length <= p.field) fields.push("");
  if (!p.part) fields[p.field] = value;
  else { const rest = fields[p.field].split(m.marks.repeat), parts = rest[0].split(m.marks.part); while (parts.length < p.part) parts.push(""); parts[p.part - 1] = value; fields[p.field] = [parts.join(m.marks.part), ...rest.slice(1)].join(m.marks.repeat); }
  return { ...m, segments: m.segments.map((s) => (s === target ? { ...s, fields } : s)) };
}
/** Turns "\T\" back into "&" and so on. */
export function plain(m: Message, value: string): string {
  const { escape: e, field, part, repeat, sub } = m.marks, map: Record<string, string> = { F: field, S: part, R: repeat, E: e, T: sub, ".br": " " };
  return value.split(e).map((bit, i, a) => (i % 2 && i < a.length - 1 ? (map[bit] ?? "") : bit)).join("");
}

export type Moment = { year: number; month: number; day: number; hour: number; minute: number; second: number; zone: string; size: number };
/** 20261224071530+0400 and its shorter forms. Null if the date cannot exist. */
export function moment(text: string): Moment | null {
  const f = /^(\d{4})(?:(\d{2})(?:(\d{2})(?:(\d{2})(\d{2})(?:(\d{2})(?:\.\d{1,4})?)?)?)?)?([+-]\d{4})?$/.exec(text); if (!f) return null;
  const n = (i: number, or: number) => (f[i] === undefined ? or : Number(f[i])), t = { year: n(1, 0), month: n(2, 1), day: n(3, 1), hour: n(4, 0), minute: n(5, 0), second: n(6, 0), zone: f[7] ?? "", size: text.replace(/[-+.].*$/, "").length };
  const real = new Date(Date.UTC(t.year, t.month - 1, t.day)); return real.getUTCFullYear() === t.year && real.getUTCMonth() === t.month - 1 && real.getUTCDate() === t.day && t.hour < 24 && t.minute < 60 && t.second < 60 ? t : null;
}
/** Minutes since 1970 as written on the clock. The zone is left out, so only compare times of one message. */
export const clock = (t: Moment) => Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) / 60000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function say(text: string): string {
  const t = moment(text); if (!t) return text; const day = t.size >= 8 ? `${t.day} ${MONTHS[t.month - 1]} ${t.year}` : t.size >= 6 ? `${MONTHS[t.month - 1]} ${t.year}` : `${t.year}`;
  return t.size >= 12 ? `${day}, ${String(t.hour).padStart(2, "0")}:${String(t.minute).padStart(2, "0")}` : day;
}
