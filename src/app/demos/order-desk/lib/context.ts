/** Reads who, where and when from an order message. Every match keeps its position in the text. */

export interface Found { start: number; end: number; text: string }

export interface DeliveryRule { emirate: string; fee: number; freeAbove: number; minimum: number; weekly?: boolean }

/** From the public delivery policy page, 23 December 2026. */
export const DELIVERY: Record<string, DeliveryRule> = {
  Dubai: { emirate: "Dubai", fee: 0, freeAbove: 0, minimum: 80 },
  Sharjah: { emirate: "Sharjah", fee: 30, freeAbove: 100, minimum: 70 },
  Ajman: { emirate: "Ajman", fee: 30, freeAbove: 100, minimum: 70 },
  "Abu Dhabi": { emirate: "Abu Dhabi", fee: 60, freeAbove: 150, minimum: 70 },
  "Al Ain": { emirate: "Al Ain", fee: 50, freeAbove: 150, minimum: 70, weekly: true },
  "Ras al Khaimah": { emirate: "Ras al Khaimah", fee: 85, freeAbove: 200, minimum: 70, weekly: true },
  Fujairah: { emirate: "Fujairah", fee: 85, freeAbove: 200, minimum: 70, weekly: true },
  "Umm al Quwain": { emirate: "Umm al Quwain", fee: 85, freeAbove: 200, minimum: 70, weekly: true },
};

const AREAS: [RegExp, string, string][] = [
  [/\bal karama\b|\bkarama\b/i, "Karama", "Dubai"],
  [/\bbur dubai\b/i, "Bur Dubai", "Dubai"],
  [/\bdeira\b/i, "Deira", "Dubai"],
  [/\bal (?:quoz|qouz)\b|\balquoz\b/i, "Al Quoz", "Dubai"],
  [/\bjlt\b/i, "JLT", "Dubai"],
  [/\bjvc\b/i, "JVC", "Dubai"],
  [/\bdubai marina\b|\bmarina\b/i, "Dubai Marina", "Dubai"],
  [/\bbusiness bay\b/i, "Business Bay", "Dubai"],
  [/\bsatwa\b/i, "Satwa", "Dubai"],
  [/\b(?:al )?barsha\b/i, "Al Barsha", "Dubai"],
  [/\bjumeirah\b/i, "Jumeirah", "Dubai"],
  [/\binternational city\b/i, "International City", "Dubai"],
  [/\bsilicon oasis\b|\bdso\b/i, "Silicon Oasis", "Dubai"],
  [/\b(?:al )?q(?:u)?sais\b/i, "Al Qusais", "Dubai"],
  [/\bmirdif\b/i, "Mirdif", "Dubai"],
  [/\brashidiya\b/i, "Rashidiya", "Dubai"],
  [/\bdiscovery gardens\b/i, "Discovery Gardens", "Dubai"],
  [/\bjebel ali\b/i, "Jebel Ali", "Dubai"],
  [/\bgarhoud\b/i, "Garhoud", "Dubai"],
  [/\boud metha\b/i, "Oud Metha", "Dubai"],
  [/\bmussafah\b|\bmusaffah\b/i, "Mussafah", "Abu Dhabi"],
  [/\bkhalifa city\b/i, "Khalifa City", "Abu Dhabi"],
  [/\brolla\b/i, "Rolla", "Sharjah"],
  [/\babu ?dhabi\b|\bauh\b/i, "", "Abu Dhabi"],
  [/\bsharjah\b|\bshj\b/i, "", "Sharjah"],
  [/\bajman\b/i, "", "Ajman"],
  [/\bal ain\b/i, "", "Al Ain"],
  [/\bras al khaimah\b|\brak\b/i, "", "Ras al Khaimah"],
  [/\bfujairah\b/i, "", "Fujairah"],
  [/\bumm al quwain\b|\buaq\b/i, "", "Umm al Quwain"],
  [/\bdubai\b|\bdxb\b/i, "", "Dubai"],
];

export interface Place { area: string; emirate: string }

export function readPlace(text: string): { place: Place | null; found: Found[] } {
  const found: Found[] = [];
  let area = "";
  let emirate = "";
  let rest = text;
  for (const [re, a, e] of AREAS) {
    const m = re.exec(rest);
    if (!m) continue;
    if (emirate && e !== emirate) continue;
    if (a && area) continue;
    emirate = e;
    area ||= a;
    found.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    rest = rest.slice(0, m.index) + " ".repeat(m[0].length) + rest.slice(m.index + m[0].length);
  }
  return { place: emirate ? { area, emirate } : null, found };
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAY = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thurs?|thur|fri|sat)\b/i;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The wall clock in Dubai, as a plain UTC date so that day arithmetic is safe everywhere. */
export function dubaiClock(now: Date) {
  const d = new Date(now.getTime() + 4 * 3600_000);
  return { day: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())), hour: d.getUTCHours() };
}
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
export const formatDay = (d: Date) =>
  d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** UAE public holidays on fixed dates. Islamic holidays move each year and would come from a calendar. */
const HOLIDAYS = new Set(["1-1", "12-2", "12-3"]);
const isHoliday = (d: Date) => HOLIDAYS.has(`${d.getUTCMonth() + 1}-${d.getUTCDate()}`);
const nextOpenDay = (d: Date) => {
  while (d.getUTCDay() === 0 || isHoliday(d)) d = addDays(d, 1);
  return d;
};

/** Next day if ordered before 10 PM, otherwise the day after. No deliveries on Sundays and public holidays. */
export function earliestDelivery(now: Date) {
  const { day, hour } = dubaiClock(now);
  return nextOpenDay(addDays(day, hour < 22 ? 1 : 2));
}

export interface Delivery { day: Date; time: string; note: string; asked: boolean }

export function readDelivery(text: string, now: Date): { delivery: Delivery; found: Found[] } {
  const found: Found[] = [];
  const take = (m: RegExpExecArray | null) => {
    if (m) found.push({ start: m.index, end: m.index + m[0].trimEnd().length, text: m[0].trimEnd() });
    return m;
  };
  const { day: today } = dubaiClock(now);
  const earliest = earliestDelivery(now);
  let wanted: Date | null = null;

  const dated = take(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join("|")})[a-z]*\\b`, "i").exec(text))
    ?? take(/\b(?:on|for|by|date)\s+(\d{1,2})[/-](\d{1,2})\b/i.exec(text));
  if (dated) {
    const month = /^\d+$/.test(dated[2]) ? Number(dated[2]) - 1 : MONTHS.indexOf(dated[2].slice(0, 3).toLowerCase());
    let d = new Date(Date.UTC(today.getUTCFullYear(), month, Number(dated[1])));
    if (d < addDays(today, -60)) d = new Date(Date.UTC(today.getUTCFullYear() + 1, month, Number(dated[1])));
    wanted = d;
  } else if (take(/\b(?:day after tom+or+ow|parso)\b/i.exec(text))) wanted = addDays(today, 2);
  else if (take(/\b(?:tom+or+ow|tmrw|tmr|tmw|tom|2moro|2mrw|kal|naale|bukra)\b/i.exec(text))) wanted = addDays(today, 1);
  else if (take(/\b(?:today|tdy|aaj|tonight)\b/i.exec(text))) wanted = today;
  else {
    const w = take(WEEKDAY.exec(text));
    if (w) {
      const target = DAY_NAMES.findIndex((n) => n.toLowerCase().startsWith(w[1].slice(0, 3).toLowerCase()));
      wanted = addDays(today, (target - today.getUTCDay() + 7) % 7 || 7);
    }
  }

  const clock = take(/\b(before|by|after|around|at)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b(?!\s*(?:ctn|carton|box|kg|pkt|\/|x))/i.exec(text))
    ?? take(/\b()(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i.exec(text));
  const part = take(/\b(early morning|morning|subah|afternoon|evening|noon)\b/i.exec(text));
  let time = "";
  if (clock) {
    const suffix = clock[4]?.toUpperCase() ?? (Number(clock[2]) < 7 || Number(clock[2]) === 12 ? "PM" : "AM");
    time = `${clock[1] ? `${clock[1].toLowerCase()} ` : ""}${clock[2]}${clock[3] ? `:${clock[3]}` : ""} ${suffix}`;
  } else if (part) time = part[1].toLowerCase() === "subah" ? "morning" : part[1].toLowerCase();

  let day = wanted ?? earliest;
  let note = "";
  if (wanted) {
    if (day < today) { day = earliest; note = "That date has passed, so this is the next available day."; }
    else if (day < earliest) {
      day = earliest;
      note = wanted.getTime() === today.getTime()
        ? "They asked for today. Next day is the earliest."
        : "The next delivery day after an order placed now.";
    }
    if (wanted >= today && wanted.getUTCDay() === 0) note = "They asked for Sunday. There is no delivery on Sundays.";
    else if (wanted >= today && isHoliday(wanted)) note = "They asked for a public holiday. There is no delivery that day.";
    day = nextOpenDay(day);
  } else note = "No day given, so this is the next delivery day.";
  return { delivery: { day, time, note, asked: Boolean(wanted) }, found };
}

export function readCustomer(text: string): { person: string; business: string; found: Found[] } {
  const found: Found[] = [];
  let person = "";
  let business = "";
  const who = /\b(?:this is|i am|i'm|im|its|it's)\s+([a-z][a-z.]+)(?=\s+(?:here|from)\b|\s*[,.\n]|\s*$)/i.exec(text);
  if (who) {
    person = who[1].charAt(0).toUpperCase() + who[1].slice(1);
    found.push({ start: who.index, end: who.index + who[0].length, text: who[0] });
  }
  const from = /\bfrom\s+([^\n,.;:\d]{3,40})/i.exec(text);
  if (from) {
    const name = from[1].replace(/\s+(?:pls|please|need|want|send|order|for|tomorrow|tmrw|here)\b.*$/i, "").trim();
    if (name) {
      business = name;
      found.push({ start: from.index, end: from.index + from[0].indexOf(name) + name.length, text: name });
    }
  }
  return { person, business, found };
}
