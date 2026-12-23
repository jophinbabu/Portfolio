/** The rules of the small blood bank. Simplified from India's donor guidelines and the usual ABO table. Everybody here is invented. */
export type Abo = "O" | "A" | "B" | "AB";
export type Group = { abo: Abo; rh: boolean };
export type Part = "red" | "plasma" | "platelets";
export type Donor = { id: string; name: string; sex: "Man" | "Woman"; age: number; group: Group; kg: number; hb: number; lastDays: number | null; last: string };
/** `group` is null when nobody knows it yet. */
export type Patient = { id: string; who: string; why: string; group: Group | null };
export type Verdict = { kind: "fits" | "save" | "stop"; clumps: boolean; title: string; text: string };

export const PARTS: { id: Part; code: string; name: string; ml: number; lasts: string; keep: string }[] = [
  { id: "red", code: "PRBC", name: "Red cells", ml: 305, lasts: "42 days", keep: "fridge" },
  { id: "platelets", code: "PLT", name: "Platelets", ml: 70, lasts: "5 days", keep: "shaker at room temperature" },
  { id: "plasma", code: "FFP", name: "Plasma", ml: 190, lasts: "1 year", keep: "freezer" },
];
export const TESTS = ["HIV", "Hepatitis B", "Hepatitis C", "Syphilis", "Malaria"];
export const LEAST_HB = 12.5, LEAST_KG = 45, GAP = { Man: 90, Woman: 120 };

const g = (abo: Abo, rh: boolean): Group => ({ abo, rh });
export const say = (group: Group | null) => (group ? `${group.abo}${group.rh ? "+" : "−"}` : "?");
const antigens = (abo: Abo) => (abo === "O" ? "" : abo);
const within = (a: string, b: string) => [...a].every((c) => b.includes(c));

export const DONORS: Donor[] = [
  { id: "anil", name: "Anil Varghese", sex: "Man", age: 34, group: g("O", false), kg: 71, hb: 14.2, lastDays: 160, last: "5 months ago" },
  { id: "meera", name: "Meera Nair", sex: "Woman", age: 26, group: g("A", true), kg: 57, hb: 11.1, lastDays: null, last: "First time" },
  { id: "joseph", name: "Joseph Kurian", sex: "Man", age: 41, group: g("AB", true), kg: 80, hb: 15, lastDays: 40, last: "40 days ago" },
  { id: "fathima", name: "Fathima Rahman", sex: "Woman", age: 29, group: g("B", true), kg: 61, hb: 13.4, lastDays: null, last: "First time" },
];

/** Why this person cannot give blood today, or null when they can. */
export function refuse(d: Donor): { field: "hb" | "kg" | "last"; text: string } | null {
  if (d.hb < LEAST_HB) return { field: "hb", text: `Haemoglobin is ${d.hb}. It must be at least ${LEAST_HB}, so giving blood today could harm the donor.` };
  if (d.kg < LEAST_KG) return { field: "kg", text: `Weight is ${d.kg} kg. It must be at least ${LEAST_KG} kg.` };
  if (d.lastDays !== null && d.lastDays < GAP[d.sex]) return { field: "last", text: `Last gave blood ${d.lastDays} days ago. The body needs ${GAP[d.sex]} days, so there are ${GAP[d.sex] - d.lastDays} to go.` };
  return null;
}

/** Red cells carry the donor's markers. Plasma carries the donor's antibodies, so its rule runs the other way. Platelets float in plasma. */
export function fits(part: Part, donor: Group, patient: Group | null): boolean {
  const them = patient ?? (part === "red" ? g("O", false) : g("AB", false));
  if (part === "red") return within(antigens(donor.abo), antigens(them.abo)) && (!donor.rh || them.rh);
  return within(antigens(them.abo), antigens(donor.abo));
}

export const WARDS: Record<string, Record<Part, Patient[]>> = {
  anil: {
    red: [
      { id: "r1", who: "Ward 3, bed 8", why: "Planned surgery", group: g("A", true) },
      { id: "r2", who: "Emergency room", why: "Road accident, group not known yet", group: null },
      { id: "r3", who: "Ward 5, bed 2", why: "Anaemia", group: g("AB", false) },
    ],
    platelets: [
      { id: "t1", who: "Ward 7, bed 4", why: "Dengue fever", group: g("B", true) },
      { id: "t2", who: "Ward 7, bed 9", why: "Dengue fever", group: g("O", true) },
      { id: "t3", who: "Cancer ward, bed 1", why: "After chemotherapy", group: g("A", false) },
    ],
    plasma: [
      { id: "p1", who: "Intensive care, bed 3", why: "Severe burns", group: g("AB", true) },
      { id: "p2", who: "Ward 2, bed 6", why: "Liver disease", group: g("A", true) },
      { id: "p3", who: "Intensive care, bed 5", why: "Bleeding after surgery", group: g("O", false) },
    ],
  },
  fathima: {
    red: [
      { id: "r1", who: "Ward 3, bed 8", why: "Planned surgery", group: g("O", true) },
      { id: "r2", who: "Emergency room", why: "Road accident, group not known yet", group: null },
      { id: "r3", who: "Ward 5, bed 2", why: "Anaemia", group: g("B", true) },
    ],
    platelets: [
      { id: "t1", who: "Ward 7, bed 4", why: "Dengue fever", group: g("B", false) },
      { id: "t2", who: "Ward 7, bed 9", why: "Dengue fever", group: g("A", true) },
      { id: "t3", who: "Cancer ward, bed 1", why: "After chemotherapy", group: g("AB", true) },
    ],
    plasma: [
      { id: "p1", who: "Intensive care, bed 3", why: "Severe burns", group: g("A", true) },
      { id: "p2", who: "Ward 2, bed 6", why: "Liver disease", group: g("O", true) },
      { id: "p3", who: "Intensive care, bed 5", why: "Bleeding after surgery", group: g("AB", false) },
    ],
  },
};

const an = (group: Group) => `${/^[AO]/.test(group.abo) ? "an" : "a"} ${say(group)}`;
const both = (letters: string) => [...letters].join(" and ");

export function judge(part: Part, donor: Group, patient: Patient, waiting: Patient[]): Verdict {
  const them = patient.group;
  if (!fits(part, donor, them)) {
    if (part === "red") {
      if (!them) return { kind: "stop", clumps: true, title: "Stopped", text: `Nobody knows this patient's group yet. Until then, only O− red cells are safe, and this bag is ${say(donor)}.` };
      const wrong = [...antigens(donor.abo)].filter((c) => !antigens(them.abo).includes(c)).join("");
      if (!wrong) return { kind: "stop", clumps: false, title: "Stopped", text: "This patient is Rh negative and the bag is Rh positive. The body could make antibodies that are dangerous the next time." };
      return { kind: "stop", clumps: true, title: "Stopped", text: `The plasma of ${an(them)} patient attacks ${both(wrong)} cells. The new cells would clump together in the blood.` };
    }
    const hurt = them ? [...antigens(them.abo)].filter((c) => !antigens(donor.abo).includes(c)).join("") : "A";
    return { kind: "stop", clumps: true, title: "Stopped", text: `This time the bag attacks. ${part === "plasma" ? "Plasma" : "The plasma around platelets"} from ${say(donor)} carries antibodies against ${both(hurt)}, so the patient's own cells would clump.` };
  }
  if (part === "red" && say(donor) === "O−" && them && waiting.some((w) => !w.group))
    return { kind: "save", clumps: false, title: "It fits, but wait", text: `Other bags also fit ${an(them)} patient. Someone in the emergency room can only take O−, and this is the bag.` };
  return { kind: "fits", clumps: false, title: "It fits", text: !them ? "O− red cells carry none of the A, B or Rh markers, so they are used when nobody knows the group." : part === "red" ? "The patient's plasma leaves these cells alone. They stay apart and keep moving." : "Nothing in this bag attacks the patient's cells. They stay apart and keep moving." };
}
