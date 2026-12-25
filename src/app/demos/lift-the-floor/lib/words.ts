import { BOX, DEVICE, DEVICES, effect, needs } from "./map.ts";
import type { BoxId, Kind, Sign } from "./map.ts";
import type { Asked, Call, Chance, Question, Story } from "./find.ts";

/** 03:10 plus some minutes. */
export function clock(minutes: number) {
  const all = 3 * 60 + 10 + Math.floor(minutes);
  return `${String(Math.floor(all / 60) % 24).padStart(2, "0")}:${String(all % 60).padStart(2, "0")}`;
}

const SAYS: Record<Kind, Partial<Record<Sign, string[]>>> = {
  computer: {
    offline: ["The computer says it has no network.", "No page opens here, not one."],
    "sign-in": ["It does not take my password.", "I cannot sign in, and my shift has started."],
    app: ["The check-in page does not open.", "Check-in keeps loading and loading."],
  },
  printer: { nothing: ["No bag tags are coming out.", "The bag tag printer does nothing."] },
  phone: { dead: ["Our desk phone is dead. I am on my mobile."] },
  reader: { nothing: ["The pass reader has no light."], rejects: ["The reader says no to every boarding pass."] },
  screen: { frozen: ["The gate screen still shows the last flight.", "The gate screen is stuck."] },
  tablet: { offline: ["My tablet lost the Wi-Fi."], "sign-in": ["The tablet does not take my password."], app: ["The app on my tablet opens empty."] },
};
export const says = (call: Call) => {
  const d = DEVICE[call.device], list = SAYS[d.kind][call.sign]!;
  return list[Number(d.place.slice(1)) % list.length];
};
export const placeName = (place: string) => `${place[0] === "D" ? "Desk" : "Gate"} ${place.slice(1)}`;

export const percent = (p: number) => (p > 0.995 ? "over 99%" : p < 0.01 ? "under 1%" : `${Math.round(p * 100)}%`);
export const storyName = (story: Story) => (story === "none" ? "No shared cause" : BOX[story].name);
const lower = (story: Story) => (story === "none" ? "small separate problems" : story === "wifi" ? "the Wi-Fi controller" : `the ${BOX[story].name[0].toLowerCase()}${BOX[story].name.slice(1)}`);

export const whyAsk = (q: Question) => (q.splits ? `The answer separates ${lower(q.splits[0])} from ${lower(q.splits[1])}.` : "The answer removes the most doubt.");

const THING: Record<Kind, [string, string]> = {
  computer: ["computer", "computers"], printer: ["bag tag printer", "bag tag printers"], phone: ["desk phone", "desk phones"],
  reader: ["pass reader", "pass readers"], screen: ["gate screen", "gate screens"], tablet: ["tablet", "tablets"],
};
const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** What a finding sounds like in the log. */
export function answerText({ device, signs, page, broken }: Asked) {
  const d = DEVICE[device], where = placeName(d.place).toLowerCase();
  if (page) return broken ? `No other page opens at ${where} either.` : `Other pages open at ${where}.`;
  if (d.kind === "computer" && signs.length === 1) return broken ? `Signing in fails at ${where}.` : `Signing in works at ${where}.`;
  return `The ${THING[d.kind][0]} at ${where} ${broken ? "is broken too" : "works"}.`;
}

/** Things that hang on the box and have not called yet. */
export function atRisk(box: BoxId, calls: Call[]) {
  const called = new Set(calls.map((c) => c.device)), count = new Map<Kind, number>();
  for (const d of DEVICES) if (!called.has(d.id) && needs(d).includes(box)) count.set(d.kind, (count.get(d.kind) ?? 0) + 1);
  return [...count].map(([kind, n]) => `${n} ${THING[kind][n === 1 ? 0 : 1]}`);
}

export type Note = { to: string; text: string[] };

export function notes(calls: Call[], asked: Asked[], chances: Chance[], now: number, solved: BoxId | null): Note[] {
  const top = solved ?? chances.find((c) => c.story !== "none")!.story as BoxId, box = BOX[top];
  const p = chances.find((c) => c.story === top)!.p;
  const mine = calls.filter((c) => effect(top, DEVICE[c.device]).some(([s]) => s === c.sign));
  const others = calls.length - mine.length;
  const places = list([...new Set(mine.map((c) => placeName(DEVICE[c.device].place).toLowerCase()))]);
  const what = lower(top), next = clock(now + 20), n = calls.length;
  const calm = others ? ` ${others === 1 ? "One other call does" : `${others} other calls do`} not fit, so ${others === 1 ? "it keeps its" : "they keep their"} own ticket.` : "";
  if (solved) return [
    { to: "The callers", text: ["It should work again now. Please try once more.", "If something is still broken, call us and say what you see. You do not need a new ticket."] },
    { to: "The duty manager", text: [`Solved at ${clock(now)}. The cause was ${what}. It ${box.job}.`, `${mine.length} of ${n} calls belonged to it.${calm}`] },
    { to: "The team that fixes it", text: [`${what[0].toUpperCase()}${what.slice(1)} is running again. Keep the incident open for 30 minutes and watch it.`, "Then write down why it stopped, so it does not happen on another night."] },
  ];
  if (chances[0].story === "none") return [
    { to: "The callers", text: ["Thank you, we have your call. So far it looks like a problem at your place only.", "We help you one by one, in the order of the calls."] },
    { to: "The duty manager", text: [`Since ${clock(calls[0]?.at ?? 0)}, ${n} ${n === 1 ? "call" : "calls"}. So far they do not share a cause (${percent(chances[0].p)}).`, `No incident is open. The next look is at ${next}, or with the next call.`] },
    { to: "The desk team", text: ["Please take these as separate tickets.", ...calls.map((c, i) => `${i + 1}. ${placeName(DEVICE[c.device].place)}: ${THING[DEVICE[c.device].kind][0]}`)] },
  ];
  const risk = atRisk(top, calls);
  const shared = new Set(mine.map((c) => DEVICE[c.device].place)).size > 1 && p >= 0.5;
  const against = asked.filter((a) => !a.broken).map(answerText);
  return [
    { to: "The callers", text: shared
      ? ["We know about it, and it is not your computer. Several places have trouble from the same fault.", `Please do not restart anything. The next update comes at ${next}, even if nothing has changed.`]
      : ["Thank you, we have your call. We are checking if it is only your place or something bigger.", `We tell you more at ${next}, even if nothing has changed.`] },
    { to: "The duty manager", text: [`Since ${clock(calls[0]?.at ?? 0)}, ${n} ${n === 1 ? "call" : "calls"}. ${p < 0.6 ? "The cause is not clear yet. The first guess is" : "The most likely cause is"} ${what} (${percent(p)}).${mine.length ? ` It fits the calls from ${places}.` : ""}${calm}`, risk.length ? `Not called yet, but at risk: ${list(risk)}.` : "Everything that hangs on it has called already.", `Next update at ${next}.`] },
    { to: `The ${box.team.toLowerCase()} team`, text: [`Please check ${what} first. It ${box.job}.`, ...(against.length ? [`Already checked: ${against.join(" ")}`] : []), ...box.checks.map((c, i) => `${i + 1}. ${c}`)] },
  ];
}
