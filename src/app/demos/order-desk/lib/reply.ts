import { byId, type Product } from "./catalogue.ts";
import { DELIVERY, formatDay } from "./context.ts";
import type { Order, OrderLine } from "./parse.ts";

export const VAT = 0.05;
export const money = (n: number) => n.toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const label = (p: Product) => `${p.name} ${p.pack}${p.brand && !p.name.includes(p.brand) ? ` (${p.brand})` : ""}`;

export function totals(order: Order) {
  const goods = order.lines.reduce((s, l) => s + (l.status === "matched" && l.productId ? byId.get(l.productId)!.price * l.cartons : 0), 0);
  const rule = order.place ? DELIVERY[order.place.emirate] : null;
  const fee = rule && goods > 0 && goods <= rule.freeAbove ? rule.fee : 0;
  const vat = (goods + fee) * VAT;
  return { goods, fee, vat, total: goods + fee + vat, rule, belowMinimum: Boolean(rule && goods > 0 && goods < rule.minimum) };
}

/** What sets similar products apart, in as few words as possible: "Fries 9 mm" and then the brands. */
export function compare(options: Product[]): { shared: string; each: string[] } {
  const names = options.map((p) => p.name.split(" "));
  const common = names[0].filter((w) => names.every((n) => n.includes(w)));
  const shared = common.join(" ");
  const own = names.map((n) => n.filter((w) => !common.includes(w)).join(" "));
  if (new Set(options.map((p) => p.brand)).size === options.length && options.every((p) => p.brand)) return { shared, each: options.map((p) => p.brand!) };
  if (own.every(Boolean) && new Set(own).size === own.length) return { shared, each: own };
  return { shared, each: options.map((p) => p.pack) };
}

function question(l: OrderLine): string {
  const options = l.options.map((id) => byId.get(id)!);
  if (l.status === "choose") {
    const { shared, each } = compare(options);
    return `${shared}: ${each.map((e, i) => `${e} (AED ${money(options[i].price)})`).join(", ").replace(/, ([^,]+)$/, " or $1")}?`;
  }
  if (l.status === "soldout") {
    const name = byId.get(l.productId!)!.name;
    return options.length ? `${name} is sold out. Can we send ${options.map(label).join(" or ")} instead?` : `${name} is sold out today. Shall we leave it out?`;
  }
  return l.note.startsWith("Too general")
    ? `"${l.source.text}": which cut or product do you need?`
    : `"${l.source.text}": we do not have this in our list. Do you need something similar?`;
}

export function writeReply(order: Order): string {
  const ready = order.lines.filter((l) => l.status === "matched");
  const open = order.lines.filter((l) => l.status !== "matched");
  const { total } = totals(order);
  const when = `${formatDay(order.delivery.day)}${order.delivery.time ? `, ${order.delivery.time}` : ""}`;
  const where = order.place ? [order.place.area, order.place.emirate].filter(Boolean).join(", ") : "";
  const out = [`Hello${order.person ? ` ${order.person}` : ""}, thank you for your order.`];
  if (ready.length) out.push("", `Delivery ${when}${where ? `, to ${where}` : ""}:`, ...ready.map((l) => `${l.cartons} ctn ${label(byId.get(l.productId!)!)}`));
  const questions = open.map(question);
  if (!where) questions.push("Which area should we deliver to?");
  if (questions.length) out.push("", questions.length === 1 ? "One question before we confirm:" : "Before we confirm:", ...questions.map((q, i) => (questions.length === 1 ? q : `${i + 1}. ${q}`)));
  if (ready.length) out.push("", `Total${open.length ? " so far" : ""}: AED ${money(total)} including VAT.`);
  return out.join("\n");
}

export function toCsv(order: Order): string {
  const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const customer = order.business || order.person;
  const date = order.delivery.day.toISOString().slice(0, 10);
  const rows = order.lines.map((l) => {
    const p = l.status === "matched" && l.productId ? byId.get(l.productId)! : null;
    return [customer, order.place?.emirate ?? "", date, p?.name ?? "", p?.pack ?? "", p?.brand ?? "", p ? l.cartons : l.asked, p ? p.price.toFixed(2) : "", p ? (p.price * l.cartons).toFixed(2) : "", p ? "ready" : "to check", l.source.text];
  });
  return [["Customer", "Emirate", "Delivery date", "Product", "Carton", "Brand", "Cartons", "Price AED", "Line total AED", "Status", "Customer wrote"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}
