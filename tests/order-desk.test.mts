import assert from "node:assert/strict";
import { test } from "node:test";
import { byId } from "../src/app/demos/order-desk/lib/catalogue.ts";
import { formatDay } from "../src/app/demos/order-desk/lib/context.ts";
import { readOrder } from "../src/app/demos/order-desk/lib/parse.ts";
import { toCsv, totals, writeReply } from "../src/app/demos/order-desk/lib/reply.ts";

/** Wednesday 23 December 2026, 11:00 in Dubai. */
const NOW = new Date("2026-12-23T07:00:00Z");
const read = (text: string, now = NOW) => readOrder(text, now);
const short = (text: string) => read(text).lines.map((l) => `${l.status} ${l.cartons} ${l.productId ?? l.options.join("|")}`.trim());

test("quantity before or after the item", () => {
  assert.deepEqual(short("3 ctn chicken thigh boneless"), ["matched 3 thigh-bl"]);
  assert.deepEqual(short("hash browns x4"), ["matched 4 hash-brown"]);
  assert.deepEqual(short("onion rings 2"), ["matched 2 onion-rings"]);
});

test("several items on one line", () => {
  assert.deepEqual(short("2 ctn paneer 5 box coated fries 6mm and 1 ctn falafel"), ["matched 2 paneer", "matched 5 fries-coat-6", "matched 1 falafel"]);
  assert.deepEqual(short("fish finger 2 ctn and 3 ctn beef burger patty"), ["matched 2 fish-finger", "matched 3 beef-burger"]);
});

test("sizes are not read as quantities", () => {
  assert.deepEqual(short("prawns 16/20 2 ctn"), ["matched 2 shrimp-1620"]);
  assert.deepEqual(short("whole chicken 1100 10 ctn"), ["matched 10 whole-1100"]);
  assert.deepEqual(short("fries 6mm shoestring 2 ctn"), ["matched 2 fries-6-shoe"]);
});

test("Hindi words, short forms and typos", () => {
  assert.deepEqual(short("2 ctn chiken zingr fillet"), ["matched 2 zinger-fillet"]);
  assert.deepEqual(short("1 ctn mutton keema"), ["matched 1 mince-mutton"]);
  assert.deepEqual(short("4 veg burgr"), ["matched 4 veg-burger"]);
  assert.deepEqual(short("1 ctn mozarella"), ["matched 1 mozzarella"]);
});

test("kilos and packets become full cartons, and say so", () => {
  const [l] = read("20 kg chicken breast").lines;
  assert.equal(l.cartons, 2);
  assert.match(l.note, /2 cartons are 24 kg/);
  assert.equal(read("24 kg chicken breast").lines[0].note, "");
  assert.equal(read("veg spring rolls 40 pkt").lines[0].cartons, 8);
});

test("asks when several products fit", () => {
  const [l] = read("shrimps 1 carton").lines;
  assert.equal(l.status, "choose");
  assert.equal(l.options.length, 4);
  const [mince] = read("16 kg beef mince").lines;
  assert.equal(mince.cartons, 0, "carton count waits for the choice");
  assert.equal(mince.asked, "16 kg");
});

test("sold out items offer something in stock", () => {
  const [l] = read("amul butter salted 1").lines;
  assert.equal(l.status, "soldout");
  assert.deepEqual(l.options, ["butter"]);
  for (const o of read("cheese spring roll 2 ctn").lines[0].options) assert.ok(!byId.get(o)!.soldOut);
});

test("never guesses items that are not in the list", () => {
  assert.equal(read("kitchen tissue roll 10 pcs").lines[0].status, "unknown");
  assert.equal(read("5 ctn chicken").lines[0].status, "unknown");
  assert.deepEqual(read("hello how are you\ncan you send me price list").lines, []);
});

test("customer, place and time", () => {
  const o = read("Salam, this is Faisal from Blue Lantern Kitchen Karama\nneed tmrw before 10\n3 ctn paneer");
  assert.equal(o.person, "Faisal");
  assert.equal(o.business, "Blue Lantern Kitchen");
  assert.deepEqual(o.place, { area: "Karama", emirate: "Dubai" });
  assert.equal(formatDay(o.delivery.day), "Thursday 24 December");
  assert.equal(o.delivery.time, "before 10 AM");
  assert.equal(o.lines.length, 1);
});

test("delivery rules: 10 PM cut-off, no Sunday, no same day", () => {
  const late = new Date("2026-12-23T18:30:00Z"); // 22:30 in Dubai
  assert.equal(formatDay(read("2 ctn paneer tomorrow", late).delivery.day), "Friday 25 December");
  assert.equal(formatDay(read("2 ctn paneer on sunday").delivery.day), "Monday 28 December");
  assert.equal(formatDay(read("2 ctn paneer today").delivery.day), "Thursday 24 December");
  const saturday = new Date("2026-12-26T07:00:00Z");
  assert.equal(formatDay(read("2 ctn paneer", saturday).delivery.day), "Monday 28 December");
  const newYearsEve = new Date("2026-12-31T07:00:00Z");
  assert.equal(formatDay(read("2 ctn paneer tomorrow", newYearsEve).delivery.day), "Saturday 2 January");
  assert.match(read("2 ctn paneer tomorrow", newYearsEve).delivery.note, /public holiday/);
});

test("every highlighted phrase is really in the message", () => {
  const text = "bhai kal ke liye 5 carton chicken wings, 2 ctn paneer, 16 kg beef keema aur 3 ctn matar\nSharjah rolla";
  const o = read(text);
  assert.equal(o.lines.length, 4);
  for (const l of o.lines) assert.equal(text.slice(l.source.start, l.source.end), l.source.text);
});

test("the reply asks short questions and never confirms unclear items", () => {
  const reply = writeReply(read("this is Faisal, 3 ctn paneer, shrimps 1 ctn, 25kg fries 9mm, amul butter salted 1, 16 kg beef mince"));
  assert.match(reply, /^Hello Faisal,/);
  assert.match(reply, /3 ctn Fresh Malai Paneer 10x1 kg \(Golden Fresh\)/);
  assert.match(reply, /Fries 9 mm: Golden Fresh \(AED 57\.90\), Golden Crunch \(AED 60\.00\) or American Mark \(AED 64\.00\)\?/);
  assert.match(reply, /Beef Mince: 20x400 g \(AED 43\.00\) or 10x1 kg \(AED 280\.90\)\?/);
  assert.match(reply, /Which area should we deliver to\?/);
  assert.doesNotMatch(reply, /1 ctn Shrimps/);
});

test("totals follow the delivery rules", () => {
  const free = totals(read("1 ctn paneer, Karama"));
  assert.equal(free.fee, 0);
  assert.equal(free.total.toFixed(2), (245.9 * 1.05).toFixed(2));
  assert.equal(totals(read("1 ctn mixed vegetables, Abu Dhabi")).fee, 60);
  assert.equal(totals(read("1 ctn mixed vegetables, Karama")).belowMinimum, true);
});

test("the download has one row per item", () => {
  const rows = toCsv(read("2 ctn paneer\nshrimps 1 carton\nDeira")).split("\r\n");
  assert.equal(rows.length, 3);
  assert.match(rows[1], /Fresh Malai Paneer,10x1 kg,Golden Fresh,2,245\.90,491\.80,ready/);
  assert.match(rows[2], /to check/);
});
