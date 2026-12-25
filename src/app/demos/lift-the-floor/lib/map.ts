/*
  The map of a made-up airport: what each thing on the floor needs from the
  boxes under it. Real IT teams keep the same kind of map in their service tool.
*/
export type BoxId =
  | "deskA" | "deskB" | "gateA" | "gateB"
  | "wifi" | "print" | "login" | "names" | "address" | "phones" | "screens" | "checkin";
export type Kind = "computer" | "printer" | "phone" | "reader" | "screen" | "tablet";
/** What a caller notices. */
export type Sign = "offline" | "sign-in" | "app" | "nothing" | "dead" | "rejects" | "frozen";
export type Zone = "deskA" | "deskB" | "gateA" | "gateB";
export type Device = { id: string; kind: Kind; place: string; zone: Zone };

export const BOXES: { id: BoxId; name: string; short: string; team: string; job: string; checks: [string, string, string] }[] = [
  { id: "deskA", name: "Switch for desks 1 to 6", short: "Desks 1 to 6", team: "Network", job: "connects everything with a cable at desks 1 to 6",
    checks: ["Ping the switch from your own desk.", "Ask someone on site to look at its lights and its power cable.", "If only the uplink light is off, move the cable to the spare port."] },
  { id: "deskB", name: "Switch for desks 7 to 12", short: "Desks 7 to 12", team: "Network", job: "connects everything with a cable at desks 7 to 12",
    checks: ["Ping the switch from your own desk.", "Ask someone on site to look at its lights and its power cable.", "If only the uplink light is off, move the cable to the spare port."] },
  { id: "gateA", name: "Switch for gates 1 to 4", short: "Gates 1 to 4", team: "Network", job: "connects everything with a cable at gates 1 to 4",
    checks: ["Ping the switch from your own desk.", "Ask someone on site to look at its lights and its power cable.", "If only the uplink light is off, move the cable to the spare port."] },
  { id: "gateB", name: "Switch for gates 5 to 8", short: "Gates 5 to 8", team: "Network", job: "connects everything with a cable at gates 5 to 8",
    checks: ["Ping the switch from your own desk.", "Ask someone on site to look at its lights and its power cable.", "If only the uplink light is off, move the cable to the spare port."] },
  { id: "wifi", name: "Wi-Fi controller", short: "Wi-Fi", team: "Network", job: "runs the wireless network for tablets",
    checks: ["Look for the staff network on your own phone.", "Open the controller and see how many access points are online.", "Move it to the standby controller."] },
  { id: "print", name: "Print server", short: "Print", team: "Servers", job: "sends bag tags to the printers",
    checks: ["Open the print queue and look for one stuck job on top.", "Restart the print spooler service.", "Check the free space on the disk."] },
  { id: "login", name: "Sign-in server", short: "Sign-in", team: "Identity", job: "checks user names and passwords",
    checks: ["Sign in with a test user on another network.", "Check that the clock of the server is right.", "Send sign-ins to the second domain controller."] },
  { id: "names", name: "Name server (DNS)", short: "Names", team: "Servers", job: "turns names into addresses, so programs can find each other",
    checks: ["Run nslookup for the check-in system.", "Open the check-in system by its IP address. If that works, it is the names.", "Restart the DNS service, then clear one computer's DNS cache and try again."] },
  { id: "address", name: "Address server (DHCP)", short: "Addresses", team: "Servers", job: "gives a network address to each thing that starts",
    checks: ["Look for an address that starts with 169.254 on a broken computer.", "Check if the address pool is full.", "Restart the DHCP service and renew one computer."] },
  { id: "phones", name: "Phone server", short: "Phones", team: "Voice", job: "connects the desk phones",
    checks: ["Call a desk phone from your mobile.", "Check how many phones are registered.", "Move the phones to the second call server."] },
  { id: "screens", name: "Screen server", short: "Screens", team: "Airport systems", job: "sends flight details to the gate screens",
    checks: ["Open the screen page on your own computer.", "Check when the last flight update came in.", "Restart the display service."] },
  { id: "checkin", name: "Check-in system", short: "Check-in", team: "Applications", job: "holds bookings, seats and boarding passes",
    checks: ["Open it yourself and read the exact error.", "Ask the vendor if other airports have the same problem.", "Start the paper process at the gates that board next."] },
];
export const BOX = Object.fromEntries(BOXES.map((b) => [b.id, b])) as Record<BoxId, (typeof BOXES)[number]>;

export const DEVICES: Device[] = [
  ...Array.from({ length: 12 }, (_, i) => (["computer", "printer", "phone"] as const).map((kind): Device =>
    ({ id: `D${i + 1}-${kind}`, kind, place: `D${i + 1}`, zone: i < 6 ? "deskA" : "deskB" }))).flat(),
  ...Array.from({ length: 8 }, (_, i) => (["computer", "reader", "screen", "phone"] as const).map((kind): Device =>
    ({ id: `G${i + 1}-${kind}`, kind, place: `G${i + 1}`, zone: i < 4 ? "gateA" : "gateB" }))).flat(),
  ...["D2", "D5", "D9", "G2", "G5", "G7"].map((place): Device =>
    ({ id: `${place}-tablet`, kind: "tablet", place, zone: "gateA" })),
];
export const DEVICE = Object.fromEntries(DEVICES.map((d) => [d.id, d])) as Record<string, Device>;

/** How often people call about a thing that is broken. A dead desk phone annoys nobody for a while. */
export const VOICE: Record<Kind, number> = { computer: 1, printer: 0.8, reader: 0.9, screen: 0.45, tablet: 0.6, phone: 0.25 };

const CABLE: Partial<Record<Kind, Sign>> = { computer: "offline", printer: "nothing", phone: "dead", reader: "nothing", screen: "frozen" };

/** What a broken box does to a device: signs, and how likely each one is. */
export function effect(box: BoxId, device: Device): [Sign, number][] {
  const { kind, zone } = device;
  switch (box) {
    case "deskA": case "deskB": case "gateA": case "gateB":
      return zone === box && CABLE[kind] ? [[CABLE[kind]!, 1]] : [];
    case "wifi": return kind === "tablet" ? [["offline", 1]] : [];
    case "print": return kind === "printer" ? [["nothing", 1]] : [];
    case "login": return kind === "computer" ? [["sign-in", 0.55]] : kind === "tablet" ? [["sign-in", 0.4]] : [];
    case "names":
      return kind === "computer" || kind === "tablet" ? [["app", 1]] : kind === "printer" ? [["nothing", 0.5]] : kind === "screen" ? [["frozen", 0.3]] : [];
    case "address": {
      // Only things that started again tonight ask for a new address.
      const sign = kind === "tablet" ? "offline" : CABLE[kind];
      return sign ? [[sign, 0.35]] : [];
    }
    case "phones": return kind === "phone" ? [["dead", 1]] : [];
    case "screens": return kind === "screen" ? [["frozen", 1]] : [];
    case "checkin": return kind === "computer" || kind === "tablet" ? [["app", 1]] : kind === "reader" ? [["rejects", 1]] : [];
  }
}

/** The boxes a device hangs on. */
export const needs = (device: Device) => BOXES.filter((b) => effect(b.id, device).length > 0).map((b) => b.id);

/** All signs that a kind of device can show, for the small daily problems. */
export const SIGNS: Record<Kind, Sign[]> = {
  computer: ["offline", "sign-in", "app"], printer: ["nothing"], phone: ["dead"],
  reader: ["nothing", "rejects"], screen: ["frozen"], tablet: ["offline", "sign-in", "app"],
};
