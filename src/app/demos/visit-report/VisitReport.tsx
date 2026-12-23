"use client";

import { useState } from "react";
import Report from "./Report";
import VisitForm from "./VisitForm";
import type { Readings } from "./lib/dictation.ts";
import { PAST, PLAN, type Visit } from "./lib/report.ts";
import styles from "./visit.module.css";

export default function VisitReport() {
  const [visits, setVisits] = useState<Visit[]>(PAST);
  const saved = visits.length > PAST.length;

  const complete = (number: number, field: keyof Readings, value: number) =>
    setVisits((all) => all.map((v) => (v.number === number ? { ...v, [field]: value, addedLater: [...v.addedLater, field] } : v)));

  return (
    <div className={styles.desk} data-clarity-mask="true">
      <VisitForm
        plan={PLAN}
        number={PAST.length + 1}
        saved={saved}
        onSave={(v) => setVisits((all) => [...all.slice(0, PAST.length), v])}
        onUndo={() => setVisits((all) => all.slice(0, PAST.length))}
      />
      <Report plan={PLAN} visits={visits} onComplete={complete} key={saved ? "after" : "before"} justSaved={saved} />
    </div>
  );
}
