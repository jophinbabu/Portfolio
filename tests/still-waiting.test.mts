import assert from "node:assert/strict";
import { test } from "node:test";
import { CALLS, HOSPITAL, open } from "../src/app/demos/still-waiting/lib/calls.ts";
import { check, emiratesId, range, stops } from "../src/app/demos/still-waiting/lib/check.ts";
import { toFhir } from "../src/app/demos/still-waiting/lib/fhir.ts";
import { hide } from "../src/app/demos/still-waiting/lib/hide.ts";
import { get, moment, parse, plain, say, set, write } from "../src/app/demos/still-waiting/lib/hl7.ts";
import * as S from "../src/app/demos/still-waiting/lib/silence.ts";
import { solve, vendorNote } from "../src/app/demos/still-waiting/lib/words.ts";

const read = (t: string) => { const m = parse(t); assert.ok(m); return m; }, ids = (t: string, dubai?: boolean) => check({ message: read(t) }, dubai).map((f) => `${f.level} ${f.id} ${f.at}`);
const GOOD = CALLS[0].text.replace("|12877^", "|00012877^");

test("still waiting: messages survive reading and writing, with any line ends and signs", () => {
  for (const c of CALLS) if (c.text) { assert.equal(write(read(c.text)), c.text); for (const end of ["\r", "\r\n"]) assert.equal(write(read(`\u000b${c.text.replaceAll("\n", end)}\u001c\r`)), c.text); }
  assert.equal(parse("Hello doctor"), null); assert.equal(parse(""), null); assert.equal(parse("PID|1||5"), null);
  const odd = read("MSH$*%!@$LIS$LAB$HIS$H$20261224$$ORU*R01$1$P$2.5.1\nPID$1$$77*A*B%88*C$$DOE*JO!T!HN"); assert.equal(get(odd, "PID-3.1"), "77"); assert.equal(get(odd, "MSH-9.2"), "R01"); assert.equal(plain(odd, get(odd, "PID-5.2")), "JO@HN");
  assert.equal(get(set(read(GOOD), "PID-19", "784"), "PID-19"), "784"); assert.equal(get(set(read(GOOD), "PID-3.1", "5"), "PID-3"), "5^^^HOSPITAL^MRN");
});

test("still waiting: every call has one cause, and its repair leaves nothing broken", () => {
  const want: Record<string, string> = { potassium: "unknown-patient", troponin: "not-a-number", "new-test": "unknown-test", "x-ray": "lost-picture", discharge: "id-wrong" };
  for (const c of CALLS) { const k = open(c); if (!k) { assert.equal(c.id, "silence"); continue; } const f = check(k); assert.deepEqual(f.map((x) => x.id), [want[c.id]], c.id); assert.ok(f[0].repair, c.id); assert.deepEqual(check(f[0].repair!.run(k)), [], c.id); assert.deepEqual(check(k).map((x) => x.id), [want[c.id]], "the original stays as it was"); }
  // The people in the calls exist in the hospital with valid IDs.
  for (const p of HOSPITAL.patients) { assert.equal(emiratesId(p.emiratesId!), "good"); assert.equal(p.emiratesId!.slice(3, 7), p.born.slice(0, 4)); }
});

test("still waiting: a repair is never offered when the patient is not certain", () => {
  const k = open(CALLS[0])!, find = (message: typeof k.message, known = k.known) => stops(check({ message, known }))[0];
  assert.ok(find(k.message).repair);
  for (const [at, v] of [["PID-7", "19680315"], ["PID-7", ""], ["PID-5.1", "RAHMANN"], ["PID-5.2", "SELMA"], ["PID-3.1", "12878"]]) { const f = find(set(k.message, at, v)); assert.equal(f.id, "unknown-patient"); assert.equal(f.repair, undefined, `${at} ${v}`); }
  // Two people with the same name and birthday: nobody may choose.
  assert.equal(find(k.message, { ...k.known!, patients: [...k.known!.patients, { ...k.known!.patients[0], number: "00099999" }] }).repair, undefined);
  // The right number with another person's name must be stopped as well.
  assert.equal(find(set(set(k.message, "PID-3.1", "00104410"), "PID-5.1", "RAHMAN")).id, "other-person");
});

test("still waiting: rules find what they should, and stay quiet on a good message", () => {
  assert.deepEqual(ids(GOOD), []);
  const change = (at: string, v: string) => write(set(read(GOOD), at, v));
  const cases: [string, string, string][] = [["MSH-10", "", "stop missing-MSH-10 MSH-10"], ["MSH-11", "T", "stop test-mode MSH-11"], ["PID-7", "14/03/1968", "stop bad-time PID-7"], ["PID-7", "19680230", "stop bad-time PID-7"], ["PID-8", "W", "look sex-code PID-8"], ["PID-7", "", "look one-detail PID-7"], ["OBX-2", "", "stop no-kind OBX-2"], ["OBX-5", "see note", "stop not-a-number OBX-5"], ["OBX-11", "", "stop no-status OBX-11"], ["OBX-11", "Q", "stop odd-status OBX-11"], ["OBX-11", "W", "look taken-back OBX-11"], ["OBX-6", "", "look no-units OBX-6"], ["OBX-7", "", "look no-range OBX-7"], ["OBX-8", "N", "look no-flag OBX-8"], ["OBX-8", "", "look no-flag OBX-8"], ["OBX-14", "20271224064000", "look future-time OBX-14"], ["OBR-4", "", "stop no-test-name OBR-4"]];
  for (const [at, v, want] of cases) assert.deepEqual(ids(change(at, v)), [want], `${at}=${v}`);
  for (const v of ["6.8", "-1", "+3.0", ".5", "0", "100"]) assert.ok(!ids(change("OBX-5", v)).some((x) => x.includes("not-a-number")), v); for (const v of ["<3", ">=100", "1,5", "5 mg", "1-2", "++"]) assert.ok(ids(change("OBX-5", v)).some((x) => x.includes("not-a-number")), v);
  assert.deepEqual(ids(`${GOOD}\nNTE|1||first line\nsecond line`), ["stop broken-line Line 7"]);
  assert.deepEqual(range("3.5-5.1"), { low: 3.5, high: 5.1 }); assert.deepEqual(range("-2-4"), { low: -2, high: 4 }); assert.deepEqual(range("<0.5"), { low: -Infinity, high: 0.5 }); assert.equal(range("negative"), null);
});

test("still waiting: the rules for Dubai", () => {
  const good = CALLS[4].text.replace("78419840000058", "784198400000058"); assert.deepEqual(ids(good), []); const change = (at: string, v: string) => ids(write(set(read(good), at, v)));
  assert.deepEqual(change("PID-19", ""), ["stop no-id PID-19"]); assert.deepEqual(change("PID-19", "784-1984-0000005-8"), ["stop id-dashes PID-19"]); assert.deepEqual(change("PID-19", "785198400000058"), ["stop id-wrong PID-19"]); assert.deepEqual(change("PID-19", "784199400000058"), ["look id-year PID-19"]); assert.deepEqual(change("PV1-19", ""), ["stop no-visit PV1-19"]); assert.deepEqual(change("MSH-12", "2.3"), ["stop old-version MSH-12"]); assert.deepEqual(change("MSH-4", ""), ["stop no-facility MSH-4"]); assert.deepEqual(change("DG1-3", "K35.80"), ["stop half-code DG1-3"]);
  // A visitor with a passport needs no Emirates ID.
  assert.deepEqual(ids(write(set(set(read(good), "PID-19", ""), "PID-3", "00087144^^^DEMO^MRN~N1234567^^^GOVERNMENT^PPN"))), []);
  assert.deepEqual(ids(good.replace("NABIDH|DHA", "HIS|HOSPITAL").replace("784198400000058", "")), [], "these rules only count for Dubai");
});

test("still waiting: hidden messages show no patient, but the same mistakes", () => {
  const notes = `${GOOD}\nNTE|1||Called Salma Rahman (12877, born 14.03.1968) on +971 50 123 4567, salma@example.com. Dr Haddad knows.\nZPI|1|secret|RAHMAN`;
  for (const text of [...CALLS.filter((c) => c.text).map((c) => c.text), notes]) {
    const m = read(text), h = hide(m), out = write(h), before = check({ message: m }), after = check({ message: h }); assert.deepEqual(after.map((f) => [f.id, f.at]), before.map((f) => [f.id, f.at]));
    for (const s of ["RAHMAN", "Rahman", "SALMA", "Salma", "12877", "HADDAD", "Haddad", "FERNANDES", "00104410", "PILLAI", "HASSAN", "REYES", "87144", "19680314", "1180", "4567", "secret", "@", "V-2607"]) assert.ok(!out.includes(s), `${s} in ${out}`);
    for (const keep of ["MSH-10", "OBR-2", "OBR-3", "OBX-3", "OBX-5", "OBX-7"]) assert.equal(get(h, keep), get(m, keep), keep); assert.equal(get(h, "PID-7").slice(0, 4), get(m, "PID-7").slice(0, 4)); assert.equal(h.segments.length, m.segments.length);
  }
  const lost = hide(read(CALLS[0].text)); assert.equal(get(lost, "PID-3.1"), "11111"); assert.match(get(hide(read(GOOD)), "PID-3.1"), /^000[1-9]{5}$/); assert.equal(get(hide(read(CALLS[4].text)), "PID-19").length, 14);
  for (const c of CALLS) { const n = vendorNote(c, solve(c)); assert.ok(!/RAHMAN|SALMA|12877|FERNANDES|PILLAI|HASSAN|REYES|0058|HADDAD|NAIR/.test(n), n); assert.ok(n.includes(c.since)); }
});

test("still waiting: FHIR keeps the value, the sign, the unit and the time", () => {
  const r = toFhir(solve(CALLS[1]).after!.message); assert.ok(r.ok); const [patient, report, o] = (r.bundle.entry as { resource: Record<string, never> }[]).map((e) => e.resource) as unknown as Record<string, unknown>[];
  assert.deepEqual(o.valueQuantity, { value: 3, comparator: "<", unit: "ng/L", system: "http://unitsofmeasure.org", code: "ng/L" }); assert.equal(o.status, "final"); assert.equal(o.effectiveDateTime, "2026-12-24T08:05:00+04:00"); assert.equal(patient.birthDate, "1979-08-22"); assert.equal(patient.gender, "male"); assert.equal(report.status, "final"); assert.deepEqual((o.referenceRange as unknown[])[0], { low: { value: 0, unit: "ng/L", system: "http://unitsofmeasure.org", code: "ng/L" }, high: { value: 34, unit: "ng/L", system: "http://unitsofmeasure.org", code: "ng/L" }, text: "0-34" });
  // Nothing is translated on a guess.
  assert.equal(toFhir(read(CALLS[1].text)).ok, false); assert.equal(toFhir(read(CALLS[3].text)).ok, false); assert.equal(toFhir(set(read(GOOD), "OBX-11", "R")).ok, false);
});

test("still waiting: times are read and said correctly", () => {
  assert.equal(moment("20261324"), null); assert.equal(moment("20270229"), null); assert.ok(moment("20280229")); assert.equal(moment("202612242460"), null); assert.equal(moment("20261224071530.25+0400")?.zone, "+0400"); assert.equal(moment("20261224071530.25+0400")?.size, 14); assert.equal(say("202612240715"), "24 December 2026, 07:15"); assert.equal(say("196803"), "March 1968");
});

test("still waiting: the watch keeps its promise on false alarms and is faster over the day", () => {
  const times = S.invent(), n = S.learn(times, S.START, S.STOPPED); assert.ok(times.every((t, i) => i === 0 || t >= times[i - 1]));
  // The learned rates add up to what really came.
  const from = Math.ceil(S.START / 60) * 60, to = Math.floor(S.STOPPED / 60) * 60; assert.ok(Math.abs(S.expected(n, from, to) - times.filter((t) => t >= from && t < to).length) < 1);
  for (const alarms of [0, 1, 3]) {
    const r = S.rules(times, n, alarms); let a = 0, b = 0, sumA = 0, sumB = 0; for (let i = 1; i < times.length; i++) { if (S.rings(n, r.hourly, times[i - 1]) < times[i] - 1e-6) a++; if (S.rings(n, r.fixed, times[i - 1]) < times[i] - 1e-6) b++; } assert.ok(a <= alarms && b <= alarms, `${alarms}: ${a} ${b}`); assert.equal(a, r.hourly.rang); assert.equal(b, r.fixed.rang);
    for (let h = 0; h < 24; h++) { const t = S.TODAY + h * 60 + 10; sumA += S.rings(n, r.hourly, t) - t; sumB += S.rings(n, r.fixed, t) - t; } assert.ok(sumA < sumB * 0.65, `${sumA} ${sumB}`);
  }
  const limit = S.rules(times, n, 0); assert.equal(Math.round(S.rings(n, limit.hourly, S.STOPPED) - S.STOPPED), 28); assert.equal(Math.round(S.rings(n, limit.fixed, S.STOPPED) - S.STOPPED), 148);
  // When it rings because of the number, exactly that many are overdue.
  const ring = S.rings(n, limit.hourly, S.STOPPED); assert.ok(Math.abs(S.expected(n, S.STOPPED, ring) - limit.hourly.messages) < 0.01);
  assert.deepEqual(S.readTimes("2026-12-24 07:15\n2026-12-24T07:16:30\nMSH|^~\\&|A|B|C|D|20261224071700||ORU^R01|1|P|2.5\nhello\n"), [Date.UTC(2026, 11, 24, 7, 15) / 60000, Date.UTC(2026, 11, 24, 7, 16, 30) / 60000, Date.UTC(2026, 11, 24, 7, 17) / 60000]);
});
