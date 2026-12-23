import { parse } from "./hl7.ts";
import type { Case, Known } from "./check.ts";

/** The hospital in this demo. Every person, number and result is invented. */
export const HOSPITAL: Known = {
  patients: [
    { number: "00012877", family: "RAHMAN", given: "SALMA", born: "19680314", emiratesId: "784196800000017" },
    { number: "00104410", family: "FERNANDES", given: "JOEL", born: "19790822", emiratesId: "784197900000025" },
    { number: "00098302", family: "HASSAN", given: "MARIAM", born: "19901105", emiratesId: "784199000000033" },
    { number: "00110956", family: "PILLAI", given: "ANIL", born: "19550709", emiratesId: "784195500000041" },
    { number: "00087144", family: "REYES", given: "GRACE", born: "19840217", emiratesId: "784198400000058" },
  ],
  tests: [{ code: "2823-3", name: "Potassium" }, { code: "89579-7", name: "Troponin I, high sensitivity" }, { code: "33959-8", name: "Procalcitonin" }, { code: "718-7", name: "Hemoglobin" }, { code: "2951-2", name: "Sodium" }],
  map: { K: "2823-3", NA: "2951-2", HB: "718-7" },
  pictures: [{ accession: "RAD20418", patient: "00098302", born: "19901105" }, { accession: "RAD-20417", patient: "00087144", born: "19840217" }],
};
export type Spot = "lab" | "post" | "records" | "xray" | "gate";
export type Call = {
  id: string; /** What the caller says. */ says: string; /** Short name on the button. */ short: string; who: string; waits: string;
  /** Where the message gets stuck, and where it wants to go. */ stop: Spot; from: Spot; to: "doctor" | "city"; /** Other messages behind it with the same problem. */ behind: number; since: string;
  after: string; /** So that it does not come back. */ next: string; text: string;
};
export const CALLS: Call[] = [
  { id: "potassium", short: "Potassium", says: "Where is Mrs. Rahman's potassium?", who: "Intensive care", waits: "1 h 52 min", stop: "records", from: "lab", to: "doctor", behind: 37, since: "when the lab system was updated at 05:20", after: "6.8. Thank you, I am with her now.", next: "Test one patient number with zeros at the front after every update of the lab system.",
    text: String.raw`MSH|^~\&|LIS|LAB|HIS|HOSPITAL|20261224071200||ORU^R01^ORU_R01|LAB-118207|P|2.5.1
PID|1||12877^^^HOSPITAL^MRN||RAHMAN^SALMA||19680314|F
PV1|1|I|ICU^04^1||||1180^HADDAD^OMAR||||||||||||V-260771
OBR|1|ORD-55102|L26-88213|2823-3^Potassium^LN|||20261224064000|||||||||1180^HADDAD^OMAR||||||20261224071100||CH|F
OBX|1|NM|2823-3^Potassium^LN||6.8|mmol/L|3.5-5.1|HH|||F|||20261224064000` },
  { id: "troponin", short: "Troponin", says: "Chest pain in bed 2. The troponin field is empty.", who: "Emergency room", waits: "46 min", stop: "post", from: "lab", to: "doctor", behind: 41, since: "when the new analyzer started on Monday", after: "Below 3. Good news for him.", next: "Ask the lab system vendor to send results with a sign as SN, and test the lowest and highest values.",
    text: String.raw`MSH|^~\&|LIS|LAB|HIS|HOSPITAL|20261224083000||ORU^R01^ORU_R01|LAB-118342|P|2.5.1
PID|1||00104410^^^HOSPITAL^MRN||FERNANDES^JOEL||19790822|M
PV1|1|E|ER^02^1||||1204^NAIR^DEEPA||||||||||||V-260803
OBR|1|ORD-55167|L26-88301|89579-7^Troponin I, high sensitivity^LN|||20261224080500|||||||||1204^NAIR^DEEPA||||||20261224082900||CH|F
OBX|1|NM|89579-7^Troponin I, high sensitivity^LN||<3|ng/L|0-34|N|||F|||20261224080500` },
  { id: "new-test", short: "New test", says: "The lab says they sent the procalcitonin. I see nothing.", who: "Ward 3", waits: "3 h 20 min", stop: "post", from: "lab", to: "doctor", behind: 12, since: "when the lab added the test yesterday", after: "There it is. Thank you.", next: "Before a new test goes live, send one result through all systems and look at the doctor's screen.",
    text: String.raw`MSH|^~\&|LIS|LAB|HIS|HOSPITAL|20261224061500||ORU^R01^ORU_R01|LAB-118120|P|2.5.1
PID|1||00110956^^^HOSPITAL^MRN||PILLAI^ANIL||19550709|M
PV1|1|I|W3^11^2||||1177^SAEED^LAYLA||||||||||||V-260744
OBR|1|ORD-55031|L26-88097|PCT2^Procalcitonin^L|||20261224053000|||||||||1177^SAEED^LAYLA||||||20261224061400||CH|F
OBX|1|NM|PCT2^Procalcitonin^L||0.62|ng/mL|<0.5|H|||F|||20261224053000` },
  { id: "x-ray", short: "X-ray", says: "The X-ray is done. Why can't I open it?", who: "Bone clinic", waits: "35 min", stop: "xray", from: "xray", to: "doctor", behind: 6, since: "when the picture numbers were typed by hand", after: "Now I can see it. No fracture.", next: "Let the X-ray machine take name and number from the work list, so nobody has to type them.",
    text: String.raw`MSH|^~\&|HIS|HOSPITAL|RIS|RADIOLOGY|20261224091000||ORM^O01^ORM_O01|HIS-660218|P|2.5.1
PID|1||00098302^^^HOSPITAL^MRN||HASSAN^MARIAM||19901105|F
PV1|1|O|ORTHO^^||||1093^COSTA^RITA||||||||||||V-260829
ORC|NW|ORD-55190|RAD-20418||SC||||20261224090900|||1093^COSTA^RITA
OBR|1|ORD-55190|RAD-20418|73110^X-ray of the wrist^C4|||20261224090900|||||||||1093^COSTA^RITA||||||||RAD` },
  { id: "discharge", short: "Dubai record", says: "Sorry, I cannot take this discharge.", who: "Medical records", waits: "1 day", stop: "gate", from: "post", to: "city", behind: 9, since: "when the IDs were typed by hand instead of scanned", after: "Accepted. Thank you.", next: "Check the length of the Emirates ID on the registration screen, or scan the card.",
    text: String.raw`MSH|^~\&|HIS|DEMO-FACILITY|NABIDH|DHA|20261223164500||ADT^A03^ADT_A03|HIS-659904|P|2.5
EVN|A03|20261223164400
PID|1||00087144^^^DEMO-FACILITY^MRN||REYES^GRACE||19840217|F|||||||||||78419840000058
PV1|1|I|W2^07^1||||1177^SAEED^LAYLA||||||||||||V-260688^^^DEMO-FACILITY|||||||||||||||||01||||||||20261221093000|20261223164000
DG1|1||K35.80^Unspecified acute appendicitis^ICD-10-CM|||F` },
  { id: "silence", short: "Silence", says: "No lab results since eight. Is the lab asleep?", who: "Ward 2", waits: "55 min", stop: "lab", from: "lab", to: "doctor", behind: 56, since: "at 08:10, when the connection stopped", after: "Everything came at once. Thank you.", next: "Let the system watch for silence, so that nobody has to call. The last part of this page shows how.", text: "" },
];
export function open(call: Call): Case | null { const message = call.text ? parse(call.text) : null; return message && { message, known: HOSPITAL }; }
