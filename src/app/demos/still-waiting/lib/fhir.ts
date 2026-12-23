import { all, get, moment, plain } from "./hl7.ts";
import type { Message } from "./hl7.ts";

/** Translates a lab result from HL7 v2 to FHIR R4, the newer form that apps and Dubai's standard also use. */
type Json = { [key: string]: Json | string | number | boolean | Json[] | string[] | undefined };
/** Table 0085 to FHIR, as in the "v2-to-FHIR" guide of HL7. Letters without a clear partner are left out on purpose. */
const STATUS: Record<string, string> = { F: "final", P: "preliminary", C: "corrected", X: "cancelled", D: "entered-in-error", W: "entered-in-error" }, SEX: Record<string, string> = { F: "female", M: "male", O: "other", U: "unknown", A: "other" };
/** Units that are written the same way in UCUM, the unit list that FHIR asks for. */
const UCUM = new Set(["mmol/L", "umol/L", "nmol/L", "pmol/L", "mg/dL", "g/dL", "g/L", "ng/mL", "ng/L", "pg/mL", "ug/L", "U/L", "%", "mg/L", "mL/min", "fL", "pg", "mm/h", "s", "h", "10*9/L", "10*12/L", "10*3/uL", "10*6/uL"]);

export type Answer = { ok: true; bundle: Json; left: string[] } | { ok: false; why: string };
export function toFhir(m: Message, zone = "+04:00"): Answer {
  if (get(m, "MSH-9.1") !== "ORU") return { ok: false, why: "Only results (ORU) are translated here." };
  const left: string[] = [], rows = all(m, "OBX"), time = (v: string) => { const t = moment(v); if (!t) return undefined; const two = (n: number) => String(n).padStart(2, "0"), day = `${t.year}-${two(t.month)}-${two(t.day)}`; return t.size < 8 ? undefined : t.size < 12 ? day : `${day}T${two(t.hour)}:${two(t.minute)}:${two(t.second)}${t.zone ? `${t.zone.slice(0, 3)}:${t.zone.slice(3)}` : zone}`; };
  const code = (at: string): Json => { const [c, text, system] = [1, 2, 3].map((n) => plain(m, get(m, `${at}.${n}`))); return { ...(c && { coding: [{ ...(system === "LN" && { system: "http://loinc.org" }), code: c, ...(text && { display: text }) }] }), ...(text && { text }) }; };
  if (!rows.length) return { ok: false, why: "There is no result to translate." };
  const born = moment(get(m, "PID-7")), given = [get(m, "PID-5.2"), get(m, "PID-5.3")].filter(Boolean), number = get(m, "PID-3.1");
  const patient: Json = { resourceType: "Patient", id: "patient", ...(number && { identifier: [{ ...(get(m, "PID-3.5") && { type: { text: get(m, "PID-3.5") } }), value: number }] }), ...((get(m, "PID-5.1") || given.length) && { name: [{ ...(get(m, "PID-5.1") && { family: plain(m, get(m, "PID-5.1")) }), ...(given.length && { given }) }] }), ...(SEX[get(m, "PID-8.1")] && { gender: SEX[get(m, "PID-8.1")] }), ...(born && born.size >= 8 && { birthDate: time(get(m, "PID-7").slice(0, 8)) }) };
  const observations: Json[] = []; let stop = "";
  rows.forEach((_, i) => {
    const o = `OBX${i ? `[${i + 1}]` : ""}`, kind = get(m, `${o}-2`), raw = get(m, `${o}-5`), status = STATUS[get(m, `${o}-11`)], units = plain(m, get(m, `${o}-6.1`)), unit: Json = units ? { unit: units, ...(UCUM.has(units) && { system: "http://unitsofmeasure.org", code: units }) } : {};
    if (!status) { stop ||= `The status "${get(m, `${o}-11`)}" in ${o}-11 has no clear partner in FHIR.`; return; }
    let value: Json = {};
    if (kind === "NM") { const n = Number(raw); if (raw.trim() === "" || !Number.isFinite(n)) { stop ||= `${o}-5 is not a number.`; return; } value = { valueQuantity: { value: n, ...unit } }; }
    else if (kind === "SN") { const [sign, a, between, b] = raw.split(m.marks.part), n = Number(a); if (!a || !Number.isFinite(n) || between || b) { stop ||= `${o}-5 is a kind of number that is not translated here.`; return; } value = { valueQuantity: { value: n, ...(/^[<>]=?$/.test(sign) && { comparator: sign }), ...unit } }; }
    else if (kind === "CE" || kind === "CWE") value = { valueCodeableConcept: code(`${o}-5`) }; else if (raw) value = { valueString: plain(m, raw) };
    const r = /^\s*(-?[\d.]+)\s*-\s*(-?[\d.]+)\s*$/.exec(get(m, `${o}-7`)), flag = get(m, `${o}-8.1`), text = plain(m, get(m, `${o}-7`)), when = time(get(m, `${o}-14`)) ?? time(get(m, "OBR-7"));
    observations.push({ resourceType: "Observation", id: `result-${i + 1}`, status, category: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "laboratory" }] }], code: code(`${o}-3`), subject: { reference: "urn:uuid:PATIENT" }, ...(when && { effectiveDateTime: when }), ...value, ...(/^(H|HH|L|LL|N|A|AA)$/.test(flag) && { interpretation: [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", code: flag }] }] }), ...(text && { referenceRange: [{ ...(r && { low: { value: Number(r[1]), ...unit }, high: { value: Number(r[2]), ...unit } }), text }] }) });
  });
  if (stop) return { ok: false, why: stop };
  for (const s of m.segments) if (!["MSH", "PID", "OBR", "OBX"].includes(s.name) && !left.includes(s.name)) left.push(s.name);
  const final = observations.every((o) => o.status === "final" || o.status === "corrected"), report: Json = { resourceType: "DiagnosticReport", id: "report", status: final ? "final" : "partial", code: code("OBR-4"), subject: { reference: "urn:uuid:PATIENT" }, ...(time(get(m, "OBR-22")) && time(get(m, "OBR-22"))!.length > 10 && { issued: time(get(m, "OBR-22")) }), ...(get(m, "OBR-3.1") && { identifier: [{ value: get(m, "OBR-3.1") }] }), result: observations.map((_, i) => ({ reference: `urn:uuid:RESULT${i}` })) };
  // Fixed ids keep the output the same for the same message.
  const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, entries = [patient, report, ...observations].map((resource, i) => ({ fullUrl: `urn:uuid:${uuid(i + 1)}`, resource }));
  const text = JSON.stringify({ resourceType: "Bundle", type: "collection", entry: entries }).replaceAll("urn:uuid:PATIENT", `urn:uuid:${uuid(1)}`).replace(/urn:uuid:RESULT(\d+)/g, (_, i) => `urn:uuid:${uuid(Number(i) + 3)}`);
  return { ok: true, bundle: JSON.parse(text) as Json, left };
}
