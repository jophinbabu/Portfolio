"use client";

import { useState } from "react";
import { ROLE } from "./lib/people.ts";
import { letter, requirement, type Applicant, type Finding, type Result, type Rule, type RuleId } from "./lib/screen.ts";
import type { Replies } from "./SecondLook";
import styles from "./look.module.css";

/** Ready answers for the invented applicants, so a visitor can try the page with one tap. */
const EXAMPLES: Record<string, Partial<Record<RuleId, string>>> = {
  p3: { years: "I complete three years on 31 January. I can start on 1 February." },
  p4: { native: "Expo is a framework for React Native. The whole rider app is React Native code." },
  p6: { native: "I maintain our React Native app at work since March. I left it out of my CV." },
  p7: { typescript: "TS means TypeScript. The crew app is written in it.", released: "The app is released to 1,200 staff phones, not to the public stores." },
};

interface Props { person: Applicant; rules: Rule[]; result: Result; replies: Replies; onSend: (rule: RuleId, text: string) => void }

export default function ApplicantPage({ person, rules, result, replies, onSend }: Props) {
  const [copied, setCopied] = useState("");
  const first = person.name.split(" ")[0];
  const text = letter(person.name, ROLE, rules, result);
  const met = result.findings.filter((f) => f.met === 1).length;

  return (
    <section className={styles.applicant} aria-labelledby="applicant">
      <h2 id="applicant">What {first} sees</h2>
      <div className={styles.card}>
        <p className={styles.role}>Your application for {ROLE}</p>
        <h3>{result.shortlisted ? "You are on the shortlist" : "Not on the shortlist at the moment"}</h3>
        <p>We found {met} of {rules.length} requirements in your CV.{!result.shortlisted && " If we missed something, show us. A person will read it before we decide."}</p>
        <ul>
          {result.findings.map((f) => <Requirement key={f.rule} finding={f} rule={rules.find((r) => r.id === f.rule)!} person={person} reply={replies[f.rule]} canReply={!result.shortlisted} onSend={(t) => onSend(f.rule, t)} />)}
        </ul>
      </div>
      <button type="button" className={styles.secondary} onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(text), () => setCopied(""))}>{copied === text ? "Copied" : "Copy this as an email"}</button>
    </section>
  );
}

function Requirement({ finding: f, rule, person, reply, canReply, onSend }: { finding: Finding; rule: Rule; person: Applicant; reply: Replies[RuleId]; canReply: boolean; onSend: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(EXAMPLES[person.id]?.[rule.id] ?? "");
  const quote = f.line !== null && rule.years === undefined ? person.cv.lines[f.line].text : "";
  const status = f.confirmed ? "Confirmed by a recruiter" : f.met === 1 ? "Found" : f.met > 0 ? "Partly" : "Not found";

  return (
    <li data-met={f.met === 1}>
      <div className={styles.reqHead}><b>{requirement(rule)}</b><span>{status}</span></div>
      {!f.confirmed && <p>{f.met === 1 && quote ? <>&ldquo;{quote}&rdquo;</> : f.note}</p>}
      {reply?.status === "waiting" && <p className={styles.sent}>Your answer is with the recruiter.</p>}
      {reply?.status === "kept" && <p className={styles.sent}>A recruiter read your answer and kept the decision.</p>}
      {f.met < 1 && !reply && canReply && (open ? (
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSend(text.trim()); }}>
          <label htmlFor={`r-${rule.id}`}>What did we miss?</label>
          <textarea id={`r-${rule.id}`} rows={3} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} autoFocus />
          <button type="submit" className={styles.primary} disabled={!text.trim()}>Send to the recruiter</button>
        </form>
      ) : (
        <button type="button" className={styles.secondary} onClick={() => setOpen(true)}>Show us</button>
      ))}
    </li>
  );
}
