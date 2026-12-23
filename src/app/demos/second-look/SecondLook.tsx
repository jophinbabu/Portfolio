"use client";

import { useMemo, useRef, useState } from "react";
import ApplicantPage from "./ApplicantPage";
import LineUp from "./LineUp";
import MarkedCv from "./MarkedCv";
import Rules from "./Rules";
import { PEOPLE, addPerson } from "./lib/people.ts";
import { RULES, screen, stoppedOnlyBy, type Applicant, type ConfirmedBy, type Rule, type RuleId } from "./lib/screen.ts";
import styles from "./look.module.css";

export interface Reply { text: string; status: "waiting" | "accepted" | "kept" }
export type Replies = Partial<Record<RuleId, Reply>>;

export default function SecondLook() {
  const [rules, setRules] = useState<Rule[]>(RULES);
  const [cut, setCut] = useState(70);
  const [own, setOwn] = useState<Applicant | null>(null);
  const [chosen, setChosen] = useState("p3");
  const detail = useRef<HTMLDivElement>(null);
  const [replies, setReplies] = useState<Record<string, Replies>>({});

  const people = useMemo(() => (own ? [...PEOPLE, own] : PEOPLE), [own]);
  const confirmed = useMemo<ConfirmedBy>(
    () => Object.fromEntries(Object.entries(replies).map(([id, r]) => [id, new Set((Object.keys(r) as RuleId[]).filter((k) => r[k]?.status === "accepted"))])),
    [replies],
  );
  const results = useMemo(() => new Map(people.map((p) => [p.id, screen(p.cv, rules, cut, confirmed[p.id])])), [people, rules, cut, confirmed]);
  const stopped = useMemo(() => new Map(rules.map((r) => [r.id, stoppedOnlyBy(r.id, people, rules, cut, confirmed)])), [people, rules, cut, confirmed]);

  const person = people.find((p) => p.id === chosen) ?? people[0];
  const result = results.get(person.id)!;
  const reply = (rule: RuleId, r: Reply) => setReplies((all) => ({ ...all, [person.id]: { ...all[person.id], [rule]: r } }));
  const changed = rules !== RULES || cut !== 70 || Object.keys(replies).length > 0;

  /** The CV sits below the list, so bring it into view when someone is picked. */
  const choose = (id: string) => {
    setChosen(id);
    const top = detail.current?.getBoundingClientRect().top ?? 0;
    const target = window.innerWidth <= 980 ? 16 : window.innerHeight * 0.45;
    if (top < target || top < window.innerHeight * 0.7) return;
    window.scrollBy({ top: top - target, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const addOwn = (text: string) => {
    setOwn(addPerson("own", text));
    setReplies((all) => ({ ...all, own: {} }));
    choose("own");
  };

  return (
    <div className={styles.desk} data-clarity-mask="true">
      <Rules
        rules={rules}
        people={people}
        stopped={stopped}
        onChange={(id, over) => setRules((all) => all.map((r) => (r.id === id ? { ...r, ...over } : r)))}
        onChoose={choose}
        onReset={changed ? () => { setRules(RULES); setCut(70); setReplies({}); } : null}
      />
      <LineUp people={people} rules={rules} results={results} stopped={stopped} cut={cut} onCut={setCut} chosen={person.id} onChoose={choose} onAdd={addOwn} />
      <div className={styles.person} ref={detail}>
        <MarkedCv key={`cv-${person.id}`} person={person} rules={rules} result={result} replies={replies[person.id] ?? {}} onDecide={(rule, status) => reply(rule, { text: replies[person.id]![rule]!.text, status })} />
        <ApplicantPage key={`page-${person.id}`} person={person} rules={rules} result={result} replies={replies[person.id] ?? {}} onSend={(rule, text) => reply(rule, { text, status: "waiting" })} />
      </div>
    </div>
  );
}
