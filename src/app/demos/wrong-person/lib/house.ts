/*
  The house rules, written once in plain TypeScript.
  The database never sees this file. The checker compares what Postgres
  really shows with what these rules say it should show.
*/

export type PersonId = "nobody" | "lena" | "priya" | "daniel" | "sara" | "imran" | "amira";
export type Kind = "deed" | "passport" | "contract" | "rent" | "repairs" | "messages";
export type Row = Record<string, unknown>;

export const KINDS: { id: Kind; name: string }[] = [
  { id: "deed", name: "Deed" },
  { id: "passport", name: "Passport" },
  { id: "contract", name: "Contract" },
  { id: "rent", name: "Rent" },
  { id: "repairs", name: "Repairs" },
  { id: "messages", name: "Messages" },
];

export const FLATS = [1802, 1504, 1203, 1107, 905, 704, 506, 302];

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export type Person = {
  id: PersonId;
  name: string;
  job: string;
  /** What this person may see, in one sentence. */
  may: string;
  uid: string | null;
  office?: true;
};

export const PEOPLE: Person[] = [
  { id: "nobody", name: "Stranger", job: "not logged in", may: "Somebody who only knows the web address. A stranger may see nothing.", uid: null },
  { id: "lena", name: "Lena", job: "owner", may: "Owns 1802, 1203 and 506. She may see everything about her three flats.", uid: uuid(1) },
  { id: "priya", name: "Priya", job: "tenant", may: "Rents 1203 now. She may see her own contract, and the rent, repairs and messages since she moved in.", uid: uuid(2) },
  { id: "daniel", name: "Daniel", job: "moved out", may: "Rented 1203 before Priya. He may see his own time there, and nothing after it.", uid: uuid(3) },
  { id: "sara", name: "Sara", job: "agent", may: "Sells 1504 and 704. She may see the deed of those two flats.", uid: uuid(4) },
  { id: "imran", name: "Imran", job: "repair company", may: "Has a job in 1203, 905 and 302. He may see those three jobs and mark them done.", uid: uuid(5) },
  { id: "amira", name: "Amira", job: "office", may: "Works in the office. She may see everything.", uid: uuid(6), office: true },
];

export const person = (id: PersonId) => PEOPLE.find((p) => p.id === id)!;
/** The name inside a sentence. */
export const called = (id: PersonId, first = false) => (id === "nobody" ? `${first ? "A" : "a"} stranger` : person(id).name);

/** Which window of the building a database row belongs to. */
export function windowOf(table: string, row: Row): { flat: number; kind: Kind } | null {
  const flat = Number(row.flat_id);
  if (!FLATS.includes(flat)) return null;
  switch (table) {
    case "documents":
      return { flat, kind: row.kind as Kind };
    case "tenancies":
      return { flat, kind: "contract" };
    case "rent_payments":
    case "monthly_statement":
      return { flat, kind: "rent" };
    case "repair_jobs":
    case "repair_photos":
      return { flat, kind: "repairs" };
    case "messages":
      return { flat, kind: "messages" };
    default:
      return null;
  }
}

/** The tables a window is made of. The others are only checked, not drawn. */
export const WINDOW_TABLES = ["documents", "rent_payments", "repair_jobs", "messages"];

const DAY: Record<string, string> = {
  documents: "dated",
  rent_payments: "paid_on",
  monthly_statement: "month",
  repair_jobs: "opened_on",
  repair_photos: "taken_on",
  messages: "sent_on",
};

/** Everything the rules need to know, read once with full rights. */
export type Facts = {
  flats: Row[];
  tenancies: Row[];
  listings: Row[];
  repair_jobs: Row[];
  today: string;
};

export function mayRead(who: PersonId, table: string, row: Row, facts: Facts): boolean {
  const p = person(who);
  if (!p.uid) return false;
  if (p.office) return true;
  if (table === "flats") return row.owner_id === p.uid;
  if (row.flat_id === undefined) return false;

  const flat = row.flat_id;
  if (facts.flats.some((f) => f.id === flat && f.owner_id === p.uid)) return true;
  if (table === "tenancies") return row.tenant_id === p.uid;
  if (table === "listings") return row.agent_id === p.uid;

  // A photo follows the job it was taken for.
  const job =
    table === "repair_jobs" ? row : table === "repair_photos" ? facts.repair_jobs.find((j) => j.id === row.id) : undefined;
  if (job && job.company_id === p.uid) return true;

  if (table === "documents" && row.kind === "deed") {
    return facts.listings.some((l) => l.flat_id === flat && l.agent_id === p.uid && String(l.ends_on) >= facts.today);
  }
  if (table === "documents" && row.kind !== "contract") return false;

  // Tenants, now or before: only the days they lived there.
  const day = DAY[table] ? String(row[DAY[table]]) : null;
  if (!day) return false;
  return facts.tenancies.some(
    (t) => t.flat_id === flat && t.tenant_id === p.uid && String(t.starts_on) <= day && day <= String(t.ends_on),
  );
}

/** Only one thing may be changed from the app: a company's own job, and never its price. */
export function mayChange(who: PersonId, table: string, column: string, row: Row): boolean {
  return (
    table === "repair_jobs" &&
    ["status", "done_note", "arrives_at"].includes(column) &&
    row.company_id === person(who).uid
  );
}
