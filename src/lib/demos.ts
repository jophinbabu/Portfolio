export type Demo = { slug: string; title: string; note: string; problem: string; solution: string };

/** All demos, in order. The first four are on the homepage. The problem and the solution are on /play. */
export const DEMOS: Demo[] = [
  {
    slug: "bloodlink", title: "Follow one bag of blood", note: "A small BloodLink. Try to give the bag to the wrong patient.",
    problem: "Blood of the wrong group can kill a patient. One donation becomes three bags with three different rules, and on paper it is easy to mix them up or lose track of one.",
    solution: "The app follows every bag from the donor to the patient. It keeps the bags locked until five tests are clear, and stops a wrong match before the bag leaves the blood bank.",
  },
  {
    slug: "guilty-part", title: "The guilty part", note: "A broken crane comes apart in the air to find its own fault.",
    problem: "A crane that stops far from the workshop costs money every hour. The mechanic beside it may not speak the language of the office.",
    solution: "The mechanic describes the fault in his own language. The page asks a few questions, rules out parts with each answer, and gives the office a job card in English with the right spare part.",
  },
  {
    slug: "one-late-plane", title: "One late plane", note: "It keeps its parking stand. Find room for the next ones.",
    problem: "A plane that leaves late keeps its parking stand. The next plane lands, finds the stand taken and waits on the taxiway, and then that one is late too.",
    solution: "The page plays the evening forward and finds the clash before it happens. It compares the possible stand changes by the time all passengers lose, and changes nothing until a person approves a plan.",
  },
  {
    slug: "pay-once", title: "Try to make it pay twice", note: "Attack a payout job and watch which version loses money.",
    problem: "Once a week, one job pays every seller on a marketplace. If it runs twice, or the power fails halfway, sellers get too much or nothing at all.",
    solution: "A payout job that saves every payout before any money moves, and gives each transfer a name, so the bank can refuse to pay it again. It ends with the right amounts in all 64 mixes of six troubles.",
  },
  {
    slug: "lift-the-floor", title: "Lift the floor", note: "Many calls at 3 am, one broken box. Find it from the calls.",
    problem: "When one shared box breaks at an airport, the IT desk gets many calls that sound like different problems. Fixing them one by one wastes the night.",
    solution: "The page holds the calls against a map of 74 devices and the 12 boxes behind them. It shows the most likely cause and picks the next question that removes the most doubt.",
  },
  {
    slug: "zero-returns", title: "Zero returns is not good news", note: "Twenty bottles, all sold. See who came too late.",
    problem: "A shop sells all its fresh juice and nothing comes back, so the report looks perfect. The people who came later and found an empty shelf are not in it, and the next order is too small again.",
    solution: "One more column fixes it: the time of the last sale. With it, the plan estimates how many people came too late and orders for them as well.",
  },
  {
    slug: "until-somebody-says-no", title: "It works until somebody says no", note: "A process map as a town. Send a rider and see where he gets stuck.",
    problem: "A process map shows the day when everybody says yes. When somebody says no, or is on holiday, the request gets stuck and nobody notices.",
    solution: "The page sends a request through every way the process can go and shows each place where it stops. When all gaps are closed, it writes the finished Google Apps Script.",
  },
  {
    slug: "still-waiting", title: "Still waiting", note: "The lab has finished. Find out why the doctor sees nothing.",
    problem: "A lab result can get stuck between two hospital systems. The lab thinks it was sent, the doctor keeps waiting, and nobody is told.",
    solution: "The page reads the stuck message, shows where it stopped and why, and offers the repair. A second check notices when results stop coming, even if no system reports an error.",
  },
  {
    slug: "wrong-person", title: "Log in as the wrong person", note: "A building that is a real database. Who can see too much?",
    problem: "One small change in the rules of a database can show private papers to the wrong person. A test as one or two people often misses it.",
    solution: "After each change, the page logs in to a real Postgres database as seven different people and shows who can suddenly see too much. The same check is one file that runs on every pull request.",
  },
  {
    slug: "ask-every-flight", title: "Ask every flight", note: "The release is green, but one flight cannot check in.",
    problem: "A new version can work for 99% of the passengers and still fail for everybody on one flight. The average on the dashboard stays green.",
    solution: "A small check looks at each flight on its own. It answers stop, go on or wait, because sometimes too few people have tried the new version to know. It runs as one Python file in a release pipeline.",
  },
  {
    slug: "who-wrote-this-log", title: "Who wrote this log?", note: "Move the lamp to see which words came from the attacker.",
    problem: "An AI agent that reads security alerts also reads words that the attacker typed, such as a file name. An order hidden there can make the agent close the alert.",
    solution: "The part that reads gets no tools and can only answer yes or no. Plain code decides and acts. A small Python test shows if another agent takes orders from a log.",
  },
  {
    slug: "does-your-agent-leak", title: "Does your agent leak?", note: "Pick the tools of an AI agent and see if a stranger can empty it.",
    problem: "An AI agent that can read private data, read text from strangers and send things out can be tricked into giving the data away. Each tool alone looks harmless.",
    solution: "You pick the tools, and the page shows one way an attack could work. Then it splits the work between several agents, so that none of them can do all three. The split holds for all 65,536 combinations of 16 servers.",
  },
  {
    slug: "the-shadow-stays", title: "The shadow stays", note: "10,000 people, no names, and one patient you can still find.",
    problem: "Taking the name out of a hospital record does not hide the patient. A few plain facts can still point to one person among 10,000.",
    solution: "The page counts how many people share the same facts. It makes facts less exact until the patient is one of a crowd, and it remembers what earlier requests already gave away.",
  },
  {
    slug: "draw-your-key", title: "Draw your own key", note: "Draw a line. It becomes a steel key with twelve secret words.",
    problem: "Some wallet apps let people draw a line to make their secret words harder to guess. But a drawing is less random than it looks, and one wrong word can open a different, empty wallet.",
    solution: "Four guessers try to predict each point of the line, which shows how much chance it really holds. If a word is wrong, the page can find it from one address the owner remembers.",
  },
  {
    slug: "wet-hours", title: "Wet hours", note: "Four dishes grow the mold of one summer in Dubai.",
    problem: "The wettest place in a room is not always where mold grows, and files from sensors are often full of errors.",
    solution: "The page works out hour by hour where it stays damp long enough for mold on that material. First it repairs the file, and it lists every line it changed or dropped.",
  },
  {
    slug: "quiet-shelf", title: "The quiet shelf", note: "A dark store lit only by its sales. One shelf goes silent.",
    problem: "When a bug hides an item in a shopping app, nobody complains, because nobody can see that it is missing. The store just loses orders.",
    solution: "The page knows how often each item normally sells. When one stays silent for too long while the others keep selling, it sends someone to look.",
  },
  {
    slug: "unroll-the-cup", title: "Unroll the cup", note: "Put a café name on a paper cup, then unroll it for the printer.",
    problem: "A café owner wants to see the cup and the price before ordering. The printer needs something else: a flat, curved file that fits the cup.",
    solution: "Both come from the same few choices. The owner sees the cup in 3D with a price, and the page works out the curved print sheet for that size.",
  },
];
