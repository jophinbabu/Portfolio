import { BOXES, DEVICES, SIGNS, VOICE, effect } from "./map.ts";
import type { BoxId, Device, Sign } from "./map.ts";
import { DAILY, RATE, SLIP } from "./find.ts";
import type { Asked, Call, Story } from "./find.ts";

/** The same number gives the same night. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Night = { seed: number; truth: Story; state: Record<string, Sign>; calls: Call[] };

/** On the first night the check-in system looks guilty for five calls. */
export const FIRST: { seed: number; truth: BoxId } = { seed: 1336, truth: "names" };

const MINUTES = 40;

/**
 * One night. `wrongMap` moves some devices to another switch than the map says,
 * because in real buildings somebody always moved a cable.
 */
export function makeNight(seed: number, truth?: Story, wrongMap = 0): Night {
  const roll = dice(seed);
  const story: Story = truth ?? (roll() < 0.12 ? "none" : BOXES[Math.floor(roll() * BOXES.length)].id);
  const state: Record<string, Sign> = {}, calls: Call[] = [];
  const zones = ["deskA", "deskB", "gateA", "gateB"] as const;
  for (const device of DEVICES) {
    const real: Device = roll() < wrongMap ? { ...device, zone: zones[Math.floor(roll() * 4)] } : device;
    if (story !== "none") {
      let left = roll();
      for (const [sign, p] of effect(story as BoxId, real)) { if ((left -= p) < 0) { state[device.id] = sign; break; } }
    }
    if (state[device.id]) {
      const at = -Math.log(1 - roll()) / (VOICE[device.kind] * RATE);
      if (at < MINUTES) calls.push({ at, device: device.id, sign: state[device.id] });
    } else {
      for (const sign of SIGNS[device.kind]) {
        const at = -Math.log(1 - roll()) / (VOICE[device.kind] * RATE * DAILY);
        if (at < MINUTES && !state[device.id]) { state[device.id] = sign; calls.push({ at, device: device.id, sign }); }
      }
    }
  }
  calls.sort((a, b) => a.at - b.at);
  // The desk starts its clock with the first call.
  const start = calls[0]?.at ?? 0;
  return { seed, truth: story, state, calls: calls.map((c) => ({ ...c, at: c.at - start + 0.4 })) };
}

/** What the person at the desk would say. */
export function reply(night: Night, question: Omit<Asked, "broken">, roll: () => number): Asked {
  const { device, signs, page } = question, sign = night.state[device];
  const really = !!sign && (signs.includes(sign) || (!!page && night.truth === "names" && sign === "app"));
  return { device, signs, ...(page && { page }), broken: roll() < SLIP ? !really : really };
}
