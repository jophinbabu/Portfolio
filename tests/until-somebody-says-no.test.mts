import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import { AWAY, EXAMPLES, MOST, cases, fix, fixAll, read, run, step, test as check } from "../src/app/demos/until-somebody-says-no/lib/process.ts";
import type { Case, No, Process } from "../src/app/demos/until-somebody-says-no/lib/process.ts";
import { along, long, smooth, spot, streets, way } from "../src/app/demos/until-somebody-says-no/lib/roads.ts";
import { MANIFEST, script } from "../src/app/demos/until-somebody-says-no/lib/script.ts";

let seed = 7;
const dice = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = <T,>(list: T[]) => list[Math.floor(dice() * list.length)];
const anyProcess = (): Process => ({
  name: "Test", start: "Asker",
  steps: Array.from({ length: 1 + Math.floor(dice() * MOST) }, (_, i) => step(pick([`P${i}`, `P${i}`, `P${i}`, "", "Asker"]), "does it", { check: dice() < .6, days: pick([0, 0, 1, 2, 5]), backup: pick(["", `B${i}`]), no: pick<No>(["none", "stop", "start", "prev"]), rounds: pick([0, 0, 1, 2, 3]) })),
});

test("the first example: ten ways to go, nine get stuck, three open gaps", () => {
  const r = check(EXAMPLES[0]);
  assert.equal(r.runs.length, 10); assert.equal(r.stuck, 9);
  assert.deepEqual(r.gaps.map((g) => g.gap), [{ kind: "nobody", step: 2 }, { kind: "no-way", step: 0 }, { kind: "no-backup", step: 0 }]);
  assert.equal(r.gaps.reduce((n, g) => n + g.stops.length, 0), 9);
});

test("each kind of gap is found, and its fix closes it", () => {
  const one = (more: object, who = "Boss") => ({ name: "x", start: "Me", steps: [step(who, "checks", { check: true, days: 1, backup: "Eva", no: "stop", ...more })] }) as Process;
  const kinds = { nobody: one({}, " "), "no-way": one({ no: "none" }), "no-limit": one({ days: 0 }), "no-backup": one({ backup: "" }), circle: one({ no: "start" }), self: one({}, "me") };
  assert.equal(check(one({})).stuck, 0);
  for (const [kind, p] of Object.entries(kinds)) {
    const { gaps } = check(p);
    assert.deepEqual(gaps.map((g) => g.gap), [{ kind, step: 0 }]);
    assert.ok(!check(fix(p, gaps[0].gap)).gaps.some((g) => g.gap.kind === kind), kind);
  }
});

test("1,000 random processes: every run ends, and after the fixes nothing is stuck", () => {
  for (let i = 0; i < 1000; i++) {
    const p = anyProcess();
    for (const c of cases(p)) { const r = run(p, c); assert.ok(r.events.length < 400); assert.equal(r.end === "stuck", r.gap !== null); assert.ok(r.events.every((e, n) => !n || e.day >= r.events[n - 1].day)); }
    assert.equal(check(fixAll(p)).stuck, 0);
  }
});

test("pasted text becomes steps", () => {
  assert.deepEqual(read("1. HR: checks the form\n\n- Finance\tpays\nsomething without a person").map((s) => [s.who, s.what, s.check]), [["HR", "checks the form", true], ["Finance", "pays", false], ["", "something without a person", false]]);
  assert.equal(read("a: b\n".repeat(30)).length, MOST);
});

/** A stand-in for the Google services. It fails if something is written without the lock. */
function google(p: Process, from = "2027-01-03T10:00:00") {
  let now = new Date(from).getTime(), held = false, dirty = false, ids = 0, quota = 1000, down = false;
  const mails: { to: string; subject: string; body: string }[] = [], triggers: string[] = [], sheets = new Map<string, unknown[][]>();
  const cell = (v: unknown) => { assert.ok(typeof v !== "string" || !/^[=+@]/.test(v), `would run as a formula: ${v}`); return typeof v === "string" && v.startsWith("'") ? v.slice(1) : v instanceof Date ? new Date(v) : v; };
  let setting = true;
  const write = () => { assert.ok(held || setting, "written without the lock"); dirty = true; };
  const sheet = (name: string) => sheets.has(name) ? {
    appendRow: (row: unknown[]) => { write(); sheets.get(name)!.push(row.map(cell)); },
    getLastRow: () => sheets.get(name)!.length,
    getDataRange: () => ({ getValues: () => sheets.get(name)!.map((r) => [...r]) }),
    getRange: (r: number, c: number, h: number, w: number) => ({ setValues: (v: unknown[][]) => { write(); assert.deepEqual([c, h, w], [1, 1, v[0].length]); assert.ok(r > 1); sheets.get(name)![r - 1] = v[0].map(cell); } }),
  } : null;
  class Now extends Date { constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(now); } }
  const book = { getSheetByName: sheet, insertSheet: (n: string) => { sheets.set(n, []); return sheet(n); }, setSpreadsheetTimeZone: () => {} };
  const box = vm.createContext({
    Date: Now, JSON, Math, String, Number, RegExp, Error, encodeURIComponent,
    SpreadsheetApp: { getActiveSpreadsheet: () => book, flush: () => { dirty = false; } },
    LockService: { getScriptLock: () => ({ waitLock: () => { assert.ok(!held); held = true; }, releaseLock: () => { assert.ok(!dirty, "lock released before flush"); held = false; } }) },
    MailApp: { getRemainingDailyQuota: () => quota, sendEmail: (to: string, subject: string, body: string) => { if (down) throw new Error("Mail is down"); assert.ok(!/undefined|null|NaN/.test(subject + body), body); mails.push({ to, subject, body }); quota -= to.split(",").length; } },
    Utilities: { getUuid: () => `${String(++ids).padStart(8, "0")}-aaaa` },
    Session: { getScriptTimeZone: () => "Asia/Qatar" },
    ScriptApp: { getProjectTriggers: () => triggers.map((t) => ({ getHandlerFunction: () => t })), deleteTrigger: () => { triggers.pop(); }, newTrigger: (t: string) => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => triggers.push(t) }) }) }) }) },
    HtmlService: { createHtmlOutput: (html: string) => { const o = { html, setTitle: () => o, addMetaTag: () => o }; return o; } },
  });
  const raw = script(p);
  assert.throws(() => vm.runInContext(`${raw}; setup()`, vm.createContext({ ...box })), /web app link/);
  vm.runInContext(raw.replace("PASTE THE WEB APP LINK HERE", "https://script.google.com/x/exec").replace(/@example\.com/g, "@company.qa"), box);
  const call = (code: string) => vm.runInContext(code, box);
  call("setup()"); call("setup()"); setting = false; dirty = false;
  assert.deepEqual(triggers, ["everyMorning"]);
  const link = (m: { body: string }) => { const x = /\?id=([^&]+)&key=(\S+)/.exec(m.body); return x && ([x[1], x[2]] as const); };
  return {
    mails, sheets, link, call,
    ask: (text = "Please", mail = "asker@company.qa") => call(`newRequest(${JSON.stringify(mail)}, ${JSON.stringify(text)})`) as string,
    answer: (m: { body: string }, choice: string, note = "") => { const l = link(m)!; return call(`answer(${JSON.stringify(l[0])}, ${JSON.stringify(l[1])}, ${JSON.stringify(choice)}, ${JSON.stringify(note)})`) as string; },
    open: (m: { body: string }) => { const l = link(m)!; return (call(`doGet({ parameter: { id: ${JSON.stringify(l[0])}, key: ${JSON.stringify(l[1])} } })`) as { html: string }).html; },
    morning: () => { now += 864e5; call("everyMorning()"); },
    row: (line = 1) => Object.fromEntries(sheets.get("Requests")![0].map((c, i) => [c, sheets.get("Requests")![line][i]])),
    log: () => sheets.get("Log")!.slice(1).map((r) => r[3]),
    mail: (works: boolean) => { down = !works; },
  };
}

/** Plays one case with the script: people answer their emails like in the case. */
function play(p: Process, c: Case) {
  const g = google(p); let said = false, days = 0;
  assert.match(g.ask(), /^Thank you/);
  for (let guard = 0; guard < 400 && g.row().status === "open"; guard++) {
    const last = g.mails.at(-1)!, now = g.row().step as number, stepNo = c.step;
    if (now === -1) { assert.equal(last.to, "asker@company.qa"); assert.match(g.answer(last, "again", "Better"), /^Thank/); continue; }
    if (c.kind === "away" && now === stepNo && last.to === `step${now + 1}@company.qa`) { g.morning(); assert.ok(++days < AWAY + 10); continue; }
    const no = now === stepNo && (c.kind === "always-no" || (c.kind === "no" && !said));
    if (no) { said = true; assert.match(g.answer(last, "no"), /reason/); }
    assert.match(g.answer(last, no ? "no" : "yes", no ? "Not complete" : ""), /^Thank/);
  }
  return g;
}

test("the generated script ends every case like the page does", () => {
  const list = [...EXAMPLES.map(fixAll), ...Array.from({ length: 60 }, () => fixAll(anyProcess()))];
  let played = 0;
  for (const p of list) for (const c of cases(p)) {
    const want = run(p, c), g = play(p, c), row = g.row();
    assert.equal(row.status, want.end === "done" ? "done" : "stopped", `${c.id} ${JSON.stringify(p)}`);
    assert.equal(row.mail, "sent"); assert.equal(row.key, "");
    assert.equal(g.mails.at(-1)!.to, "asker@company.qa");
    if (c.kind === "away") assert.ok(g.mails.some((m) => m.to === `step${c.step + 1}@company.qa,backup${c.step + 1}@company.qa`));
    played++;
  }
  assert.ok(played > 500, String(played));
});

test("opening a link never decides, and an old link or a second click does nothing", () => {
  const g = google(fixAll(EXAMPLES[0])); g.ask("=IMPORTRANGE(1) <img src=x onerror=alert(1)></script>");
  const first = g.mails[0], before = JSON.stringify(g.row());
  for (let i = 0; i < 3; i++) { const html = g.open(first); assert.ok(!html.includes("<img src=x"), "text from a stranger must not run"); assert.equal(html.split("</script>").length, 2); new vm.Script(/<script>([\s\S]*)<\/script>/.exec(html)![1]); }
  assert.equal(JSON.stringify(g.row()), before);
  assert.match(g.answer(first, "yes"), /^Thank/); assert.match(g.answer(first, "yes"), /already answered/); assert.match(g.answer(first, "no", "x"), /already answered/);
  assert.equal(g.row().step, 1); assert.match(g.open(first), /already answered/);
  assert.match(g.call(`answer(${JSON.stringify(g.row().id)}, "", "yes", "")`) as string, /already answered/);
  assert.match(g.answer(g.mails.at(-1)!, "again"), /does not fit/); assert.match(g.answer(g.mails.at(-1)!, "delete"), /does not fit/);
});

test("wrong emails are refused, two requests do not mix", () => {
  const g = google(fixAll(EXAMPLES[1]));
  for (const bad of ["", "a", "a@b", "a@b.c, d@e.f", "a b@c.de"]) assert.match(g.ask("x", bad), /correct email/);
  assert.match(g.ask(""), /what you need/); assert.equal(g.mails.length, 0);
  g.ask("one"); g.ask("two"); g.answer(g.mails[1], "yes");
  assert.equal(g.row(1).step, 0); assert.equal(g.row(2).step, 1); assert.match(g.mails[2].body, /two/);
});

test("when the mail service is down, nothing is lost and the email goes out the next morning", () => {
  const g = google(fixAll(EXAMPLES[1])); g.mail(false); g.ask();
  assert.equal(g.mails.length, 0); assert.equal(g.row().mail, "waiting"); assert.equal(g.row().status, "open");
  g.mail(true); g.morning();
  assert.equal(g.mails.length, 1); assert.equal(g.row().mail, "sent");
});

test("Friday and Saturday do not count, and a request nobody corrects is closed", () => {
  const g = google(fixAll(EXAMPLES[1]), "2027-01-07T10:00:00"); // a Thursday, two days time
  g.ask();
  for (let i = 0; i < 3; i++) g.morning(); // Friday, Saturday, Sunday: one working day
  assert.equal(g.mails.length, 1); g.morning(); assert.equal(g.mails.length, 2);
  g.answer(g.mails[1], "yes"); g.answer(g.mails.at(-1)!, "no", "Wrong role");
  assert.equal(g.row().step, -1); assert.match(g.mails.at(-1)!.body, /Wrong role/);
  for (let i = 0; i < 14; i++) g.morning();
  assert.equal(g.row().status, "stopped"); assert.ok(g.log().includes("sent a reminder"));
});

test("the files are safe for strange names, and there is no script while a gap is open", () => {
  assert.throws(() => script(EXAMPLES[0]), /gaps/); assert.throws(() => script({ name: "", start: "", steps: [] }), /gaps/);
  const odd = fixAll({ name: "*/ alert(1) /* $& ` ${x}", start: '"Ann"\n', steps: [step('O\'Neil "$1" `${1}`', "checks </script> \u2028 it", { check: true })] });
  new vm.Script(script(odd)); assert.ok(google(odd).ask().startsWith("Thank"));
  const m = JSON.parse(MANIFEST); assert.equal(m.timeZone, "Asia/Qatar"); assert.equal(m.webapp.executeAs, "USER_DEPLOYING"); assert.equal(m.webapp.access, "DOMAIN");
});

test("the page is honest about what it is", () => {
  const page = readFileSync(new URL("../src/app/demos/until-somebody-says-no/page.tsx", import.meta.url), "utf8"), lab = readFileSync(new URL("../src/app/demos/until-somebody-says-no/Lab.tsx", import.meta.url), "utf8");
  for (const s of ["This is not an official Snoonu page", "The processes are invented", "ran once in a real Google account", "one person played every role", "I do not say that they have these gaps", "no AI model is asked", "robots: { index: false"]) assert.ok(page.includes(s), s);
  assert.doesNotMatch(page + lab, /[—–·→]/);
});

test("riders stay on the roads: every way starts and ends where it should", () => {
  for (let i = 0; i < 200; i++) {
    const p = anyProcess();
    for (const c of cases(p)) run(p, c).events.forEach((e, n, all) => {
      if (!n) return;
      const path = smooth(way(p, all[n - 1].place, e.place)), end = spot(p, e.place), roads = streets(p).roads;
      assert.ok(long(path) > 0); assert.deepEqual([along(path, 1e9).x, along(path, 1e9).z].map((v) => v.toFixed(3)), end.map((v) => v.toFixed(3)));
      for (const [x, z] of path) assert.ok(roads.some((r) => Math.abs(x - r.x) <= r.w / 2 + .01 && Math.abs(z - r.z) <= r.d / 2 + .31), `${x} ${z} is not on a road`);
    });
  }
});

test("the browser can only call the functions that are meant for it", () => {
  // google.script.run may call every function at the top level whose name does not end with _.
  const names = [...script(fixAll(EXAMPLES[0])).matchAll(/^function (\w+)\(/gm)].map((m) => m[1]);
  assert.deepEqual(names.filter((n) => !n.endsWith("_")).sort(), ["answer", "doGet", "everyMorning", "newRequest", "setup"]);
  assert.ok(names.length > 15);
});

test("when the deputy was asked too, the record does not pretend to know who answered", () => {
  const g = google(fixAll(EXAMPLES[1])), [one, two] = fixAll(EXAMPLES[1]).steps;
  g.ask();
  assert.ok(g.open(g.mails.at(-1)!).includes(`<b>${one.who}</b>, your task`));
  for (let i = 0; i < 9 && g.row().with === "main"; i++) g.morning();
  assert.equal(g.row().with, "backup");
  assert.ok(g.open(g.mails.at(-1)!).includes(`<b>${one.who} or ${one.backup}</b>, your task`));
  g.answer(g.mails.at(-1)!, "yes"); g.answer(g.mails.at(-1)!, "yes");
  assert.deepEqual(g.sheets.get("Log")!.slice(-2).map((r) => [r[2], r[3]]), [[`${one.who} or ${one.backup}`, "said yes"], [two.who, "said yes"]]);
});
