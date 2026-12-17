/* ==========================================================================
   Money is Cashbox (17 Dec 2026): gone from NeuroNet where Cashbox is installed
   ==========================================================================
   Manthie: "the cashbox application within the suite needs to be decommisioned
   ... i am slowly replacing all apps in the neuronet main suite with standalone
   apps". Where ~/Work/Cashbox is (cashbox_installed), Money leaves the sidebar
   and Settings, and every way in opens Cashbox. Where it isn't, nothing changes.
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
const {JSDOM} = require("jsdom");

async function boot(installed) {
  const calls = [], prefs = {};
  const known = {
    get_prefs: async () => Object.assign({}, prefs),
    set_prefs: async (p) => { Object.assign(prefs, p); return {ok: true}; },
    cashbox_installed: async () => ({installed}),
    open_cashbox: async () => { calls.push("open_cashbox"); return {ok: true}; },
    neuroscribe_installed: async () => ({installed: false}),
    kc_get_money: async () => ({templates: [], oneoffs: [], payments: {}, goals: [], calc: {bills: [], income: []},
                                spendingLog: {periodStart: "", entries: []}}),
    library_info: async () => ({root: "/d", found: true, photoFiles: 0}),
    photo_get_data: async () => ({photos: [], albums: [], folders: [], photoTagList: []}),
    kc_get_data: async () => ({photos: [], albums: [], photoTagList: [], folders: [], events: [], contacts: [],
      recipes: [], menus: [], shoppingLists: [], books: [], tagList: []}),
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
  return {w, calls, doc: w.document};
}

async function run() {
  {
    const {w, calls, doc} = await boot(true);
    ok("with Cashbox here, Money isn't in the sidebar", ![...doc.querySelectorAll("[data-view], [data-key], .ss-nav-btn")]
       .some((b) => /^money/.test(b.dataset.view || b.dataset.key || "") || b.textContent.trim() === "Money"));
    w.SS.go("money:period"); await wait(200);
    ok("  asking for a Money page opens Cashbox instead", calls.includes("open_cashbox") && !/^money/.test(String(w.SS.view || "")));
    w.SS.go("settings:sidebar"); await wait(300);
    ok("  and Settings > Sections shown doesn't offer Money", !!doc.querySelector("[data-sec]") && !doc.querySelector('[data-sec="money"]'));
  }
  {
    const {w, calls, doc} = await boot(false);
    ok("without Cashbox, Money is in the sidebar (so the check above means something)", [...doc.querySelectorAll("[data-view], [data-key], .ss-nav-btn")]
       .some((b) => /^money/.test(b.dataset.view || b.dataset.key || "") || b.textContent.trim() === "Money"));
    w.SS.go("settings:sidebar"); await wait(300);
    ok("without Cashbox, Money stays as it was", !!doc.querySelector('[data-sec="money"]'));
    w.SS.go("money:period"); await wait(300);
    ok("  and its pages open in NeuroNet", !calls.length && !!doc.querySelector("#cb-content"));
  }
  ok("no errors", !asyncFailures.length, JSON.stringify(asyncFailures));
}
run().then(() => { console.log(out.join("\n")); console.log(`\n  ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })
  .catch((e) => { console.log(out.join("\n")); console.log("  FAIL  " + e.stack); process.exit(1); });
