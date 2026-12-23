export type Step =
  | { do: "clock"; value: string }
  | { do: "select"; label: string; value: string }
  | { do: "fill"; label: string; value: string }
  | { do: "click"; name: string; times?: 2 }
  | { do: "row"; label: string; value: string }
  | { do: "message"; value: string };

export interface Script { id: number; name: string; steps: Step[] }

/** Read by the robot on this page and printed as Playwright code. The app under test never sees them. */
export const SCRIPTS: Script[] = [
  {
    id: 1, name: "Shows the right fee and VAT", steps: [
      { do: "select", label: "Client", value: "mei" },
      { do: "select", label: "Fund", value: "mixed" },
      { do: "fill", label: "Amount in AED", value: "20000" },
      { do: "row", label: "Fee", value: "AED 300.00" },
      { do: "row", label: "VAT on the fee", value: "AED 15.00" },
      { do: "row", label: "Total", value: "AED 20,315.00" },
      { do: "click", name: "Buy" },
      { do: "message", value: "Order placed" },
    ],
  },
  {
    id: 2, name: "Never gives units for free", steps: [
      { do: "select", label: "Fund", value: "sukuk" },
      { do: "fill", label: "Amount in AED", value: "1003" },
      { do: "row", label: "Fee", value: "AED 15.05" },
      { do: "row", label: "Units", value: "78.1152" },
    ],
  },
  {
    id: 3, name: "Stops a risky fund for a careful client", steps: [
      { do: "select", label: "Client", value: "huda" },
      { do: "select", label: "Fund", value: "mixed" },
      { do: "fill", label: "Amount in AED", value: "5000" },
      { do: "click", name: "Buy" },
      { do: "message", value: "This fund is too risky for this client" },
    ],
  },
  {
    id: 4, name: "Spends all the cash, not one fils more", steps: [
      { do: "select", label: "Client", value: "rashid" },
      { do: "select", label: "Fund", value: "sukuk" },
      { do: "fill", label: "Amount in AED", value: "10000.01" },
      { do: "click", name: "Buy" },
      { do: "message", value: "Not enough cash" },
      { do: "fill", label: "Amount in AED", value: "10000" },
      { do: "click", name: "Buy" },
      { do: "message", value: "Order placed" },
    ],
  },
  {
    id: 5, name: "A double click makes one order", steps: [
      { do: "select", label: "Client", value: "mei" },
      { do: "fill", label: "Amount in AED", value: "5000" },
      { do: "click", name: "Buy", times: 2 },
      { do: "row", label: "Orders", value: "1" },
    ],
  },
  {
    id: 6, name: "Uses the right price day", steps: [
      { do: "clock", value: "2027-01-14T14:00" },
      { do: "row", label: "Price of", value: "Fri 15 Jan" },
      { do: "clock", value: "2027-01-15T14:00" },
      { do: "row", label: "Price of", value: "Mon 18 Jan" },
    ],
  },
];

/** The one that was missing at first. */
export const MISSING: Script = {
  id: 7, name: "Accepts exactly AED 1,000", steps: [
    { do: "fill", label: "Amount in AED", value: "999.99" },
    { do: "click", name: "Buy" },
    { do: "message", value: "The smallest order is AED 1,000.00" },
    { do: "fill", label: "Amount in AED", value: "1000" },
    { do: "click", name: "Buy" },
    { do: "message", value: "Order placed" },
  ],
};

const q = (s: string) => JSON.stringify(s);
export function code(s: Step): string {
  switch (s.do) {
    case "clock": return `await page.clock.setFixedTime(${q(s.value)})`;
    case "select": return `await page.getByLabel(${q(s.label)}).selectOption(${q(s.value)})`;
    case "fill": return `await page.getByLabel(${q(s.label)}).fill(${q(s.value)})`;
    case "click": return `await page.getByRole("button", { name: ${q(s.name)} }).${s.times ? "dblclick" : "click"}()`;
    case "row": return `await expect(row(${q(s.label)})).toHaveText(${q(s.value)})`;
    case "message": return `await expect(page.getByRole("status")).toHaveText(${q(s.value)})`;
  }
}
