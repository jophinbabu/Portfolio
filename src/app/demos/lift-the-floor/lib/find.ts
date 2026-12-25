/*
  Finds the broken box from the calls. This is plain probability, not an AI model:
  each box is a story, and each call makes some stories more likely than others.
  A silent device counts too. If the print server were down, more printers would call.
*/
import { BOXES, DEVICE, DEVICES, SIGNS, VOICE, effect } from "./map.ts";
import type { BoxId, Device, Sign } from "./map.ts";

export type Call = { at: number; device: string; sign: Sign };
export type Asked = { device: string; signs: Sign[]; broken: boolean; page?: true };
export type Story = BoxId | "none";
export type Chance = { story: Story; p: number };

/** Calls per minute from one broken computer. */
export const RATE = 0.11;
/** Small daily problems, compared with a real fault. */
export const DAILY = 0.006;
/** People answer wrong sometimes. */
export const SLIP = 0.03;
/** On most evenings with a call or two, nothing big is wrong. */
export const QUIET = 0.5;

/** Sure means 95%, and at least three clues. One loud call is not enough. */
export const isSure = (top: Chance, clues: number) => top.story !== "none" && top.p >= 0.95 && clues >= 3;

export const STORIES: Story[] = [...BOXES.map((b) => b.id), "none"];

const chanceOf = (story: Story, device: Device, sign: Sign) =>
  story === "none" ? 0 : (effect(story, device).find(([s]) => s === sign)?.[1] ?? 0);

/** Expected calls per minute if this story is true. */
const LOUDNESS = Object.fromEntries(STORIES.map((story) => [story,
  DEVICES.reduce((sum, d) => sum + SIGNS[d.kind].reduce((s, sign) => s + VOICE[d.kind] * RATE * (chanceOf(story, d, sign) + DAILY), 0), 0),
])) as Record<Story, number>;

export function chances(calls: Call[], asked: Asked[], now: number): Chance[] {
  const scores = STORIES.map((story) => {
    let score = Math.log(story === "none" ? QUIET : (1 - QUIET) / BOXES.length);
    const called = new Set<string>();
    for (const { device, sign } of calls) {
      const d = DEVICE[device];
      score += Math.log(VOICE[d.kind] * RATE * (chanceOf(story, d, sign) + DAILY));
      called.add(device);
    }
    // Silence: everything that could have called until now, and did not.
    let loud = LOUDNESS[story];
    for (const id of called) {
      const d = DEVICE[id];
      loud -= SIGNS[d.kind].reduce((s, sign) => s + VOICE[d.kind] * RATE * (chanceOf(story, d, sign) + DAILY), 0);
    }
    score -= loud * now;
    for (const call of calls) {
      const d = DEVICE[call.device];
      score -= SIGNS[d.kind].reduce((s, sign) => s + VOICE[d.kind] * RATE * (chanceOf(story, d, sign) + DAILY), 0) * call.at;
    }
    for (const a of asked) score += Math.log(a.broken ? sayYes(story, a) : 1 - sayYes(story, a));
    return score;
  });
  const top = Math.max(...scores), sum = scores.reduce((s, x) => s + Math.exp(x - top), 0);
  return STORIES.map((story, i) => ({ story, p: Math.exp(scores[i] - top) / sum })).sort((a, b) => b.p - a.p);
}

/**
 * How likely the caller says "broken too", if this story is true.
 * Without the name server no other page opens either. People only notice when you ask.
 */
function sayYes(story: Story, { device, signs, page }: Omit<Asked, "broken">) {
  const all = page && story === "names" ? [...signs, "app" as const] : signs;
  const p = all.reduce((s, sign) => s + chanceOf(story, DEVICE[device], sign), 0);
  return SLIP + (1 - 2 * SLIP) * Math.min(1, p);
}

export type Question = { device: string; signs: Sign[]; page?: true; text: string; gain: number; splits: [Story, Story] | null };

/** Things a caller can look at from where they stand. */
export function options(place: string): Omit<Question, "gain" | "splits">[] {
  const number = Number(place.slice(1)), desk = place[0] === "D";
  const half = desk ? 6 : 4, first = number <= half;
  const next = number % half === 0 ? number - 1 : number + 1;
  const far = first ? number + half : number - half;
  const word = desk ? "desk" : "gate";
  const list: Omit<Question, "gain" | "splits">[] = [
    { device: `${place}-phone`, signs: ["dead"], text: `Does the desk phone at ${word} ${number} have a tone?` },
    { device: `${place}-computer`, signs: ["offline"], page: true, text: `Does any other page open on the computer at ${word} ${number}?` },
    { device: `${place}-computer`, signs: ["sign-in"], text: `Lock the computer at ${word} ${number}. Can you sign in again?` },
    { device: `${place[0]}${next}-computer`, signs: ["offline", "app", "sign-in"], text: `Does the computer at ${word} ${next} work?` },
    { device: `${place[0]}${far}-computer`, signs: ["offline", "app", "sign-in"], text: `Look across to ${word} ${far}. Does that computer work?` },
  ];
  if (desk) list.push(
    { device: `${place}-printer`, signs: ["nothing"], text: `Can desk ${number} print a bag tag?` },
    { device: `D${far}-printer`, signs: ["nothing"], text: `Can desk ${far} print a bag tag?` });
  else list.push(
    { device: `${place}-screen`, signs: ["frozen"], text: `Does the screen above gate ${number} still change?` },
    { device: `${place}-reader`, signs: ["nothing"], text: `Does the pass reader at gate ${number} light up?` },
    { device: `G${far}-screen`, signs: ["frozen"], text: `Does the screen above gate ${far} still change?` });
  return list;
}

const doubt = (list: { p: number }[]) => list.reduce((s, { p }) => (p > 0 ? s - p * Math.log2(p) : s), 0);

/** The question that is expected to remove the most doubt. */
export function bestQuestion(calls: Call[], asked: Asked[], now: number): Question | null {
  const last = calls.at(-1);
  if (!last) return null;
  const before = chances(calls, asked, now);
  // Nobody is asked what they already told us.
  const known = new Set([...calls.map((c) => c.device), ...asked.map((a) => a.device + a.signs.join())]);
  let best: Question | null = null;
  for (const option of options(DEVICE[last.device].place)) {
    if (known.has(option.device) || known.has(option.device + option.signs.join())) continue;
    const yes = before.reduce((s, c) => s + c.p * sayYes(c.story, option), 0);
    const after = (broken: boolean) => before.map((c) => ({ p: (c.p * (broken ? sayYes(c.story, option) : 1 - sayYes(c.story, option))) / (broken ? yes : 1 - yes) }));
    const gain = doubt(before) - yes * doubt(after(true)) - (1 - yes) * doubt(after(false));
    if (!best || gain > best.gain) {
      // Name the two likely stories that this answer pulls apart the most.
      const pull = (c: Chance) => c.p * Math.abs(sayYes(c.story, option) - sayYes(before[0].story, option));
      const other = before.reduce((a, c) => (pull(c) > pull(a) ? c : a), before[1]);
      best = { ...option, gain, splits: pull(other) > 0.01 ? [before[0].story, other.story] : null };
    }
  }
  return best && best.gain > 0.02 ? best : null;
}
