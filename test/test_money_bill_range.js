/* ==========================================================================
   Money -> bill start / end dates and Completed (money.js), 2026-12-17.
   ==========================================================================
   Manthie: "a box for start date and a seperate box for end date ... a little
   calander rather than typing the dates" and "Once end date is reched the bill
   will automatically remove itself (however it will appear in a seperate
   complete menu until cleared from there". Real app in jsdom, a fake budget.
   ========================================================================== */
"use strict";
const fs = require("fs");
const path = require("path");

const APP = process.argv[2] || path.join(__dirname, "..");
const UI = path.join(APP, "ui");
let pass = 0, fail = 0;
const out = [];
const ok = (name, cond, detail) => {
  if (cond) { pass++; out.push("  ok    " + name); }
  else { fail++; out.push("  FAIL  " + name + (detail ? "\n          " + detail : "")); }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms || 60));
const asyncFailures = [];
process.on("unhandledRejection", (r) => asyncFailures.push(String((r && r.message) || r)));

let money = {
  templates: [{id: "loan", name: "Loan", kind: "Bill", category: "Other", amount: 300, cycle: "Monthly",
               anchor: "5", active: true}],
  oneoffs: [], payments: {}, spendingLog: {periodStart: "", entries: []}, goals: [], calc: {bills: [], income: []},
};
const saves = [], printed = [], fullscreen = [], prefs = {};

async function run() {
  let JSDOM;
  try { ({JSDOM} = require("jsdom")); }
  catch (e) { out.push("  --    (jsdom not installed; nothing here can run without it)"); return; }
  const known = {
    library_info: async () => ({root: "/d", found: true, photoFiles: 0}),
    photo_get_data: async () => ({photos: [], albums: [], folders: [], photoTagList: []}),
    get_prefs: async () => Object.assign({}, prefs),
    set_prefs: async (p) => { Object.assign(prefs, p); return {ok: true}; },
    music_read_json: async () => ({tracks: {}, playlists: [], albums: []}),
    chords_list: async () => [],
    kc_available: async () => true,
    kc_get_data: async () => ({photos: [], albums: [], photoTagList: [], folders: [], events: [], contacts: [],
      recipes: [], menus: [], shoppingLists: [], books: [], tagList: []}),
    kc_get_money: async () => JSON.parse(JSON.stringify(money)),
    kc_save_money: async (d) => { money = JSON.parse(JSON.stringify(d)); saves.push(money); return {ok: true}; },
    cranium_get_data: async () => ({stats: {}, saved: {}, wordLists: [], wordGuessList: [], slideImages: [], books: []}),
    print_header: async (t, o) => `<div class="LH">NeuroNet | ${t} | ${o.subtitle} | ${o.logo}</div>`,
    open_print_document: async (html, kind) => { printed.push([html, kind]); return {ok: true}; },
    reader_fullscreen: async (on) => { fullscreen.push(on); return {ok: true}; },
    stuff_load: async () => ({inventories: []}),
  };
  const api = new Proxy({}, {get: (t, n) => (typeof n === "string"
    ? async (...a) => (known[n] ? known[n](...a) : {}) : undefined)});
  const html = fs.readFileSync(path.join(UI, "index.html"), "utf8");
  const dom = new JSDOM(html, {runScripts: "outside-only", url: "file://" + UI + "/index.html"});
  const w = dom.window;
  w.pywebview = {api};
  w.matchMedia = () => ({matches: false, addListener() {}, removeListener() {}});
  w.scrollTo = () => {};
  w.requestAnimationFrame = (fn) => setTimeout(fn, 0);
  w.cancelAnimationFrame = (id) => clearTimeout(id);
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
  w.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  w.HTMLMediaElement.prototype.pause = function () {};
  w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {get: (t, n) =>
    n === "getImageData" ? () => ({data: [0, 0, 0, 255]}) : n === "measureText" ? () => ({width: 5})
      : () => ({addColorStop() {}})});
  for (const src of [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1])) {
    try { w.eval(fs.readFileSync(path.join(UI, src), "utf8")); } catch (e) { /* ignore */ }
  }
  await wait(900);
  const thrown = [];
  w.addEventListener("error", (e) => thrown.push(String(e.message || e)));
  const doc = w.document, $ = (s) => doc.querySelector(s), $$ = (s) => [...doc.querySelectorAll(s)];
  const button = (label) => $$("button").find((b) => b.textContent.trim() === label);

  const T = w.CP.Money._test;
  const today = T.todayD(), iso = T.iso, fmt = T.fmtDDMMYY;
  // pick a date from the calendar the way a person does: open it, step months, click the day
  const pick = async (id, dt) => {
    $("#" + id).click(); await wait(50);
    const pop = $(".mdp-pop");
    if (!pop) return false;
    let guard = 0;
    while (guard++ < 60) {
      const head = pop.querySelector(".mdp-head span").textContent;
      const want = T.money ? "" : "";
      const [mName, y] = head.split(" ");
      const m = ["January","February","March","April","May","June","July","August","September","October","November","December"].indexOf(mName) + 1;
      const diff = (dt.y - +y) * 12 + (dt.m - m);
      if (!diff) break;
      pop.querySelector(`[data-step="${diff > 0 ? 1 : -1}"]`).click(); await wait(5);
    }
    pop.querySelector(`[data-d="${dt.d}"]`).click(); await wait(30);
    return !$(".mdp-pop");
  };

  /* --- a new fortnightly bill from a start date to an end date */
  w.SS.go("money:templates"); await wait(500);
  $("#tp-add").click(); await wait(200);
  ok("the editor has a Start box and a separate End box, no typing", $("#tp-since").tagName === "BUTTON"
     && $("#tp-until").tagName === "BUTTON" && !$("#tp-a"));
  $("#tp-name").value = "Phone plan"; $("#tp-amount").value = "40";
  $("#tp-cycle").value = "Fortnightly"; $("#tp-cycle").dispatchEvent(new w.Event("change"));
  const start = T.addDays(today, 3), end = T.addDays(start, 14 * 4);
  ok("the calendar opens, themed, and picks the start", await pick("tp-since", start) && $("#tp-since").dataset.iso === iso(start)
     && $("#tp-since").textContent.trim() === fmt(start));
  ok("  and the end", await pick("tp-until", end) && $("#tp-until").dataset.iso === iso(end));
  ok("a one-line summary instead of instructions", /Every fortnight on \w+day, from .+, last one/.test($("#tp-sum").textContent), $("#tp-sum").textContent);
  button("Save").click(); await wait(400);
  const ph = money.templates.find((t) => t.name === "Phone plan");
  ok("it saves with its range, falling on the start date's weekday", ph && ph.since === iso(start) && ph.until === iso(end)
     && ph.seed === iso(start), JSON.stringify(ph));
  const due = T.dueDates(ph, T.addDays(today, -60), T.addDays(today, 400)).map(iso);
  ok("  every fortnight from the start to the end, five payments", due.length === 5 && due[0] === iso(start) && due[4] === iso(end), JSON.stringify(due));

  /* --- editing a bill already on the sheet */
  T._setViewDate(T.monthStart(T.addMonths(today, 1))); w.SS.go("money:period"); await wait(400);
  const rowFor = (name) => $$(".count-row").findIndex((tr) => tr.textContent.includes(name));
  T._setRowSel(rowFor("Loan")); button("Edit or delete").click(); await wait(200);
  ok("a bill on the sheet opens with its own Start and End boxes", !!$("#oc-since") && !!$("#oc-until") && !!button("Edit whole bill"));
  const loanEnd = T.D(today.y, today.m, 5 > today.d ? 5 : 5);   // the 5th of this month
  await pick("oc-until", T.addMonths(loanEnd, 2));
  button("Save").click(); await wait(400);
  ok("  its end date saves onto the bill", money.templates.find((t) => t.id === "loan").until === iso(T.addMonths(loanEnd, 2)));
  T._setRowSel(rowFor("Loan")); button("Edit or delete").click(); await wait(200);
  button("Edit whole bill").click(); await wait(200);
  ok("Edit whole bill opens the full editor with its dates", $("#tp-name").value === "Loan" && $("#tp-until").dataset.iso === iso(T.addMonths(loanEnd, 2)));
  // clear the end from the calendar
  $("#tp-until").click(); await wait(50);
  $(".mdp-pop [data-act=clear]").click(); await wait(30);
  ok("  the end can be cleared from the calendar", $("#tp-until").dataset.iso === "" && /No end/.test($("#tp-until").textContent));
  await pick("tp-since", T.addMonths(loanEnd, 1)); await pick("tp-until", T.addMonths(loanEnd, -1));
  button("Save").click(); await wait(300);
  ok("  an end before the start is refused", !!$("#tp-name") && money.templates.find((t) => t.id === "loan").since === undefined);
  button("Cancel").click(); await wait(100);

  /* --- once the end date has passed: Completed */
  const loan = money.templates.find((t) => t.id === "loan");
  T.data.templates.find((t) => t.id === "loan").since = iso(T.addMonths(loanEnd, -6));
  T.data.templates.find((t) => t.id === "loan").until = iso(T.addMonths(loanEnd, -1));
  T.data.payments["loan|" + iso(T.addMonths(loanEnd, -2))] = {paid: true, amount: 300};
  await T.save();
  w.SS.go("money:templates"); await wait(300);
  ok("a finished bill leaves Recurring by itself", rowFor("Loan") < 0 && /1 finished, in Completed/.test($("#cb-content").textContent));
  ok("Completed is in Money's menu", $$("#ss-subnav-body [data-view]").some((b) => b.dataset.view === "money:completed"));
  w.SS.go("money:completed"); await wait(300);
  const pageTxt = $("#cb-content").textContent;
  ok("  and shows there: when it ran, how many payments, the total", pageTxt.includes("Loan") && pageTxt.includes(fmt(T.addMonths(loanEnd, -1)))
     && /6 \(1 ticked\)/.test(pageTxt) && pageTxt.includes("1,800.00"), pageTxt.replace(/\s+/g, " ").slice(0, 400));
  ok("  the phone plan (not finished) is not there", !pageTxt.includes("Phone plan"));
  $("[data-clear=loan]").click(); await wait(200);
  { const y = $$("button").find((b) => b.textContent.trim() === "Clear" && b.closest("#confirm-veil, .open")); if (y) y.click(); await wait(400); }
  ok("Clear removes it and its payments", !money.templates.some((t) => t.id === "loan") && !Object.keys(money.payments).some((k) => k.startsWith("loan|")),
     JSON.stringify(money.templates.map((t) => t.id)));
  if (process.env.NN_SHOT) { w.SS.go("money:templates"); await wait(300); $("#tp-add").click(); await wait(200); $("#tp-until").click(); await wait(50);
    [...doc.querySelectorAll("script")].forEach((x) => x.remove());
    const base = doc.createElement("base"); base.href = "file://" + UI + "/"; doc.head.prepend(base);
    fs.writeFileSync(process.env.NN_SHOT, "<!doctype html>" + doc.documentElement.outerHTML); }
  ok("no errors", !thrown.length && !asyncFailures.length, JSON.stringify(thrown.concat(asyncFailures)));
}
run().then(() => { console.log(out.join("\n")); console.log(`\n  ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })
  .catch((e) => { console.log(out.join("\n")); console.log("  FAIL  " + e.stack); process.exit(1); });
