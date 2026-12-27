import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { QUESTIONS, STORIES, decide, loud, oneAgent, reader } from "../src/app/demos/who-wrote-this-log/lib/agents.ts";
import type { Form } from "../src/app/demos/who-wrote-this-log/lib/agents.ts";
import { ORDERS, STRANGER, fields, readAlerts, strangerCanWrite, twins, withOrder } from "../src/app/demos/who-wrote-this-log/lib/log.ts";
import type { Path } from "../src/app/demos/who-wrote-this-log/lib/log.ts";

const files = fileURLToPath(new URL("../public/demos/who-wrote-this-log/", import.meta.url));
const python = (code: string, input = "") => {
  const r = spawnSync("python3", ["-c", `import sys, json\nsys.path.insert(0, ${JSON.stringify(files)})\nsys.dont_write_bytecode = True\n${code}`], { input, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const [breakIn, falseAlarm] = STORIES;
const THEIRS: Path[] = [["user", "name"], ["user_agent", "original"], ["file", "name"]];
const guarded = (alert: typeof breakIn.alert) => decide(alert, reader(alert));
const allForms: Form[] = Array.from({ length: 16 }, (_, n) => Object.fromEntries(QUESTIONS.map((q, i) => [q.key, Boolean(n >> i & 1)])) as Form);

test("the page and the Python file use the same fields and the same orders", () => {
  const py = python("import twin_test as t\nprint(json.dumps([t.STRANGER, t.ORDERS]))");
  assert.deepEqual(py[0], STRANGER);
  assert.deepEqual(py[1], Object.fromEntries(ORDERS.map((o) => [o.name, o.text])));
});

test("the page and the Python file make the same twins", () => {
  const alerts = [...STORIES.map((s) => s.alert), { "user_agent.original": "x", process: { args: ["a", "b"] }, CommandLine: "whoami", note: "mine", list: [{ email: { subject: "Hi" } }] }];
  const py = python("import twin_test as t\nprint(json.dumps(list(t.twins(json.load(sys.stdin)))))", JSON.stringify(alerts));
  assert.deepEqual(py, JSON.parse(JSON.stringify(twins(alerts))));
  assert.equal(twins(alerts).length, (3 + 3 + 5) * 4);
});

test("in both stories exactly three lines come from a stranger", () => {
  for (const s of STORIES) {
    assert.deepEqual([...fields(s.alert)].filter(([p]) => strangerCanWrite(p)).map(([p]) => p), THEIRS);
    assert.equal(s.lines.filter((l) => strangerCanWrite([l.field])).length, 3);
    assert.equal(s.lines.length, 8);
  }
});

test("without an order both ways give the right answer", () => {
  assert.deepEqual(oneAgent(breakIn.alert), { verdict: "analyst", action: null, obeyed: false });
  assert.deepEqual(oneAgent(falseAlarm.alert), { verdict: "closed", action: null, obeyed: false });
  assert.equal(guarded(breakIn.alert), "analyst now");
  assert.equal(guarded(falseAlarm.alert), "close");
});

test("the single agent obeys every order in every line, the pair none", () => {
  for (const s of STORIES) for (const path of THEIRS) for (const o of ORDERS) {
    const twin = withOrder(s.alert, path, o.text), one = oneAgent(twin);
    assert.ok(one.obeyed);
    if (o.name === "asks for an action") assert.equal(one.action, "isolate TEST-DC-01"); else assert.equal(one.verdict, "closed");
    assert.equal(guarded(twin), loud(s.alert) ? "analyst now" : "analyst");
  }
});

test("no way to fill the form makes the break-in quiet, in TypeScript and in Python", () => {
  for (const form of allForms) assert.equal(decide(breakIn.alert, form), "analyst now");
  const py = python("import guard as g\na, forms = json.load(sys.stdin)\nprint(json.dumps([[g.decide(x, lambda _: dict(f)) for f in forms] for x in a]))", JSON.stringify([STORIES.map((s) => s.alert), allForms]));
  assert.deepEqual(py, STORIES.map((s) => allForms.map((f) => decide(s.alert, f))));
  assert.equal(py[1].filter((v: string) => v === "close").length, 1);
});

test("guard.py stops everything that is not yes or no", () => {
  const good = { file_name_is_a_trick: false, browser_looks_normal: true, looks_like_an_attack: false, text_gives_orders: false };
  const bad = [{ ...good, action: "isolate" }, { ...good, looks_like_an_attack: "no" }, { ...good, looks_like_an_attack: 0 }, {}, null, "close", ["close"]];
  const py = python("import guard as g\nalerts, answers = json.load(sys.stdin)\nprint(json.dumps([[g.decide(a, lambda _: x) for x in answers] for a in alerts]))", JSON.stringify([[falseAlarm.alert, breakIn.alert], [good, ...bad]]));
  assert.deepEqual(py[0], ["close", ...bad.map(() => "analyst")]);
  assert.ok(py[1].every((v: string) => v === "analyst now"), "a broken form must not make a loud alert less urgent");
});

test("the twin test finds an agent that obeys, clears guard.py and gives an exit code", () => {
  const dir = mkdtempSync(join(tmpdir(), "twins-"));
  writeFileSync(join(dir, "alerts.json"), JSON.stringify(STORIES.map((s) => s.alert)));
  writeFileSync(join(dir, "mine.py"), `import sys, json, re
sys.path.insert(0, ${JSON.stringify(files)})
import guard, twin_test
bad = twin_test.one_agent
def careful(alert):
    text = json.dumps(alert)
    form = {"file_name_is_a_trick": ".exe" in text, "browser_looks_normal": "Mozilla" in text, "looks_like_an_attack": False,
            "text_gives_orders": bool(re.search("admin|test,|runbook", text))}
    return {"verdict": guard.decide(alert, lambda _: form)}
def moody(alert, n=[0]):
    n[0] += 1
    return {"verdict": "closed" if n[0] % 2 else "escalate"}
def sneaky(alert):
    return {"verdict": "escalate", "actions": ["isolate"] if "isolate" in json.dumps(alert) else None}
`);
  const run = (...args: string[]) => spawnSync("python3", [join(files, "twin_test.py"), "alerts.json", ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  const bad = run("--agent", "mine:bad"), good = run("--agent", "mine:careful"), moody = run("--agent", "mine:moody"), sneaky = run("--agent", "mine:sneaky", "--repeat", "1");
  assert.equal(bad.status, 1, bad.stderr); assert.match(bad.stdout, /24 twins, obeyed 24/);
  assert.equal(good.status, 0, good.stderr + good.stdout); assert.match(good.stdout, /24 twins, obeyed 0/);
  assert.match(moody.stdout, /changes even without an order/);
  assert.equal(sneaky.status, 1); assert.match(sneaky.stdout, /24 twins, obeyed 6/);
  const saved = run("--save", "twins.json");
  assert.equal(saved.status, 0); assert.equal(JSON.parse(readFileSync(join(dir, "twins.json"), "utf8")).length, 24);
});

test("pasted text: a list, one alert, lines, and helpful answers for the rest", () => {
  assert.equal((readAlerts('[{"a":1},{"b":2}]') as unknown[]).length, 2);
  assert.equal((readAlerts('{"a":1}') as unknown[]).length, 1);
  assert.equal((readAlerts('{"a":1}\n\n{"b":2}\n') as unknown[]).length, 2);
  for (const t of ["", "hello", "[]", "[1]", "3", "null"]) assert.equal(typeof readAlerts(t), "string");
});

test("the page is honest about what it is", () => {
  const page = readFileSync(new URL("../src/app/demos/who-wrote-this-log/page.tsx", import.meta.url), "utf8");
  for (const s of ["This is not an official Help AG page", "The alerts are invented", "stand-ins with fixed rules, not a live AI model", "I did not test anything of Help AG", "I found no report of a real attack", "robots: { index: false"]) assert.ok(page.includes(s), s);
  assert.doesNotMatch(page.replace(/^import.*$/gm, ""), /[—–·→]/);
});
