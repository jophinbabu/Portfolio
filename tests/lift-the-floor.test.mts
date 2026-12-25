import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bestQuestion, chances, isSure, options } from "../src/app/demos/lift-the-floor/lib/find.ts";
import type { Asked } from "../src/app/demos/lift-the-floor/lib/find.ts";
import { BOXES, DEVICE, DEVICES, SIGNS, effect, needs } from "../src/app/demos/lift-the-floor/lib/map.ts";
import { FIRST, dice, makeNight, reply } from "../src/app/demos/lift-the-floor/lib/night.ts";
import { NIGHTS, emptyReport, runNights } from "../src/app/demos/lift-the-floor/lib/trial.ts";
import { answerText, atRisk, clock, notes, says, whyAsk } from "../src/app/demos/lift-the-floor/lib/words.ts";

const page = readFileSync(new URL("../src/app/demos/lift-the-floor/page.tsx", import.meta.url), "utf8");

test("the map is complete", () => {
  assert.equal(DEVICES.length, 74);
  assert.equal(BOXES.length, 12);
  assert.match(page, /74 devices and the 12 boxes/);
  for (const d of DEVICES) assert.ok(needs(d).length >= 1, d.id);
  for (const b of BOXES) {
    assert.ok(DEVICES.some((d) => effect(b.id, d).length), b.id);
    for (const d of DEVICES) for (const [sign, p] of effect(b.id, d)) assert.ok(SIGNS[d.kind].includes(sign) && p > 0 && p <= 1);
  }
});

test("chances add up to one and do not depend on who asks", () => {
  for (let seed = 1; seed < 300; seed++) {
    const { calls } = makeNight(seed);
    for (let n = 1; n <= Math.min(8, calls.length); n++) {
      const list = chances(calls.slice(0, n), [], calls[n - 1].at);
      assert.ok(Math.abs(list.reduce((s, c) => s + c.p, 0) - 1) < 1e-9);
      assert.deepEqual(list, chances(calls.slice(0, n), [], calls[n - 1].at));
    }
  }
});

test("silence is a clue", () => {
  const calls = [{ at: 0.4, device: "D3-printer", sign: "nothing" as const }];
  const p = (now: number) => chances(calls, [], now).find((c) => c.story === "print")!.p;
  assert.ok(p(1) > p(6) && p(6) > p(15), "a print server fault gets less likely when no other printer calls");
});

test("the first night tells the story on the page", () => {
  const { calls, truth } = makeNight(FIRST.seed, FIRST.truth);
  const top = (n: number) => chances(calls.slice(0, n), [], calls[n - 1].at)[0];
  assert.equal(truth, "names");
  for (const n of [1, 3, 4, 5]) assert.equal(top(n).story, "checkin", `call ${n}`);
  assert.ok(top(6).story === "names" && isSure(top(6), 6));
  const q = bestQuestion(calls.slice(0, 4), [], calls[3].at)!;
  assert.match(q.text, /any other page open/);
  assert.match(whyAsk(q), /check-in system from the name server/);
  const list = chances(calls.slice(0, 4), [reply(makeNight(FIRST.seed, FIRST.truth), q, () => 0.5)], calls[3].at);
  assert.ok(list[0].story === "names" && list[0].p > 0.9);
});

test("one loud call is never enough to be sure", () => {
  assert.equal(isSure({ story: "checkin", p: 0.99 }, 2), false);
  assert.equal(isSure({ story: "none", p: 0.99 }, 9), false);
  assert.equal(isSure({ story: "checkin", p: 0.96 }, 3), true);
});

test("1,000 nights: mostly right, few false alarms, also with mistakes in the map", () => {
  const good = runNights(emptyReport(), 1, NIGHTS, true, 0), listen = runNights(emptyReport(), 1, NIGHTS, false, 0), wrong = runNights(emptyReport(), 1, NIGHTS, true, 0.1);
  for (const r of [good, listen, wrong]) {
    assert.equal(r.nights + r.quiet, NIGHTS);
    assert.ok(r.right / (r.right + r.wrong) > 0.95);
    assert.ok(r.falseAlarms / r.quiet < 0.06);
    r.sure.forEach((v, i) => assert.ok(i === 0 || v >= r.sure[i - 1]));
  }
  assert.ok(good.sure[1] > listen.sure[1] * 1.5, "questions help early");
  assert.ok(wrong.right < good.right, "a wrong map makes it worse");
});

test("questions only ask about things that exist, and never twice", () => {
  for (const place of [...new Set(DEVICES.map((d) => d.place))]) for (const o of options(place)) assert.ok(DEVICE[o.device], o.device);
  for (let seed = 1; seed < 400; seed++) {
    const night = makeNight(seed), roll = dice(seed), asked: Asked[] = [], seen = new Set<string>();
    for (let n = 1; n <= Math.min(8, night.calls.length); n++) {
      const q = bestQuestion(night.calls.slice(0, n), asked, night.calls[n - 1].at);
      if (!q) continue;
      const key = q.device + q.signs;
      assert.ok(!seen.has(key), key);
      seen.add(key); asked.push(reply(night, q, roll));
      assert.doesNotMatch(q.text + whyAsk(q) + answerText(asked.at(-1)!), /undefined|NaN/);
    }
  }
});

test("the messages only say what the calls say", () => {
  for (let seed = 1; seed < 400; seed++) {
    const night = makeNight(seed), asked: Asked[] = [];
    for (let n = 1; n <= Math.min(9, night.calls.length); n++) {
      const calls = night.calls.slice(0, n), now = calls[n - 1].at, list = chances(calls, asked, now);
      const all = notes(calls, asked, list, now, null), text = all.map((x) => x.text.join(" ")).join(" ");
      assert.doesNotMatch(text, /undefined|NaN|\s{2,}|\.\./);
      const top = list.find((c) => c.story !== "none")!.story as (typeof BOXES)[number]["id"];
      // Every place in the manager's message has really called.
      const [, manager] = all, named = [...manager.text[0].matchAll(/(desk|gate) (\d+)(?! to)/g)].map((m) => `${m[1] === "desk" ? "D" : "G"}${m[2]}`);
      const called = new Set(calls.map((c) => DEVICE[c.device].place));
      const box = BOXES.find((b) => b.id === top)!.name;
      for (const p of named) assert.ok(called.has(p) || /desks|gates/.test(box), `${seed}: ${p}`);
      // "It is not your computer" needs two places with the same likely cause.
      if (/not your computer/.test(all[0].text[0])) {
        const places = new Set(calls.filter((c) => effect(top, DEVICE[c.device]).some(([s]) => s === c.sign)).map((c) => DEVICE[c.device].place));
        assert.ok(places.size > 1 && list.find((c) => c.story === top)!.p >= 0.5);
      }
      if (list[0].story === "none") assert.match(text, /do not share a cause/); else assert.ok(atRisk(top, calls).length > 0 || /has called already/.test(text));
    }
  }
});

test("every call has words, and the clock is right", () => {
  for (const d of DEVICES) for (const sign of SIGNS[d.kind]) assert.ok(says({ at: 1, device: d.id, sign }).length > 8);
  assert.equal(clock(0.4), "03:10"); assert.equal(clock(40), "03:50"); assert.equal(clock(55), "04:05");
});
