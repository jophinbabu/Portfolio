"use client";

import { useRef, useState } from "react";
import { check, goesToDubai, RULES } from "./lib/check";
import { toFhir } from "./lib/fhir";
import { hasNotes, hide } from "./lib/hide";
import { get, parse, write } from "./lib/hl7";
import { count } from "./lib/words";
import styles from "./waiting.module.css";

const SAMPLE = String.raw`MSH|^~\&|LIS|LAB|NABIDH|DHA|20261224101500||ORU^R01^ORU_R01|LAB-118466|P|2.5.1
PID|1||00104410^^^HOSPITAL^MRN||FERNANDES^JOEL||19790822|M|||||||||||784-1979-0000002-5
PV1|1|E|ER^02^1||||1204^NAIR^DEEPA||||||||||||V-260803^^^DEMO-FACILITY
OBR|1|ORD-55201|L26-88377|2823-3^Potassium^LN|||20261224095000|||||||||1204^NAIR^DEEPA||||||20261224101400||CH|F
OBX|1|NM|2823-3^Potassium^LN||5.9|mmol/L|3.5-5.1||||F|||20261224095000
OBX|2|NM|89579-7^Troponin I^LN||<3|ng/L|0-34|N|||F|||20261224095000
NTE|1||Called Mr. Fernandes on 050 123 4567, he comes back at noon.`;
const TYPES: Record<string, string> = { ORU: "a result", ORM: "an order", OMG: "an order", OML: "a lab order", ADT: "patient or visit data", MDM: "a document", RDE: "a prescription", VXU: "a vaccination", ACK: "an answer", SIU: "an appointment" };

export default function Own() {
  const [text, setText] = useState(SAMPLE), [dubai, setDubai] = useState<boolean | null>(null), [view, setView] = useState<"hidden" | "fhir">("hidden"), [copied, setCopied] = useState(""), area = useRef<HTMLTextAreaElement>(null);
  const message = text.trim() ? parse(text) : null, city = dubai ?? (message ? goesToDubai(message) : false), found = message ? check({ message }, city) : [], bad = found.filter((f) => f.level === "stop").length, type = message ? get(message, "MSH-9.1") : "", safe = message ? write(hide(message)) : "", fhir = message ? toFhir(message) : null;
  const out = view === "hidden" ? safe : fhir?.ok ? JSON.stringify(fhir.bundle, null, 2) : "";
  const take = (v: string) => { setText(v); setDubai(null); setCopied(""); };
  const copy = async () => { try { await navigator.clipboard.writeText(out); setCopied("Copied"); } catch { setCopied("Your browser did not allow copying"); } };
  return (
    <section className={styles.own} aria-labelledby="own">
      <div className={styles.intro}><h2 id="own">Check a message of your own</h2><p>Paste an HL7 v2 message. It stays in this browser tab, and nothing is sent anywhere. This one is an example with three problems.</p></div>
      <div className={styles.desk}>
        <div className={styles.paste}>
          <label htmlFor="message">Message</label>
          <textarea id="message" ref={area} value={text} onChange={(e) => take(e.target.value)} spellCheck={false} autoComplete="off" rows={13} wrap="off" />
          <div className={styles.row}><button type="button" onClick={() => { take(""); area.current?.focus(); }}>Empty the field</button><button type="button" onClick={() => take(SAMPLE)}>Show the example</button><label className={styles.tick}><input type="checkbox" checked={city} onChange={(e) => setDubai(e.target.checked)} /> It goes to NABIDH, Dubai&apos;s health record</label></div>
        </div>
        <div className={styles.result} aria-live="polite">
          {!text.trim() ? <p>Waiting for a message.</p> : !message ? <p>This is not an HL7 v2 message. It has to start with MSH.</p> : (
            <>
              <h3>{found.length ? `${bad ? `${count(bad, "problem")} can stop it` : "It should arrive"}${found.length > bad ? `, ${count(found.length - bad, "thing")} to look at` : ""}` : "No problem found"}</h3>
              <p className={styles.small}>It carries {TYPES[type] ?? "something this page does not know"} with {count(message.segments.length, "line")}. I cannot see your patient list or your test codes, so a wrong number can still hide here.</p>
              <ul>{found.map((f, i) => <li key={i} data-level={f.level}><b>{f.title}</b> <span className={styles.at}>{f.at}</span><p>{f.why} {f.fix}</p><p className={styles.rule}>{f.who === "us" ? "For your own team" : "For the sender"}. Rule: {RULES[f.rule]}</p></li>)}</ul>
            </>
          )}
        </div>
      </div>
      {message && (
        <div className={styles.out}>
          <div className={styles.tabs} role="group" aria-label="What to do with it"><button type="button" aria-pressed={view === "hidden"} onClick={() => { setView("hidden"); setCopied(""); }}>Share it without the patient</button><button type="button" aria-pressed={view === "fhir"} onClick={() => { setView("fhir"); setCopied(""); }}>Read it as FHIR</button></div>
          <p>{view === "hidden" ? <>Names, numbers and birthdays are replaced, but the mistakes stay, so a vendor can find them. Order numbers stay too.{hasNotes(message) && <b> There is free text in it. Read it once before you share it.</b>}</> : fhir?.ok ? <>The same result in FHIR R4, the newer standard that Dubai asks systems to support.{fhir.left.length > 0 && ` Not translated: ${fhir.left.join(", ")}.`}</> : <>This cannot be translated yet. {fhir?.ok === false && fhir.why}</>}</p>
          {out && <pre tabIndex={0} translate="no">{out}</pre>}
          {out && <div className={styles.row}><button type="button" className={styles.go} onClick={copy}>{view === "hidden" ? "Copy the safe version" : "Copy the FHIR version"}</button><span role="status">{copied}</span></div>}
        </div>
      )}
    </section>
  );
}
