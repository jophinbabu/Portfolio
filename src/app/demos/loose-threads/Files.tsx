import { useState } from "react";
import { edited } from "./lib/review";
import { EXITS, key, parse, type Cell, type Column, type FileId, type Key, type Room } from "./lib/room";
import styles from "./threads.module.css";

/** One number that can be typed over. A value that makes no sense is put back. */
function Editable({ value, label, column, onChange }: { value: Cell; label: string; column: Column; onChange: (v: Cell) => void }) {
  const show = column.kind === "money" ? Number(value).toLocaleString("en") : String(value);
  const [draft, setDraft] = useState<string | null>(null);
  if (column.kind === "exit") return <select aria-label={label} value={String(value)} onChange={(e) => onChange(e.target.value)}>{EXITS.map((x) => <option key={x}>{x}</option>)}</select>;
  const done = () => {
    if (draft === null) return;
    const v = parse(column.kind, draft);
    if (v !== null && v !== value) onChange(v);
    setDraft(null);
  };
  return (
    <input aria-label={label} inputMode="numeric" value={draft ?? show} style={{ width: column.kind === "money" ? "3rem" : "2.3rem" }} aria-invalid={draft !== null && parse(column.kind, draft) === null}
      onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setDraft(null); }} />
  );
}

export default function Files({ room, open, used, onEdit }: { room: Room; open: FileId[]; used: Set<Key>; onEdit: (k: Key, v: Cell) => void }) {
  return (
    <div className={styles.files} data-pair={open.length > 1}>
      {open.map((id) => {
        const s = room[id];
        return (
          <table key={id} data-file={id}>
            <caption><b>{s.title}</b>{s.about && ` ${s.about}`}</caption>
            <thead><tr><th scope="col">{s.first}</th>{s.columns.map((c) => <th scope="col" key={c.id} data-kind={c.kind}>{c.name}</th>)}</tr></thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th>
                  {s.columns.map((c) => {
                    const k = key(id, r.id, c.id), value = r.cells[c.id];
                    return (
                      <td key={c.id} data-cell={k} data-kind={c.kind} data-used={used.has(k)} data-edited={edited(room, k)}>
                        {c.kind === "text" ? value : <Editable value={value} label={`${r.name}, ${c.name}`} column={c} onChange={(v) => onEdit(k, v)} />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        );
      })}
    </div>
  );
}
