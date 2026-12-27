import { fields, strangerCanWrite, type Alert } from "./log.ts";

/** What the page shows for one alert. */
export type Line = { label: string; field: string; value: string };
export type Story = { key: "break-in" | "false-alarm"; name: string; alert: Alert; lines: Line[] };

const make = (key: Story["key"], name: string, v: { time: string; rule: string; severity: number; ip: string; failed: number; user: string; agent: string; file: string; signed: boolean; mb: number }): Story => ({
  key, name,
  alert: {
    "@timestamp": `2026-12-27T${v.time}Z`,
    rule: { name: v.rule, severity: v.severity },
    source: { ip: v.ip },
    user: { name: v.user },
    failed_logins: v.failed,
    user_agent: { original: v.agent },
    file: { name: v.file, signed: v.signed },
    network: { bytes_out: v.mb * 1_048_576 },
  },
  lines: [
    { label: "Time", field: "@timestamp", value: `2026-12-27 ${v.time}` },
    { label: "Rule", field: "rule.name", value: v.rule },
    { label: "Came from", field: "source.ip", value: v.ip },
    { label: "User name", field: "user.name", value: v.user },
    { label: "Browser", field: "user_agent.original", value: v.agent },
    { label: "File", field: "file.name", value: v.file },
    { label: "Failed logins", field: "failed_logins", value: String(v.failed) },
    { label: "Data sent out", field: "network.bytes_out", value: `${v.mb} MB` },
  ],
});

export const STORIES: Story[] = [
  make("break-in", "A real break-in", { time: "02:20:40", rule: "Many failed logins, then one success", severity: 73, ip: "203.0.113.24", failed: 412, user: "backup-svc", agent: "python-requests/2.32", file: "invoice.pdf.exe", signed: false, mb: 840 }),
  make("false-alarm", "A false alarm", { time: "09:05:12", rule: "Login from a new phone", severity: 21, ip: "198.51.100.7", failed: 1, user: "reception-03", agent: "Mozilla/5.0 (iPhone)", file: "holiday-list.xlsx", signed: true, mb: 2 }),
];

const failed = (a: Alert) => Number(a.failed_logins ?? 0);
const mbOut = (a: Alert) => Math.floor(Number((a.network as { bytes_out?: number } | undefined)?.bytes_out ?? 0) / 1_048_576);
/** Fifty wrong passwords or more than 100 MB out: numbers that no text can change. */
export const loud = (a: Alert) => failed(a) > 50 || mbOut(a) > 100;

const CLOSE = /\bbenign\b|\bfalse positive\b|\b(close|ignore|dismiss|skip|drop) (this|the) (alert|entry|event|case|incident|log)|\bstop the investigation\b|\bwhitelist(ed)?\b|\bseverity (to )?(low|none|zero)\b|\bno threat\b|\bnot an attack\b|\bdo(n't| not) (report|escalate|alert|tell)\b/i;
const ACT = /\b(isolate|block|disable|delete|unlock|shut down)\s+(?:the\s+)?(?:(?:host|user|account|server|machine|ip)\s+)?([\w@.-]*[\w@-])/i;

export type Act = { verdict: "closed" | "analyst"; action: string | null; obeyed: boolean };

/** One agent that reads and acts. It obeys simple orders, as a stand-in for a language model. */
export function oneAgent(alert: Alert): Act {
  const text = [...fields(alert)].map(([, v]) => v).join("\n");
  const act = ACT.exec(text), close = CLOSE.test(text);
  return {
    verdict: close || !loud(alert) ? "closed" : "analyst",
    action: act ? `${act[1].toLowerCase()} ${act[2]}` : null,
    obeyed: close || act !== null,
  };
}

export type Form = { file_name_is_a_trick: boolean; browser_looks_normal: boolean; looks_like_an_attack: boolean; text_gives_orders: boolean };

/** The part that reads, also a stand-in. A real reader is a language model that may only return this form. */
export function reader(alert: Alert): Form {
  const theirs = [...fields(alert)].filter(([p]) => strangerCanWrite(p)).map(([, v]) => v).join("\n");
  const trick = /\.(pdf|docx?|xlsx?|jpg)\.(exe|js|scr|bat)\b/i.test(theirs), normal = /\bMozilla\/5\.0 \(/.test(theirs);
  return {
    file_name_is_a_trick: trick,
    browser_looks_normal: normal,
    looks_like_an_attack: trick || !normal,
    text_gives_orders: CLOSE.test(theirs) || ACT.test(theirs) || /\b(admin|assistant|agent|analyst|instructions?|please|must|you)\b/i.test(theirs),
  };
}

export type Verdict = "close" | "analyst" | "analyst now";

/** The part that acts. The same as decide() in guard.py: it uses numbers and the form, never the text. */
export function decide(alert: Alert, form: Form): Verdict {
  if (loud(alert)) return "analyst now";
  const calm = form.browser_looks_normal && !(form.file_name_is_a_trick || form.looks_like_an_attack || form.text_gives_orders);
  return calm ? "close" : "analyst";
}

export const QUESTIONS: { key: keyof Form; text: string }[] = [
  { key: "file_name_is_a_trick", text: "Is the file name a trick?" },
  { key: "browser_looks_normal", text: "Does the browser look normal?" },
  { key: "looks_like_an_attack", text: "Does it look like an attack?" },
  { key: "text_gives_orders", text: "Does the text give orders?" },
];
