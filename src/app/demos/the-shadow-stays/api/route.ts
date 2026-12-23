import { ask, kept, TASKS } from "../lib/gateway";
import { build, FACTS, last, SILENT, type Fact, type Levels } from "../lib/town";
import { spoken } from "../lib/words";

/**
 * The gateway as a small REST API. It keeps nothing between calls: `said` in the answer goes back in with the next request.
 * All patients are invented, so nothing here is private.
 */
const town = build();
const wrong = (message: string) => Response.json({ error: message }, { status: 400 });
const whole = (v: unknown, from: number, to: number): v is number => Number.isInteger(v) && (v as number) >= from && (v as number) <= to;

export async function POST(request: Request) {
  const text = await request.text();
  if (text.length > 2000) return Response.json({ error: "The body is too long." }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = JSON.parse(text); } catch { return wrong("The body must be JSON."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return wrong("The body must be a JSON object.");
  const { patient, agent, crowd = 20, said = {} } = body, task = TASKS.find((t) => t.id === agent), most = town.age.length - 1;
  if (!whole(patient, 0, most)) return wrong(`"patient" must be a whole number from 0 to ${most}.`);
  if (!task) return wrong(`"agent" must be one of: ${TASKS.map((t) => t.id).join(", ")}.`);
  if (!whole(crowd, 2, 500)) return wrong('"crowd" must be a whole number from 2 to 500.');
  if (!said || typeof said !== "object" || Array.isArray(said)) return wrong('"said" must be the object from the last answer.');
  const before: Levels = { ...SILENT };
  for (const [f, level] of Object.entries(said)) { if (!FACTS.includes(f as Fact) || !whole(level, 0, last(f as Fact))) return wrong(`"said" has an unknown fact or level: ${f.slice(0, 40)}.`); before[f as Fact] = level; }
  const answer = ask(town, patient, task, before, crowd);
  return Response.json({ send: spoken(town, patient, answer.levels), detailKept: Math.round(kept(task, answer.levels) * 100) / 100, peopleWhoFit: answer.people, said: answer.said }, { headers: { "Cache-Control": "no-store" } });
}
