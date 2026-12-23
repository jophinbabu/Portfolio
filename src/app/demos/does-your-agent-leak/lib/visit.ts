/** What happened during this visit. It stays in the memory of this tab and shows how the funnel would be measured. */
export const STEPS = ["page_opened", "tools_picked", "leak_seen", "fix_shown", "config_copied", "mcp_tried"] as const;
export type Step = (typeof STEPS)[number];
const seen = new Map<Step, number>(), watchers = new Set<() => void>(); let snapshot: Partial<Record<Step, number>> = {};
export function log(step: Step) { if (seen.has(step)) return; seen.set(step, performance.now()); snapshot = Object.fromEntries(seen); watchers.forEach((w) => w()); }
export const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };
export const now = () => snapshot; const none = {}; export const before = () => none as Partial<Record<Step, number>>;
