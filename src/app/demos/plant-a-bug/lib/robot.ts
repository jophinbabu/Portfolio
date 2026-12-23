import type { Step } from "./scripts.ts";

/** Drives the real page like a person would: finds things by their label, types, clicks and reads. */
export interface Page { root: HTMLElement; setClock: (iso: string) => void }
export class NotFound extends Error {}

const label = (root: HTMLElement, text: string): HTMLInputElement | HTMLSelectElement => {
  const l = [...root.querySelectorAll("label")].find((x) => x.childNodes[0]?.textContent?.trim() === text);
  const el = l?.querySelector<HTMLInputElement | HTMLSelectElement>("input, select");
  if (!el) throw new NotFound(`no field labelled ${text}`);
  return el;
};
const row = (root: HTMLElement, text: string): HTMLElement => {
  const dt = [...root.querySelectorAll("dt")].find((x) => x.textContent === text);
  if (!dt?.nextElementSibling) throw new NotFound(`no row called ${text}`);
  return dt.nextElementSibling as HTMLElement;
};

export function target(p: Page, s: Step): HTMLElement | null {
  switch (s.do) {
    case "clock": return p.root.querySelector<HTMLElement>("[data-clock]");
    case "select": case "fill": return label(p.root, s.label);
    case "click": {
      const b = [...p.root.querySelectorAll("button")].find((x) => x.textContent === s.name);
      if (!b) throw new NotFound(`no button ${s.name}`);
      return b;
    }
    case "row": return row(p.root, s.label);
    case "message": return p.root.querySelector<HTMLElement>("[role=status]");
  }
}

function type(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
}

/** Does one step. Returns what went wrong, or null. */
export function act(p: Page, s: Step): string | null {
  const el = target(p, s);
  switch (s.do) {
    case "clock": p.setClock(s.value); return null;
    case "select": case "fill": type(el as HTMLInputElement, s.value); return null;
    case "click": for (let i = 0; i < (s.times ?? 1); i++) (el as HTMLButtonElement).click(); return null;
    default: {
      const saw = el?.textContent ?? "";
      return saw === s.value ? null : `Expected "${s.value}", saw "${saw || "nothing"}"`;
    }
  }
}
