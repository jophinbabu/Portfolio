import { all, clock, get, moment, plain, say, set } from "./hl7.ts";
import type { Message } from "./hl7.ts";

/** What the hospital knows besides the message: its patients, its tests and the pictures in the X-ray archive. */
export type Patient = { number: string; family: string; given: string; born: string; emiratesId?: string };
export type Picture = { accession: string; patient: string; born: string };
export type Known = { patients: Patient[]; /** Test codes the doctor's system can show. */ tests: { code: string; name: string }[]; /** The lab's own codes, and what they mean. */ map: Record<string, string>; pictures: Picture[] };
export type Case = { message: Message; known?: Known };
export type Finding = {
  id: string; /** stop: the message is refused or gets lost. look: it arrives, but something is missing or odd. */ level: "stop" | "look"; at: string;
  title: string; why: string; fix: string; who: "us" | "sender"; rule: keyof typeof RULES;
  /** Only there when the right value is certain. */ repair?: { label: string; run: (c: Case) => Case };
};
export const RULES = {
  hl7: "HL7 version 2.5.1",
  dubai: "Dubai Health Authority, NABIDH integration guide",
  twice: "Two matching details per patient, as JCI asks",
  safe: "Good practice for lab results",
};
const LABEL: Record<string, string> = { "PID-3": "patient number", "PID-5": "patient name", "PID-7": "date of birth" };
const RESULT_STATUS = ["C", "D", "F", "I", "N", "O", "P", "R", "S", "U", "W", "X"], SEX = ["A", "F", "M", "N", "O", "U"], NUMBER = /^[+-]?\d+(\.\d+)?$|^[+-]?\.\d+$/;
const same = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase(), bare = (s: string) => s.replace(/[^A-Za-z0-9]/g, "").toUpperCase(), noZeros = (s: string) => s.replace(/^0+/, "");
const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);

/** Reads "3.5-5.1", "<5" and ">60". */
export function range(text: string): { low: number; high: number } | null {
  const f = /^\s*(-?\d+(?:\.\d+)?)\s*(?:-|to)\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text); if (f) return { low: Number(f[1]), high: Number(f[2]) };
  const g = /^\s*(<=?|>=?)\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text); return g ? (g[1][0] === "<" ? { low: -Infinity, high: Number(g[2]) } : { low: Number(g[2]), high: Infinity }) : null;
}
/** An Emirates ID has 15 digits and starts with 784, the country number of the UAE. */
export function emiratesId(text: string): "good" | "dashes" | "length" | "start" | "signs" {
  const digits = text.replace(/[-\s]/g, ""); if (!/^\d*$/.test(digits)) return "signs"; if (digits.length !== 15) return "length"; if (!digits.startsWith("784")) return "start"; return digits === text ? "good" : "dashes";
}

export function check(c: Case, dubai = goesToDubai(c.message)): Finding[] {
  const m = c.message, out: Finding[] = [], add = (f: Finding) => out.push(f), type = get(m, "MSH-9.1"), event = get(m, "MSH-9.2");
  for (const b of m.broken) add({ id: "broken-line", level: "stop", at: `Line ${b.line}`, title: "A line is broken in two", why: `Line ${b.line} does not start with a segment name. Mostly this is the rest of a note that has a line break inside. Everything after it can get lost.`, fix: "The sender must replace line breaks inside a text with \\.br\\ before it sends.", who: "sender", rule: "hl7" });
  const need = (at: string, what: string, level: Finding["level"] = "stop") => { if (!get(m, at).trim()) add({ id: `missing-${at}`, level, at, title: `The ${what} is missing`, why: `${at} is empty. A message needs it${level === "stop" ? ", so many systems refuse a message without it" : ""}.`, fix: `The sender must fill in ${at}.`, who: "sender", rule: "hl7" }); };
  need("MSH-9", "message type"); need("MSH-10", "message number"); need("MSH-11", "processing mode"); need("MSH-12", "HL7 version"); need("MSH-7", "time of sending");
  if (get(m, "MSH-11.1") === "T" || get(m, "MSH-11.1") === "D") add({ id: "test-mode", level: "stop", at: "MSH-11", title: "It is marked as a test", why: `MSH-11 is ${get(m, "MSH-11.1")}. Live systems leave out test messages, often without telling anyone.`, fix: "If this is a real patient, the sender must set MSH-11 to P.", who: "sender", rule: "hl7" });
  times(m, add);

  if (!all(m, "PID").length) { if (/^(ADT|ORM|OMG|OML|ORU|MDM|RDE|VXU)$/.test(type)) add({ id: "no-patient", level: "stop", at: "PID", title: "There is no patient in it", why: "The PID line is missing, so nobody can tell whose message this is.", fix: "The sender must add the PID line.", who: "sender", rule: "hl7" }); }
  else patient(c, add, dubai);
  if (type === "ORU") results(c, add); else if (type === "ORM" || type === "OMG") picture(c, add);
  if (dubai) nabidh(c, add, event);
  // The most serious first, then in the order of the message.
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "stop" ? -1 : 1));
}
/** NABIDH is Dubai's shared health record. Messages for it have extra rules. */
export const goesToDubai = (m: Message) => /NABIDH|DHA/i.test(`${get(m, "MSH-5")} ${get(m, "MSH-6")}`);

type Add = (f: Finding) => void;
function times(m: Message, add: Add) {
  const fields: [string, number[]][] = [["MSH", [7]], ["PID", [7]], ["PV1", [44, 45]], ["EVN", [2]], ["OBR", [7, 8, 14, 22]], ["OBX", [14]]], sent = moment(get(m, "MSH-7"));
  for (const [name, numbers] of fields) all(m, name).forEach((s, i) => numbers.forEach((n) => {
    const value = (s.fields[n] ?? "").split(m.marks.part)[0], at = `${name}${i ? `[${i + 1}]` : ""}-${n}`; if (!value || value === '""') return; const t = moment(value);
    if (!t) add({ id: "bad-time", level: "stop", at, title: "A date cannot be read", why: `${at} says "${value}". HL7 writes dates as year, month, day without dashes, for example 20261224.`, fix: "The sender must send the date in that form.", who: "sender", rule: "hl7" });
    // Clocks of two systems differ a little, so a few minutes are fine.
    else if (sent && t.size >= 8 && clock(t) > clock(sent) + (t.size >= 12 ? 10 : 1440) && (!t.zone || !sent.zone || t.zone === sent.zone) && !(name === "PV1")) add({ id: "future-time", level: "look", at, title: "A time lies in the future", why: `${at} is ${say(value)}, but the message was sent on ${say(get(m, "MSH-7"))}. One of the two clocks is probably wrong.`, fix: "Compare the clocks of both systems.", who: "sender", rule: "safe" });
  }));
}
function patient({ message: m, known }: Case, add: Add, dubai: boolean) {
  const number = get(m, "PID-3.1") || get(m, "PID-2.1"), family = get(m, "PID-5.1"), given = get(m, "PID-5.2"), born = get(m, "PID-7").slice(0, 8), sex = get(m, "PID-8.1");
  if (!number && !(dubai && get(m, "PID-19"))) add({ id: "no-number", level: "stop", at: "PID-3", title: "The patient has no number", why: "PID-3 is empty. The next system finds the patient by this number.", fix: "The sender must put the patient number in PID-3.", who: "sender", rule: "hl7" });
  const gone = ([["PID-5", family], ["PID-7", born]] as const).filter(([, v]) => !v).map(([at]) => at);
  if (gone.length) add({ id: "one-detail", level: "look", at: gone[0], title: `The ${list(gone.map((g) => LABEL[g]))} ${gone.length > 1 ? "are" : "is"} missing`, why: "With the number alone, one wrong digit can put a result into the file of another patient.", fix: "Ask the sender to send the number, the name and the date of birth.", who: "sender", rule: "twice" });
  if (sex && !SEX.includes(sex)) add({ id: "sex-code", level: "look", at: "PID-8", title: "The code for sex is not known", why: `PID-8 is "${sex}". HL7 knows ${list(SEX)}. Normal ranges often depend on it.`, fix: "The sender must translate its own code.", who: "sender", rule: "hl7" });
  if (!known || !number) return;
  const exact = known.patients.find((p) => p.number === number);
  if (exact) {
    const wrong = [family && !same(family, exact.family) && "family name", born && born !== exact.born && "date of birth"].filter(Boolean) as string[];
    if (wrong.length) add({ id: "other-person", level: "stop", at: "PID-3", title: "This may be another patient", why: `The number ${number} belongs to someone with a different ${list(wrong)}. Filing it could harm two patients.`, fix: "Do not send it on. Call the lab and check the label on the tube.", who: "sender", rule: "twice" });
    return;
  }
  // A repair is offered only if the name and the date of birth both fit exactly one patient.
  const twins = known.patients.filter((p) => same(p.family, family) && same(p.given, given) && p.born === born), near = twins.filter((p) => noZeros(bare(p.number)) === noZeros(bare(number))), hit = twins.length === 1 && near.length === 1 ? near[0] : null;
  add({ id: "unknown-patient", level: "stop", at: "PID-3", title: "Nobody has this patient number", why: hit ? `The lab sent ${number}. In the hospital system this patient is ${hit.number}. The zeros at the front got lost, so the system finds nobody.` : `The number ${number} is not in the hospital system.`,
    fix: hit ? `Fill patient numbers up to ${hit.number.length} digits before they go to the doctor's system.` : "Look the patient up by name and date of birth, and find out where the number comes from.", who: hit ? "us" : "sender", rule: "twice",
    repair: hit ? { label: `Fill up the number to ${hit.number.length} digits`, run: (c) => ({ ...c, message: set(c.message, "PID-3.1", hit.number) }) } : undefined });
}
function results({ message: m, known }: Case, add: Add) {
  const orders = all(m, "OBR"), rows = all(m, "OBX");
  if (!orders.length) add({ id: "no-order", level: "stop", at: "OBR", title: "The order is missing", why: "A result message needs an OBR line that says which test was asked for.", fix: "The sender must add the OBR line.", who: "sender", rule: "hl7" });
  orders.forEach((_, i) => { const at = `OBR${i ? `[${i + 1}]` : ""}-4`; if (!get(m, at)) add({ id: "no-test-name", level: "stop", at, title: "Nobody can tell which test this is", why: `${at} is empty.`, fix: "The sender must name the test.", who: "sender", rule: "hl7" }); });
  if (!rows.length) add({ id: "no-result", level: "look", at: "OBX", title: "There is no result in it", why: "The message names a test but has no OBX line with a value.", fix: "Check if the lab has released the result.", who: "sender", rule: "hl7" });
  rows.forEach((_, i) => {
    const o = `OBX${i ? `[${i + 1}]` : ""}`, kind = get(m, `${o}-2`), value = get(m, `${o}-5`), status = get(m, `${o}-11`), code = get(m, `${o}-3.1`), name = plain(m, get(m, `${o}-3.2`)) || code || `Result ${i + 1}`, units = get(m, `${o}-6.1`), normal = get(m, `${o}-7`), flag = get(m, `${o}-8.1`);
    if (!get(m, `${o}-3`)) add({ id: "no-test-name", level: "stop", at: `${o}-3`, title: "Nobody can tell which test this is", why: `${o}-3 is empty, so the value ${value} belongs to nothing.`, fix: "The sender must name the test.", who: "sender", rule: "hl7" });
    if (value && !kind) add({ id: "no-kind", level: "stop", at: `${o}-2`, title: "The kind of value is missing", why: `${o}-2 must say if "${value.slice(0, 24)}" is a number, a text or a code.`, fix: "The sender must fill in the kind, for example NM for a number.", who: "sender", rule: "hl7" });
    if (!status) add({ id: "no-status", level: "stop", at: `${o}-11`, title: "Is this result final?", why: `${o}-11 is empty. It must say if the result is final, early or corrected.`, fix: "The sender must send the status, for example F for final.", who: "sender", rule: "hl7" });
    else if (!RESULT_STATUS.includes(status)) add({ id: "odd-status", level: "stop", at: `${o}-11`, title: "The status is not known", why: `${o}-11 is "${status}". HL7 knows ${list(RESULT_STATUS)}.`, fix: "The sender must use one of these letters.", who: "sender", rule: "hl7" });
    else if (status === "W" || status === "D") add({ id: "taken-back", level: "look", at: `${o}-11`, title: "The lab takes a result back", why: `${name} is marked ${status === "W" ? "as posted wrongly, for example for the wrong patient" : "to be deleted"}. A doctor may have used the old value already.`, fix: "Tell the doctor who saw it.", who: "us", rule: "safe" });
    if (kind === "NM" && value && !NUMBER.test(value.trim())) {
      const sign = /^\s*(<=|>=|<|>)\s*(\d+(?:\.\d+)?)\s*$/.exec(value);
      add({ id: "not-a-number", level: "stop", at: `${o}-5`, title: `"${value.slice(0, 24)}" is not a plain number`, why: `The lab says a plain number follows (NM), but sends "${value.slice(0, 24)}". ${sign ? `The sign ${sign[1]} makes it a text, so the result is refused or shows up empty.` : "The next system cannot store it."}`,
        fix: sign ? `Send it as a number with a sign: kind SN, value ${sign[1]}${m.marks.part}${sign[2]}.` : "The sender must send text as ST or TX.", who: "sender", rule: "hl7",
        repair: sign ? { label: "Send it as a number with a sign", run: (c) => ({ ...c, message: set(set(c.message, `${o}-2`, "SN"), `${o}-5`, `${sign[1]}${m.marks.part}${sign[2]}`) }) } : undefined });
    }
    const n = kind === "NM" && NUMBER.test(value.trim()) ? Number(value) : null, r = range(normal);
    if (n !== null && !units) add({ id: "no-units", level: "look", at: `${o}-6`, title: `${name} has no unit`, why: `${value} of what? The same test can come in mmol/L or in mg/dL.`, fix: "The sender must send the unit.", who: "sender", rule: "safe" });
    if (n !== null && !normal) add({ id: "no-range", level: "look", at: `${o}-7`, title: `${name} has no normal range`, why: "The doctor sees a number, but not what is normal for this lab.", fix: "The sender must send the normal range.", who: "sender", rule: "safe" });
    if (n !== null && r && (n < r.low || n > r.high) && (!flag || flag === "N")) add({ id: "no-flag", level: "look", at: `${o}-8`, title: `${name} is outside the normal range, but not marked`, why: `${value} ${units} is ${n > r.high ? "above" : "below"} ${normal}, and ${flag ? "the message calls it normal" : "nothing marks it"}. The doctor's screen will not warn anyone.`, fix: `The sender must mark it with ${n > r.high ? "H" : "L"}.`, who: "sender", rule: "safe" });
    if (known && code) {
      const means = known.map[code] ?? code; if (known.tests.some((t) => t.code === means)) return;
      const guess = known.tests.filter((t) => same(t.name, name)), hit = guess.length === 1 ? guess[0] : null;
      add({ id: "unknown-test", level: "stop", at: `${o}-3`, title: "Nobody knows this test code", why: `The lab calls the test ${code}. The doctor's system has no such code${hit ? `, but it knows ${hit.name} as ${hit.code}` : ""}.`, fix: hit ? `Add ${code} to the list that translates test codes. Let the lab confirm it first.` : "Ask the lab which test this is, and add it to the list that translates test codes.", who: "us", rule: "hl7",
        repair: hit ? { label: `Translate ${code} to ${hit.name}`, run: (c) => (c.known ? { ...c, known: { ...c.known, map: { ...c.known.map, [code]: hit.code } } } : c) } : undefined });
    }
  });
}
/** Does the X-ray archive hold the picture under the same number as the order? */
function picture({ message: m, known }: Case, add: Add) {
  const number = get(m, "OBR-3.1") || get(m, "OBR-2.1"); if (!known || !number || known.pictures.some((p) => p.accession === number)) return;
  const owner = get(m, "PID-3.1"), born = get(m, "PID-7").slice(0, 8), near = known.pictures.filter((p) => bare(p.accession) === bare(number) && p.patient === owner && p.born === born), hit = near.length === 1 ? near[0] : null;
  add({ id: "lost-picture", level: "stop", at: "OBR-3", title: "The picture has another number", why: hit ? `The order says ${number}. The picture says ${hit.accession}. The archive has it, but does not know that they belong together.` : `The archive has no picture with the number ${number}.`, fix: hit ? "Correct the number on the picture. Then let the X-ray machine take it from the work list, not from the keyboard." : "Ask the X-ray room if the picture was sent.", who: "us", rule: "twice",
    repair: hit ? { label: `Join the picture with order ${number}`, run: (c) => (c.known ? { ...c, known: { ...c.known, pictures: c.known.pictures.map((p) => (p === hit || p.accession === hit.accession ? { ...p, accession: number } : p)) } } : c) } : undefined });
}
function nabidh({ message: m, known }: Case, add: Add, event: string) {
  const id = get(m, "PID-19"), version = get(m, "MSH-12.1"), born = moment(get(m, "PID-7")), rule = "dubai" as const, coded = (at: string) => {
    const [code, text, system] = [1, 2, 3].map((n) => get(m, `${at}.${n}`)); if (!code && !text) return; const gone = [!code && "the code", !text && "the name", !system && "the name of the code list"].filter(Boolean) as string[];
    if (gone.length) add({ id: "half-code", level: "stop", at, title: "A code is not complete", why: `NABIDH needs the code, its name and the code list. ${at} lacks ${list(gone)}.`, fix: "The sender must send all three parts.", who: "sender", rule });
  };
  if (version && !/^2\.5(\.1)?$/.test(version)) add({ id: "old-version", level: "stop", at: "MSH-12", title: "NABIDH expects HL7 version 2.5", why: `This message is version ${version}.`, fix: "Translate it to 2.5 before it leaves the hospital.", who: "us", rule });
  if (!get(m, "MSH-4.1")) add({ id: "no-facility", level: "stop", at: "MSH-4", title: "The hospital does not say who it is", why: "MSH-4 must hold the DHA number of the facility, or the name of a shared system.", fix: "Fill in MSH-4.", who: "us", rule });
  const other = get(m, "PID-3").split(m.marks.repeat).some((x) => /^(PPN|GCC)$/.test(x.split(m.marks.part)[4] ?? ""));
  if (!id) { if (!other) add({ id: "no-id", level: "stop", at: "PID-19", title: "The Emirates ID is missing", why: "NABIDH needs the Emirates ID in PID-19. Without one, it needs a passport or GCC number in PID-3.", fix: "Ask the front desk to scan the ID card.", who: "us", rule }); }
  else {
    const state = emiratesId(id), digits = id.replace(/\D/g, ""), row = known?.patients.find((p) => p.number === get(m, "PID-3.1") && p.born === get(m, "PID-7").slice(0, 8)), real = row?.emiratesId && emiratesId(row.emiratesId) === "good" ? row.emiratesId : null;
    if (state === "dashes") add({ id: "id-dashes", level: "stop", at: "PID-19", title: "The Emirates ID has dashes", why: "NABIDH takes the 15 digits only.", fix: "Remove the dashes before sending.", who: "us", rule, repair: { label: "Remove the dashes", run: (c) => ({ ...c, message: set(c.message, "PID-19", digits) }) } });
    else if (state !== "good") add({ id: "id-wrong", level: "stop", at: "PID-19", title: "The Emirates ID is not complete", why: state === "length" ? `It has ${digits.length} digits. An Emirates ID has 15.` : state === "start" ? "An Emirates ID starts with 784." : "It holds signs that are not digits.", fix: real ? "Take the number from the ID card scan at the front desk, and check the length when someone types it." : "Ask the front desk to read the ID card again.", who: "us", rule, repair: real ? { label: "Take the number from the card scan", run: (c) => ({ ...c, message: set(c.message, "PID-19", real) }) } : undefined });
    else if (born && digits.slice(3, 7) !== String(born.year)) add({ id: "id-year", level: "look", at: "PID-19", title: "The ID and the date of birth do not fit", why: `The ID holds the year ${digits.slice(3, 7)}, the date of birth says ${born.year}. This can be a typing mistake or the ID of a relative.`, fix: "Compare both with the ID card.", who: "us", rule: "twice" });
  }
  if ((all(m, "PV1").length || /^A0[1-8]$/.test(event)) && !get(m, "PV1-19.1")) add({ id: "no-visit", level: "stop", at: "PV1-19", title: "The visit has no number", why: "NABIDH needs a visit number in PV1-19 for everything that belongs to a visit.", fix: "Send the visit number from the hospital system.", who: "us", rule });
  all(m, "DG1").forEach((_, i) => coded(`DG1${i ? `[${i + 1}]` : ""}-3`)); all(m, "OBR").forEach((_, i) => coded(`OBR${i ? `[${i + 1}]` : ""}-4`)); all(m, "OBX").forEach((_, i) => coded(`OBX${i ? `[${i + 1}]` : ""}-3`));
}
export const stops = (f: Finding[]) => f.filter((x) => x.level === "stop");
