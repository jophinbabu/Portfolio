"use client";

import { requirement, type Applicant, type Finding, type Result, type Rule, type RuleId } from "./lib/screen.ts";
import type { Replies, Reply } from "./SecondLook";
import styles from "./look.module.css";

interface Props { person: Applicant; rules: Rule[]; result: Result; replies: Replies; onDecide: (rule: RuleId, status: Reply["status"]) => void }

/** The CV as a recruiter would mark it with a red and blue pencil. Blue is evidence, red is a doubt. */
export default function MarkedCv({ person, rules, result, replies, onDecide }: Props) {
  const rule = (id: RuleId) => rules.find((r) => r.id === id)!;
  const at = (i: number) => result.findings.filter((f) => f.line === i);
  const missing = result.findings.filter((f) => f.line === null && !f.confirmed);
  const waiting = (Object.entries(replies) as [RuleId, Reply][]).filter(([, r]) => r.status === "waiting");
  // A related word in a CV where the skill counts as missing.
  const hints = missing.flatMap((f) => rule(f.rule).related.flatMap((word) => {
    const line = person.cv.lines.findIndex((l) => new RegExp(`(?<!\\w)${word}(?!\\w)`, word.length <= 2 ? "" : "i").test(l.text));
    return line < 0 ? [] : [{ line, word }];
  }));

  const underline = (text: string, marks: { words: string; tone: "blue" | "red" }[]) => {
    const found = marks.map((m) => ({ ...m, i: text.toLowerCase().indexOf(m.words.toLowerCase()) })).filter((m) => m.words && m.i >= 0).sort((a, b) => a.i - b.i);
    const out: React.ReactNode[] = [];
    let from = 0;
    for (const m of found) {
      if (m.i < from) continue;
      out.push(text.slice(from, m.i), <mark key={m.i} data-tone={m.tone}>{text.slice(m.i, m.i + m.words.length)}</mark>);
      from = m.i + m.words.length;
    }
    return [...out, text.slice(from)];
  };
  const noteFor = (f: Finding) => (f.confirmed ? `${requirement(rule(f.rule))}, confirmed` : f.note ? (rule(f.rule).years !== undefined ? f.note : `${rule(f.rule).name}: ${f.note.toLowerCase()}`) : rule(f.rule).name);

  return (
    <section className={styles.cv} aria-labelledby="cv">
      <h2 id="cv">{person.name}&apos;s CV, marked</h2>

      {waiting.map(([id, r]) => (
        <div key={id} className={styles.answer} role="status">
          <h3>{person.name.split(" ")[0]} answered: {requirement(rule(id))}</h3>
          <blockquote>{r.text}</blockquote>
          <button type="button" className={styles.primary} onClick={() => onDecide(id, "accepted")}>Accept as met</button>
          <button type="button" className={styles.secondary} onClick={() => onDecide(id, "kept")}>Keep the decision</button>
        </div>
      ))}

      <div className={styles.sheet}>
        {person.cv.lines.map((l, i) => {
          const found = at(i);
          const doubts = hints.filter((h) => h.line === i);
          return (
            <div key={i} className={styles.cvLine} data-section={l.section}>
              <p>{underline(l.text, [...found.map((f) => ({ words: f.words, tone: f.met === 1 ? "blue" as const : "red" as const })), ...doubts.map((h) => ({ words: h.word, tone: "red" as const }))])}</p>
              {(found.length > 0 || doubts.length > 0) && (
                <ul>
                  {found.map((f) => <li key={f.rule} data-tone={f.met === 1 ? "blue" : "red"}>{noteFor(f)}</li>)}
                  {doubts.map((h) => <li key={h.word} data-tone="red">Does &ldquo;{h.word}&rdquo; count?</li>)}
                </ul>
              )}
            </div>
          );
        })}
        {missing.length > 0 && (
          <div className={styles.cvLine} data-section="missing"><ul>{missing.map((f) => <li key={f.rule} data-tone="red">{requirement(rule(f.rule))}: {f.note.toLowerCase().replace("cv", "CV")}</li>)}</ul></div>
        )}
      </div>
    </section>
  );
}
