import { test, type Process } from "./process.ts";

/** Safe inside a script file and inside a comment. */
const text = (s: string) => JSON.stringify(s).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const comment = (s: string) => s.replace(/\*\//g, "* /").replace(/[\r\n]+/g, " ");

export const MANIFEST = `{
  "timeZone": "Asia/Qatar",
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "webapp": { "executeAs": "USER_DEPLOYING", "access": "DOMAIN" }
}
`;

/** The Apps Script for one process. Only for a process where nothing gets stuck. */
export function script(p: Process, from = "/demos/until-somebody-says-no"): string {
  if (!p.steps.length || test(p).stuck) throw new Error("This process still has gaps.");
  const steps = p.steps.map((s, i) => `  { who: ${text(s.who.trim())}, email: "step${i + 1}@example.com", task: ${text(s.what.trim())}, check: ${s.check},
    days: ${s.days}, backup: ${text(s.backup.trim())}, backupEmail: "backup${i + 1}@example.com", no: ${text(s.no)}, rounds: ${s.rounds} },`).join("\n");
  return HEAD.replace("%FROM%", () => from).replace("%TITLE%", () => comment(p.name || "Request")).replace("%NAME%", () => text(p.name || "Request")).replace("%ASKS%", () => text(p.start.trim() || "The person who asks")).replace("%STEPS%", () => steps) + BODY;
}

const HEAD = `/**
 * %TITLE%
 * Made at jophinbabu.in%FROM% by Jophin Babu. Try it with a copy first.
 *
 * How to start
 * 1. Open a new Google Sheet, then Extensions, Apps Script. Paste this file into Code.gs.
 * 2. In the project settings, show appsscript.json and paste the second file there.
 * 3. Deploy as a web app. Copy its link into PAGE below, put in the real email addresses, and deploy again.
 * 4. Run setup() once and allow the access.
 *
 * Use a shared account. The script always runs as the person who set it up, and it can stop when that account is closed.
 */
const PAGE = "PASTE THE WEB APP LINK HERE";
const NAME = %NAME%;
const ASKS = %ASKS%;
const STEPS = [
%STEPS%
];
const WEEKEND = [5, 6]; // Friday and Saturday
const CORRECT_DAYS = 3; // how long the person who asked has to correct a request, before each reminder
`;

const BODY = `const COLUMNS = ["id", "created", "from", "text", "status", "step", "key", "since", "with", "rounds", "reason", "mail"];

function setup() {
  if (!/^https:/.test(PAGE)) throw new Error("Paste the web app link into PAGE first.");
  STEPS.forEach((s) => {
    if (/@example\\.com$/.test(s.email) || (s.backup && /@example\\.com$/.test(s.backupEmail))) throw new Error("Put in the real email addresses first: " + s.who);
  });
  const book = SpreadsheetApp.getActiveSpreadsheet();
  book.setSpreadsheetTimeZone(Session.getScriptTimeZone());
  [["Requests", COLUMNS], ["Log", ["time", "id", "who", "what", "note"]]].forEach(([name, head]) => {
    if (!book.getSheetByName(name)) book.insertSheet(name).appendRow(head);
  });
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === "everyMorning") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("everyMorning").timeBased().everyDays(1).atHour(8).create();
}

/** Opening a link only shows a page. It never decides, because mail scanners open links too. */
function doGet(e) {
  const id = (e && e.parameter && e.parameter.id) || "", key = (e && e.parameter && e.parameter.key) || "";
  return HtmlService.createHtmlOutput(id ? answerPage_(id, key) : requestPage_()).setTitle(NAME).addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/** Called by the button on the request page. */
function newRequest(from, text) {
  from = String(from || "").trim(); text = String(text || "").trim();
  if (!/^[^@\\s,;<>]+@[^@\\s,;<>]+\\.[^@\\s,;<>]+$/.test(from)) return "Please write a correct email address.";
  if (!text) return "Please write what you need.";
  return locked_(() => {
    const row = { id: Utilities.getUuid().slice(0, 8), created: new Date(), from: from, text: text.slice(0, 2000), status: "open", rounds: {} };
    enter_(row, 0);
    log_(row, ASKS, "sent the request");
    save_(row);
    mail_(row);
    return "Thank you. Your request has the number " + row.id + ".";
  });
}

/** Called by a button on the answer page. choice is "yes", "no" or "again". */
function answer(id, key, choice, note) {
  return locked_(() => {
    const row = find_(id); // read again inside the lock, so two clicks cannot count twice
    if (!row || row.status !== "open" || !key || row.key !== key) return "This request was already answered, or the link is old.";
    note = String(note || "").trim().slice(0, 1000);
    const step = STEPS[row.step], correcting = row.step === -1;
    if (correcting !== (choice === "again") || ["yes", "no", "again"].indexOf(choice) < 0) return "This answer does not fit here.";
    if (correcting) {
      if (note) row.text = note;
      log_(row, ASKS, "corrected the request");
      enter_(row, 0);
    } else if (choice === "yes") {
      log_(row, name_(row, step), step.check ? "said yes" : "is done", note);
      row.reason = "";
      if (row.step + 1 < STEPS.length) enter_(row, row.step + 1); else finish_(row, "done");
    } else {
      if (!note) return "Please write the reason. " + ASKS + " will read it.";
      row.reason = note;
      log_(row, name_(row, step), step.check ? "said no" : "could not do it", note);
      const used = row.rounds[row.step] || 0;
      if ((step.no === "start" || step.no === "prev") && used < step.rounds) {
        row.rounds[row.step] = used + 1;
        enter_(row, step.no === "start" || row.step === 0 ? -1 : row.step - 1);
      } else finish_(row, "stopped");
    }
    save_(row);
    mail_(row);
    return "Thank you. Your answer is saved.";
  });
}

/** Runs once a day: sends what could not be sent, passes late requests on and reminds. */
function everyMorning() {
  rows_().filter((r) => r.status === "open" || r.mail === "waiting").forEach((r) => locked_(() => {
    const row = find_(r.id); // somebody may have answered in the meantime
    if (row.mail === "waiting") { mail_(row); return; }
    if (row.status !== "open") return;
    const step = STEPS[row.step], late = workdays_(row.since, new Date());
    if (step ? !step.days || late < step.days : late < CORRECT_DAYS) return;
    if (!step && row.with === "reminded") { row.reason = "No answer from the person who asked."; log_(row, "Script", "stopped the request", row.reason); finish_(row, "stopped"); }
    else if (step && step.backup && row.with === "main") { row.with = "backup"; log_(row, "Script", "passed it to " + step.backup); }
    else { if (!step) row.with = "reminded"; log_(row, "Script", "sent a reminder"); }
    row.since = new Date();
    save_(row);
    mail_(row);
  }));
}

// The names below end with _ on purpose. Without it, everybody who can open the web app could call them from the browser.
/** After the deputy is asked, both people have the same link. The script cannot know who used it, so it names both. */
function name_(row, step) { return row.with === "backup" ? step.who + " or " + step.backup : step.who; }
function enter_(row, step) { row.step = step; row.key = Utilities.getUuid(); row.since = new Date(); row.with = "main"; }
function finish_(row, status) { row.status = status; row.key = ""; }

/** One at a time. Everything is written before the next one may start. */
function locked_(work) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return work(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

function workdays_(from, to) {
  const day = new Date(from), end = new Date(to);
  day.setHours(12, 0, 0, 0); end.setHours(12, 0, 0, 0);
  let n = 0;
  for (let i = 0; day < end && i < 1000; i++) { day.setDate(day.getDate() + 1); if (WEEKEND.indexOf(day.getDay()) < 0) n++; }
  return n;
}

function sheet_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function rows_() {
  return sheet_("Requests").getDataRange().getValues().slice(1).map((values, i) => {
    const row = { line: i + 2 };
    COLUMNS.forEach((c, n) => { row[c] = values[n]; });
    row.id = String(row.id); row.step = Number(row.step); row.rounds = JSON.parse(row.rounds || "{}");
    return row;
  });
}
function find_(id) { return rows_().filter((r) => r.id === String(id))[0]; }

/** A text that starts with = would run as a formula in the sheet. */
function plain_(v) { return typeof v === "string" && /^[=+\\-@\\t]/.test(v) ? "'" + v : v; }
function save_(row) {
  const s = sheet_("Requests"), values = COLUMNS.map((c) => (c === "rounds" ? JSON.stringify(row.rounds) : c === "id" ? "'" + row.id : plain_(row[c] === undefined ? "" : row[c])));
  if (!row.line) row.line = s.getLastRow() + 1;
  s.getRange(row.line, 1, 1, values.length).setValues([values]);
}
function log_(row, who, what, note) { sheet_("Log").appendRow([new Date(), "'" + row.id, plain_(who), plain_(what), plain_(note || "")]); }

function mail_(row) {
  const step = STEPS[row.step], link = PAGE + "?id=" + encodeURIComponent(row.id) + "&key=" + encodeURIComponent(row.key);
  let to = row.from, subject = NAME + " " + row.id, body;
  if (row.status === "done") body = "Your request is finished.";
  else if (row.status === "stopped") body = "Your request was stopped.\\nReason: " + (row.reason || "see the log");
  else if (row.step === -1) body = "Please correct your request and send it again.\\nReason: " + (row.reason || "see the log") + "\\n\\n" + link;
  else {
    to = row.with === "backup" ? step.email + "," + step.backupEmail : step.email;
    body = (row.with === "backup" ? step.backup + ", please step in for " + step.who : step.who) + ". Your task: " + step.task + ".\\n" + (row.reason ? "It came back. Reason: " + row.reason + "\\n" : "") + "\\n" + link + "\\n\\nOnly the person who should answer may use this link. Please do not forward it.";
  }
  body += "\\n\\nThe request:\\n" + row.text;
  row.mail = "waiting";
  try {
    if (MailApp.getRemainingDailyQuota() < to.split(",").length) throw new Error("The daily email limit is reached");
    MailApp.sendEmail(to, subject, body);
    row.mail = "sent";
  } catch (error) {
    log_(row, "Script", "could not send the email, tries again tomorrow", String(error));
  }
  save_(row);
}

function safe_(s) { return String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"); }
function inside_(v) { return JSON.stringify(String(v)).replace(/</g, "\\\\u003c"); }
function page_(body, code) {
  return "<!DOCTYPE html><html><head><base target='_top'><style>body{font:17px/1.5 sans-serif;max-width:34em;margin:2em auto;padding:0 1em}textarea,input{font:inherit;width:100%;box-sizing:border-box;padding:.5em}button{font:inherit;padding:.6em 1.2em;margin:.8em .6em 0 0}pre{white-space:pre-wrap;font:inherit;background:#eee;padding:.8em}</style></head><body><h1>"
    + safe_(NAME) + "</h1><div id='box'>" + body + "</div><p id='say' role='status'></p><script>"
    + "function send(name,args){document.querySelectorAll('button').forEach(function(b){b.disabled=true});google.script.run.withSuccessHandler(function(t){document.getElementById('say').textContent=t;if(/^Thank/.test(t))document.getElementById('box').remove();else document.querySelectorAll('button').forEach(function(b){b.disabled=false})}).withFailureHandler(function(e){document.getElementById('say').textContent='That did not work. Please try again. '+e.message;document.querySelectorAll('button').forEach(function(b){b.disabled=false})})[name].apply(null,args)}"
    + code + "</" + "script></body></html>";
}
function requestPage_() {
  return page_("<p><label>Your email<input id='from' type='email'></label></p><p><label>What do you need?<textarea id='text' rows='6'></textarea></label></p><button onclick='go()'>Send the request</button>",
    "function go(){send('newRequest',[document.getElementById('from').value,document.getElementById('text').value])}");
}
function answerPage_(id, key) {
  const row = find_(id);
  if (!row || row.status !== "open" || !key || row.key !== key) return page_("<p>This request was already answered, or the link is old.</p>", "");
  const step = STEPS[row.step], why = row.reason ? "<p>It came back. Reason: " + safe_(row.reason) + "</p>" : "", button = (choice, label) => "<button onclick='go(\\"" + choice + "\\")'>" + label + "</button>";
  const code = "function go(c){send('answer',[" + inside_(id) + "," + inside_(key) + ",c,document.getElementById('note').value])}";
  if (!step) return page_("<p>Please correct your request.</p>" + why + "<textarea id='note' rows='8'>" + safe_(row.text) + "</textarea>" + button("again", "Send it again"), code);
  return page_("<p><b>" + safe_(name_(row, step)) + "</b>, your task: " + safe_(step.task) + ".</p>" + why + "<pre>" + safe_(row.text) + "</pre><p><label>Note, or the reason for a no<textarea id='note' rows='3'></textarea></label></p>"
    + button("yes", step.check ? "Yes" : "Done") + button("no", step.check ? "No" : "Not possible"), code);
}
`;
