import assert from "node:assert/strict";
import { test } from "node:test";
import { START, clock, etaMinutes, myJob, rankCrews, reduce, smsText, toLatLng, type Draft, type State } from "../src/app/demos/sand-rescue/lib/rescue.ts";

const at = { x: 7.6, y: 4.4 };
const draft: Draft = { problem: "sand", car: "Toyota Prado", people: 2, at, position: toLatLng(at) };
const ask = (s: State = START, d: Partial<Draft> = {}) => reduce(s, { type: "ask", draft: { ...draft, ...d } });

test("a request reaches the control room when there is signal", () => {
  const s = ask();
  assert.equal(myJob(s)?.status, "new");
  assert.equal(s.saved, null);
});

test("without signal the request stays on the phone and goes out later", () => {
  const off = ask(reduce(START, { type: "signal", on: false }));
  assert.equal(myJob(off), null, "the control room cannot see it yet");
  assert.equal(off.saved?.people, 2);
  const on = reduce(off, { type: "signal", on: true });
  assert.equal(myJob(on)?.status, "new");
  assert.equal(on.saved, null);
});

test("pressing the button twice sends one request", () => {
  assert.equal(ask(ask()).jobs.filter((j) => j.mine).length, 1);
});

test("the right equipment beats a shorter drive", () => {
  const s = ask();
  const [first, second] = rankCrews(s, myJob(s)!);
  assert.equal(first.crew.id, "c1");
  assert.deepEqual(first.missing, []);
  assert.deepEqual(second.missing, ["winch"]);
  assert.ok(second.eta < first.eta, "the other crew is closer");
  const tyre = ask(START, { problem: "tyre" });
  assert.equal(rankCrews(tyre, myJob(tyre)!)[0].crew.id, "c2");
});

test("a busy crew is not offered and cannot be sent", () => {
  const s = ask();
  assert.ok(rankCrews(s, myJob(s)!).every((r) => r.crew.id !== "c3"));
  assert.equal(myJob(reduce(s, { type: "send", jobId: 2, crewId: "c3" }))?.status, "new");
});

test("the crew arrives when the estimate says, then the driver closes the job", () => {
  let s = reduce(ask(), { type: "send", jobId: 2, crewId: "c1" });
  const eta = etaMinutes(START.crews[0], at);
  for (let i = 0; i < eta - 1; i++) s = reduce(s, { type: "tick", minutes: 1 });
  assert.equal(myJob(s)?.status, "coming");
  s = reduce(s, { type: "tick", minutes: 1 });
  assert.equal(myJob(s)?.status, "here");
  s = reduce(s, { type: "out", jobId: 2 });
  assert.equal(myJob(s)?.status, "done");
  assert.ok(rankCrews(s, myJob(s)!).some((r) => r.crew.id === "c1"), "the crew is free again");
});

test("the text message carries everything a crew needs", () => {
  const sms = smsText(draft);
  assert.match(sms, /Stuck in sand\. Toyota Prado, 2 people\./);
  assert.match(sms, /maps\.google\.com\/\?q=24\.95\d+,55\.74\d+/);
  assert.match(smsText({ ...draft, people: 1 }), /1 person\./);
});

test("clock", () => {
  assert.equal(clock(16 * 60 + 5.7), "16:05");
  assert.equal(clock(24 * 60 + 1), "00:01");
});
