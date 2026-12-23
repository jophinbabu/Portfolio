import { day, type Placement } from "./fee.ts";

export const TODAY = day("2026-12-23");
export const FROM = day("2026-09-01");
export const TO = day("2027-04-30");

const fee = (aed: number) => aed * 100;
const paid = (iso: string, net: number) => [{ day: day(iso), amount: net * 105, charge: 0 }];

/** Invented placements at invented companies. */
export const PLACEMENTS: Placement[] = [
  { id: "a", number: 201, role: "Finance Manager", client: "Harbour Foods", start: day("2026-09-07"), fee: fee(72000), payments: paid("2026-09-18", 72000) },
  { id: "b", number: 204, role: "Payments Engineer", client: "Marsa Pay", start: day("2026-10-05"), fee: fee(63000), payments: paid("2026-10-15", 63000) },
  { id: "c", number: 207, role: "HR Director", client: "Quill Insurance", start: day("2026-10-19"), fee: fee(96000), payments: paid("2026-11-16", 96000) },
  { id: "d", number: 209, role: "Legal Counsel", client: "Dune Capital", start: day("2026-11-09"), fee: fee(84000), payments: paid("2026-11-20", 84000) },
  { id: "e", number: 211, role: "Backend Engineer", client: "Marsa Pay", start: day("2026-11-23"), fee: fee(54000), payments: [] },
  { id: "f", number: 212, role: "Data Analyst", client: "Marsa Pay", start: day("2026-12-07"), fee: fee(42000), payments: [] },
  { id: "g", number: 214, role: "Marketing Lead", client: "Saffron Hotels", start: day("2026-12-14"), fee: fee(48000), payments: [] },
  { id: "h", number: 215, role: "Full Stack Engineer", client: "Falcon Ledger", start: day("2027-01-04"), fee: fee(60000), payments: [] },
];

export const STATEMENT = `20/11/2026  DUNE CAPITAL INV 209  88,200.00
16/12/2026  TRF MARSA PAY LTD INV211 212  100,800.00
21/12/2026  SAFFRON HOTELS GROUP LLC  50,373.75
22/12/2026  OFFICE RENT JANUARY  -18,500.00
23/12/2026  CASH DEPOSIT  2,000.00`;
