/** Rescue requests, crews and the clock. No screen code here, so the same file can run in a React Native app. */

export interface Point { x: number; y: number }
export interface LatLng { lat: number; lng: number }

/** The sample map is 12 km wide and 8 km high, centred on Al Badayer. x runs east and y runs south, in km. */
export const MAP = { width: 12, height: 8, centre: { lat: 24.9542, lng: 55.7266 } };

export function toLatLng(p: Point): LatLng {
  const lat = MAP.centre.lat + (MAP.height / 2 - p.y) / 110.9;
  const lng = MAP.centre.lng + (p.x - MAP.width / 2) / (111.32 * Math.cos((MAP.centre.lat * Math.PI) / 180));
  return { lat, lng };
}
export const formatLatLng = ({ lat, lng }: LatLng) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
export const distanceKm = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export type Kit = "winch" | "sand tracks" | "compressor" | "tyre kit" | "coolant" | "battery booster";
export type ProblemId = "sand" | "tyre" | "heat" | "start";

export const PROBLEMS: Record<ProblemId, { name: string; needs: Kit[]; steps: string[] }> = {
  sand: {
    name: "Stuck in sand",
    needs: ["winch", "sand tracks"],
    steps: [
      "Stop spinning the wheels. It digs the car deeper.",
      "Let the tyres down to about 12 to 15 psi. Below 10 psi a tyre can come off the rim.",
      "Clear the sand in front of the tyres and under the car.",
      "Keep the wheels straight and try to reverse gently along your own tracks.",
    ],
  },
  tyre: {
    name: "Tyre off the rim",
    needs: ["compressor", "tyre kit"],
    steps: ["Stop. Driving on it cuts the tyre.", "Move people to the high side, away from the car.", "Do not go under the car. Jacks sink in sand.", "Keep sand out of the rim until the crew comes."],
  },
  heat: {
    name: "Engine too hot",
    needs: ["coolant"],
    steps: ["Switch off the air conditioning and stop.", "Turn the front of the car into the wind if you can.", "Do not open the radiator cap while it is hot.", "Wait in the shade and drink water."],
  },
  start: {
    name: "Car will not start",
    needs: ["battery booster"],
    steps: ["Switch off lights, music and chargers.", "Check that the car is in P or N.", "Try once more, then stop so the battery is not drained.", "Stay with the car. It is easier to find than a person."],
  },
};

export interface Crew { id: string; name: string; car: string; kit: Kit[]; at: Point }
export type JobStatus = "new" | "coming" | "here" | "done";
export interface Job {
  id: number;
  problem: ProblemId;
  car: string;
  people: number;
  at: Point;
  /** What is sent to the crew. Real when the driver shares the phone's own position. */
  position: LatLng;
  status: JobStatus;
  crewId: string | null;
  /** Minutes on the demo clock. */
  askedAt: number;
  arrivedAt: number | null;
  doneAt: number | null;
  mine: boolean;
}
export type Draft = Pick<Job, "problem" | "car" | "people" | "at" | "position">;

export interface State {
  minute: number;
  signal: boolean;
  /** A request made without signal. It stays on the phone until signal is back. */
  saved: Job | null;
  jobs: Job[];
  crews: Crew[];
  nextId: number;
}

export type Action =
  | { type: "tick"; minutes: number }
  | { type: "ask"; draft: Draft }
  | { type: "signal"; on: boolean }
  | { type: "send"; jobId: number; crewId: string }
  | { type: "out"; jobId: number }
  | { type: "again" };

/** Average speed over soft sand, measured in a straight line. */
export const KM_PER_MINUTE = 0.4;

export const START: State = {
  minute: 16 * 60 + 20,
  signal: true,
  saved: null,
  nextId: 2,
  crews: [
    { id: "c1", name: "Crew 1", car: "Nissan Patrol", kit: ["winch", "sand tracks", "battery booster"], at: { x: 9.5, y: 6.4 } },
    { id: "c2", name: "Crew 2", car: "Land Cruiser 79", kit: ["compressor", "tyre kit", "coolant", "sand tracks"], at: { x: 6.6, y: 5.7 } },
    { id: "c3", name: "Crew 3", car: "Ford Raptor", kit: ["winch", "sand tracks", "coolant"], at: { x: 1.3, y: 6.3 } },
  ],
  jobs: [
    { id: 1, problem: "heat", car: "Jeep Wrangler", people: 3, at: { x: 2.4, y: 2.1 }, position: toLatLng({ x: 2.4, y: 2.1 }), status: "coming", crewId: "c3", askedAt: 16 * 60 + 11, arrivedAt: null, doneAt: null, mine: false },
  ],
};

export const jobOf = (s: State, crewId: string) => s.jobs.find((j) => j.crewId === crewId && j.status !== "done") ?? null;
export const myJob = (s: State) => s.jobs.find((j) => j.mine) ?? null;
export const etaMinutes = (crew: Crew, to: Point) => Math.max(1, Math.ceil(distanceKm(crew.at, to) / KM_PER_MINUTE));

/** Free crews for a job. The right equipment comes first, then the shortest drive. */
export function rankCrews(s: State, job: Job) {
  return s.crews
    .filter((c) => !jobOf(s, c.id))
    .map((crew) => ({ crew, eta: etaMinutes(crew, job.at), missing: PROBLEMS[job.problem].needs.filter((k) => !crew.kit.includes(k)) }))
    .sort((a, b) => a.missing.length - b.missing.length || a.eta - b.eta);
}

export function reduce(s: State, a: Action): State {
  switch (a.type) {
    case "ask": {
      if (myJob(s) || s.saved) return s;
      const job: Job = { ...a.draft, id: s.nextId, status: "new", crewId: null, askedAt: s.minute, arrivedAt: null, doneAt: null, mine: true };
      const next = { ...s, nextId: s.nextId + 1 };
      return s.signal ? { ...next, jobs: [...s.jobs, job] } : { ...next, saved: job };
    }
    case "signal":
      return a.on && s.saved ? { ...s, signal: true, jobs: [...s.jobs, s.saved], saved: null } : { ...s, signal: a.on };
    case "send": {
      const job = s.jobs.find((j) => j.id === a.jobId);
      if (job?.status !== "new" || !s.crews.some((c) => c.id === a.crewId) || jobOf(s, a.crewId)) return s;
      return { ...s, jobs: s.jobs.map((j) => (j.id === a.jobId ? { ...j, status: "coming", crewId: a.crewId } : j)) };
    }
    case "out":
      return { ...s, jobs: s.jobs.map((j) => (j.id === a.jobId && j.status === "here" ? { ...j, status: "done", doneAt: s.minute } : j)) };
    case "again":
      // Free crews drive back to where they started, so the demo can be repeated.
      return {
        ...s,
        saved: null,
        jobs: s.jobs.filter((j) => !j.mine),
        crews: s.crews.map((c) => (s.jobs.some((j) => !j.mine && j.crewId === c.id) ? c : START.crews.find((x) => x.id === c.id)!)),
      };
    case "tick": {
      const minute = s.minute + a.minutes;
      let jobs = s.jobs;
      const crews = s.crews.map((c) => {
        const job = jobOf(s, c.id);
        if (job?.status !== "coming") return c;
        const left = distanceKm(c.at, job.at);
        const step = KM_PER_MINUTE * a.minutes;
        if (left <= step) {
          jobs = jobs.map((j) => (j.id === job.id ? { ...j, status: "here", arrivedAt: minute } : j));
          return { ...c, at: job.at };
        }
        return { ...c, at: { x: c.at.x + ((job.at.x - c.at.x) / left) * step, y: c.at.y + ((job.at.y - c.at.y) / left) * step } };
      });
      // The sample job closes by itself a while after the crew arrives.
      jobs = jobs.map((j) => (!j.mine && j.status === "here" && minute - j.arrivedAt! > 12 ? { ...j, status: "done", doneAt: minute } : j));
      return { ...s, minute, crews, jobs };
    }
  }
}

export const clock = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(Math.floor(minute % 60)).padStart(2, "0")}`;

export const smsText = (j: Draft) =>
  `Rescue needed: ${PROBLEMS[j.problem].name}. ${j.car}, ${j.people} ${j.people === 1 ? "person" : "people"}. ${formatLatLng(j.position)} https://maps.google.com/?q=${j.position.lat.toFixed(5)},${j.position.lng.toFixed(5)}`;
