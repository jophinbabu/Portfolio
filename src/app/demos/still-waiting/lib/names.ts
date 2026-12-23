/** What the fields of a message mean, in plain words. */
const NAMES: Record<string, string[]> = {
  MSH: ["", "the sign between fields", "the other signs", "the system that sends", "the place that sends", "the system that receives", "the place that receives", "time of sending", "security", "kind of message", "number of this message", "real (P) or test (T)", "HL7 version"],
  EVN: ["", "what happened", "when it was recorded"],
  PID: ["", "line number", "patient number (old field)", "patient number", "other patient number", "patient name", "mother's name", "date of birth", "sex", "other name", "", "address", "country", "phone at home", "phone at work", "language", "marital status", "religion", "account number", "Emirates ID"],
  PV1: ["", "line number", "kind of patient: in bed (I), visitor (O), emergency (E)", "ward, room and bed", "kind of admission", "", "earlier bed", "doctor in charge", "doctor who referred", "other doctors", "department"],
  ORC: ["", "new order, change or cancel", "order number of the hospital", "order number of the lab or X-ray", "", "state of the order", "", "", "", "time of the order", "", "", "doctor who ordered"],
  OBR: ["", "line number", "order number of the hospital", "order number of the lab or X-ray", "the test that was ordered", "", "", "time the sample was taken"],
  OBX: ["", "line number", "kind of value: number (NM), number with a sign (SN), text (ST)", "the test", "", "the result", "unit", "normal range", "high (H), low (L) or normal (N)", "", "", "final (F), early (P) or corrected (C)", "", "", "time the sample was taken"],
  DG1: ["", "line number", "", "diagnosis", "diagnosis as text", "", "final or working diagnosis"],
};
const MORE: Record<string, string> = { "PV1-19": "visit number", "PV1-36": "how the patient left", "PV1-44": "time of admission", "PV1-45": "time of discharge", "OBR-16": "doctor who ordered", "OBR-22": "time of the result", "OBR-24": "department that did the test", "OBR-25": "state of the result", "NTE-3": "a note" };
export const LINES: Record<string, string> = { MSH: "Sender and receiver", EVN: "What happened", PID: "Patient", PV1: "Visit", ORC: "Order", OBR: "Test", OBX: "Result", DG1: "Diagnosis", NTE: "Note" };
export const meaning = (segment: string, field: number) => MORE[`${segment}-${field}`] || NAMES[segment]?.[field] || "";
