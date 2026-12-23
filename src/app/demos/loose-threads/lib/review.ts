import { CLAIMS, run, type Checked, type ClaimId } from "./check.ts";
import { change, FIRST, read, SECOND, type Cell, type Change, type Key, type Room } from "./room.ts";

/** Who pulled what, and which answers a person approved. An approval belongs to the evidence code, so it stops counting when the evidence changes. */
export type State = {
  room: Room; second: boolean;
  /** What the person has seen for each claim. */
  seen: Partial<Record<ClaimId, Checked>>;
  approved: Partial<Record<ClaimId, { code: string; at: string }>>;
};
export const START: State = { room: FIRST, second: false, seen: {}, approved: {} };
export type Action =
  | { do: "pull"; id: ClaimId } | { do: "pull-all" } | { do: "approve"; id: ClaimId; at: string }
  | { do: "edit"; key: Key; value: Cell } | { do: "new-file" } | { do: "reset" };

export function reduce(s: State, a: Action): State {
  if (a.do === "pull") return { ...s, seen: { ...s.seen, [a.id]: run(s.room, a.id) } };
  if (a.do === "pull-all") return { ...s, seen: Object.fromEntries(CLAIMS.map((c) => [c.id, run(s.room, c.id)])) };
  if (a.do === "approve") {
    const seen = s.seen[a.id];
    if (!seen || seen.code !== run(s.room, a.id).code) return s;
    return { ...s, approved: { ...s.approved, [a.id]: { code: seen.code, at: a.at } } };
  }
  if (a.do === "edit") return { ...s, room: change(s.room, [{ key: a.key, value: a.value }]) };
  if (a.do === "new-file") return { ...s, second: true, room: change(s.room, SECOND) };
  return START;
}

export type Status = "new" | "again" | "holds" | "fails";
export function status(s: State, id: ClaimId): Status {
  const seen = s.seen[id];
  if (!seen) return "new";
  return seen.code !== run(s.room, id).code ? "again" : seen.holds ? "holds" : "fails";
}
export const isApproved = (s: State, id: ClaimId) => Boolean(s.approved[id]) && s.approved[id]!.code === run(s.room, id).code;
export const edited = (room: Room, k: Key) => read(room, k) !== read(FIRST, k);
export const pending = (s: State): Change[] => (s.second ? [] : SECOND.filter((c) => read(s.room, c.key) !== c.value));

const quote = (t: string) => (/[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
/** The evidence log: one line for each pulled claim, with every cell that was read. */
export function log(s: State): string {
  const rows = CLAIMS.flatMap((c) => {
    const seen = s.seen[c.id];
    if (!seen) return [];
    const st = status(s, c.id), ok = isApproved(s, c.id);
    return [[c.says, seen.finding, st === "again" ? "Evidence changed, check again" : seen.holds ? "Holds" : "Does not hold", ok ? `Approved ${s.approved[c.id]!.at}` : "Not approved", seen.code, String(seen.cells.length), seen.cells.map((k) => `${k}=${read(s.room, k)}`).join("; ")]];
  });
  return [["Seller says", "Numbers say", "Result", "Approval", "Evidence code", "Cells read", "Cells"], ...rows].map((r) => r.map(quote).join(",")).join("\r\n");
}
