// End-to-end tests for the PINGLU Kasse.
// Run:  npm install  &&  npx playwright install chromium  &&  npm test
"use strict";
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");
const acorn = require("acorn");
const startServer = require("./server");

const APP = path.join(__dirname, "..");
const PORT = 8790 + Math.floor(Math.random() * 100);
const URL = "http://localhost:" + PORT + "/index.html";

let passed = 0, failed = 0, promptAnswer = "";
function ok(cond, msg) { if (cond) { passed++; console.log("  ✓ " + msg); } else { failed++; console.log("  ✗ " + msg); } }
function eq(a, b, msg) { ok(a === b, msg + (a === b ? "" : "  (got " + JSON.stringify(a) + ", expected " + JSON.stringify(b) + ")")); }
const num = (s) => parseFloat(String(s).replace("−", "-").replace(/[^0-9.\-]/g, ""));

async function setup(page, name, twint, cups, float, person) {
  await page.fill("#inKasse", name);
  await page.fill("#inPerson", person || "Anna");
  await page.fill("#inTwint", twint || "079 000 00 00");
  if (cups) await page.fill("#inCups", String(cups));
  if (float) await page.fill("#inFloat", String(float));
  await page.click("#setupOk");
}
const drink = (page, name) => page.click('.drink:has-text("' + name + '")');
const total = async (page) => num(await page.textContent("#totalAmt"));

(async () => {
  // ---------- static checks ----------
  console.log("Static checks");
  const html = fs.readFileSync(path.join(APP, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  let es5 = true; try { acorn.parse(scripts, { ecmaVersion: 5 }); } catch (e) { es5 = false; console.log("    " + e.message); }
  ok(es5, "app JavaScript is plain ES5 (runs on old iPads, iOS 9)");
  const sw = fs.readFileSync(path.join(APP, "sw.js"), "utf8");
  const ac = fs.readFileSync(path.join(APP, "app.appcache"), "utf8");
  const v1 = (sw.match(/pinglu-v[\d.]+/) || [])[0], v2 = (ac.match(/pinglu-v[\d.]+/) || [])[0];
  eq(v1, v2, "sw.js and app.appcache have the same version");
  ["index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"].forEach((f) =>
    ok(fs.existsSync(path.join(APP, f)) && sw.indexOf(f) >= 0, f + " exists and is cached for offline use"));

  const server = await startServer(APP, PORT);
  const browser = await chromium.launch();
  const errors = [];

  try {
    // ---------- first start ----------
    console.log("First start / setup");
    let ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    let page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept(d.type() === "prompt" ? promptAnswer : undefined));
    await page.goto(URL);
    ok(await page.isVisible("#mSetup"), "setup screen appears on first start");
    await page.fill("#inKasse", "Kasse 1"); await page.click("#setupOk");
    ok(await page.isVisible("#mSetup"), "setup refuses to save without a name");
    await setup(page, "Kasse 1", "079 111 22 33", 100, 200);
    eq(await page.textContent("#drawerAmt"), "200.00", "drawer starts with the float 200.00");
    eq(await page.textContent("#kname"), "Kasse 1 · Anna", "Kasse name and person are shown in the header");

    ok(await page.isVisible("#installBar"), "browser tab shows the 'add to home screen' hint");
    await page.evaluate(() => { const e = new Event("beforeinstallprompt"); e.prompt = function () { window.__prompted = 1; }; window.dispatchEvent(e); });
    ok(await page.isVisible("#btnInstall"), "install button appears when the browser offers installing");
    await page.click("#btnInstall");
    eq(await page.evaluate(() => window.__prompted), 1, "install button opens the browser's install dialog");
    await page.evaluate(() => { try { localStorage.removeItem("pinglu_hide_install"); } catch (e) {} });
    await page.evaluate(() => { document.getElementById("installBar").style.display = "block"; });
    await page.click("#btnInstallX");
    ok(!(await page.isVisible("#installBar")), "hint can be closed");
    // ---------- layout ----------
    console.log("Layout");
    const drinkCount = await page.locator(".drink").count();
    ok(drinkCount >= 20, "all drinks are shown (" + drinkCount + ")");
    const fits = await page.evaluate(() => { const d = document.getElementById("drinks"); return d.scrollHeight <= d.clientHeight + 2; });
    ok(fits, "all drinks fit on one screen (landscape, no scrolling)");

    // ---------- order + depot ----------
    console.log("Order and depot");
    await drink(page, "Bier"); await drink(page, "Bier");           // 2 x 5
    await drink(page, "Gin Tonic");                                   // 10
    eq(await total(page), 2 * 5 + 10 + 3 * 2, "2 Bier + Gin Tonic + 3 depot = 26");
    ok((await page.textContent("#lines")).indexOf("Depot") >= 0, "depot line shown in the order list");
    await page.click('#lines button[data-inc]'); // + on first line (Bier)
    eq(await total(page), 3 * 5 + 10 + 4 * 2, "+ on the Bier line adds one Bier with depot");
    await page.click('#lines button[data-dec]'); // − on first line
    eq(await total(page), 26, "− on the Bier line removes it again");
    await page.click("#depMinus");
    eq(await total(page), 24, "− Depot subtracts 2.00");
    ok(/1\s*×\s*♻️ Depot zurück/.test(await page.textContent("#lines")), "Depot zurück line shows number of returned cups");
    await page.click("#depPlus");
    eq(await total(page), 26, "+ Depot undoes the return");
    await page.click("#depPlus");
    eq(await total(page), 28, "+ Depot adds an extra cup");
    await page.click("#depMinus");

    // wine bottle has no depot
    await page.click("#btnClear");
    await drink(page, "Fläsche Wii");
    eq(await total(page), 40, "wine bottle costs 40.00 without depot");
    await page.click("#btnClear");
    await drink(page, "Fröschli");
    eq(await total(page), 7, "Fröschli 5.00 + depot");
    await page.click("#btnClear");
    eq(await total(page), 0, "✕ clears the order");

    // ---------- cash payment ----------
    console.log("Cash payment");
    await drink(page, "Bier"); await drink(page, "Gin Tonic");      // 15 + 4 = 19
    await page.click("#btnCash");
    ok((await page.textContent("#cashOvw")).indexOf("Bier") >= 0, "cash screen shows the order");
    await page.click('#cashNotes button[data-v="20"]');
    ok(/Rückgeld\s*1\.00/.test(await page.textContent("#cashChange")), "20 received on 19.00 gives 1.00 change");
    await page.click('#cashNotes button[data-v="0"]');
    await page.click('#cashNotes button[data-v="10"]');
    ok(/fehlen\s*9\.00/.test(await page.textContent("#cashChange")), "10 received shows 9.00 missing");
    await page.click('#cashNotes button[data-v="0"]');
    await page.click('#cashNotes button[data-v="20"]');
    await page.click('#cashTip button[data-t="rest"]');
    ok(/Rückgeld\s*0\.00/.test(await page.textContent("#cashChange")), "'Rest = Trinkgeld' books the 1.00 change as tip");
    await page.click("#cashOk");
    eq(await total(page), 0, "order is cleared after payment");

    // ---------- twint ----------
    console.log("TWINT payment");
    await drink(page, "Prosecco");                                    // 5 + 2
    await page.click("#btnTwint");
    eq(await page.textContent("#twNumber"), "079 111 22 33", "TWINT number is shown as 079 xxx xx xx");
    eq(await page.textContent("#twMsg"), "PINGLU", "TWINT message PINGLU is shown");
    await page.click('#twTip button[data-t="2"]');
    ok(/9\.00/.test(await page.textContent("#twTotal")), "TWINT with +2 tip asks for 9.00");
    await page.click("#twOk");
    await page.click("#twOk", { timeout: 500 }).catch(() => {});      // double tap must not double-book

    // ---------- depot only return ----------
    console.log("Depot return without order");
    await page.click("#depMinus"); await page.click("#depMinus");
    eq(await total(page), -4, "returning 2 cups gives −4.00");
    eq(await page.textContent("#btnCash"), "Auszahlen", "button says Auszahlen");
    ok(await page.isDisabled("#btnTwint"), "TWINT disabled for payouts");
    await page.click("#btnCash"); await page.click("#cashOk");

    // ---------- report ----------
    console.log("Abrechnung");
    await page.click("#btnReport");
    const rep = await page.innerText("#repBody");
    ok(/Anzahl Verkäufe\s+3/.test(rep), "3 sales recorded (double tap ignored)");
    ok(/Bar\s+15\.00/.test(rep), "cash total 15.00 (19 − 4)");
    ok(/TWINT\s+7\.00/.test(rep), "TWINT total 7.00");
    ok(/Total Einnahmen \(ohne Trinkgeld\)\s+22\.00/.test(rep), "total 22.00 without tips");
    ok(/Trinkgeld Bar\s+1\.00/.test(rep), "cash tip 1.00");
    ok(/Trinkgeld TWINT\s+2\.00/.test(rep), "TWINT tip 2.00");
    ok(/Bar in der Kasse[^\n]*\s+16\.00/.test(rep), "cash in till 16.00 (15 + 1 tip)");
    // cups: out = 2 (Bier, GT) + 1 (Prosecco) = 3, back = 2
    ok(/Becher erhalten[^\n]*\s+100/.test(rep), "cups received at start: 100");
    ok(/Becher ausgegeben[^\n]*\s+3/.test(rep), "cups handed out: 3");
    ok(/Becher zurückgenommen[^\n]*\s+2/.test(rep), "cups taken back: 2");
    ok(/Sollten an Lager sein[^\n]*\s+99/.test(rep), "cups that should be in stock: 99");
    promptAnswer = "50";
    await page.click("#btnCupsAdd");
    ok(/Becher erhalten[^\n]*\s+150/.test(await page.innerText("#repBody")), "cup delivery +50 is added");

    // cash drawer: 200 float + 15 cash sales + 1 tip = 216
    eq(await page.textContent("#drawerAmt"), "216.00", "drawer = float 200 + cash 15 + tip 1");
    await page.click('[data-close="mReport"]');
    promptAnswer = "300";
    await page.click("#btnDrawer"); await page.click("#btnCashIn");
    eq(await page.textContent("#drawerAmt"), "516.00", "adding 300 change money");
    promptAnswer = "1400";
    await page.click("#btnCashOut");
    eq(await page.textContent("#drawerAmt"), "-884.00", "taking out more than there is shows negative");
    promptAnswer = "-1";
    promptAnswer = "1400";
    await page.click("#btnCashIn");            // undo by adding back
    eq(await page.textContent("#drawerAmt"), "516.00", "adding back 1400");
    ok((await page.getAttribute("#btnDrawer", "class")) === "", "no warning between low and high");
    promptAnswer = "1000";
    await page.click("#btnCashIn");
    ok((await page.getAttribute("#btnDrawer", "class")) === "warnHigh", "warning when cash is 1500 or more");
    ok((await page.textContent("#drWarn")).indexOf("Bank") >= 0, "warning text says to take money to the bank");
    promptAnswer = "1450";
    await page.click("#btnCashOut");
    ok((await page.getAttribute("#btnDrawer", "class")) === "warnLow", "warning when cash is below 100");
    promptAnswer = "";
    await page.click('[data-close="mDrawer"]');
    await page.click("#btnReport");

    // storno
    await page.click("#btnShowSales");
    ok(await page.isVisible("#mSales"), "sales list opens from the Abrechnung");
    await page.click('#salesList button:has-text("Storno")'); // newest first = depot return
    ok((await page.textContent("#salesList")).indexOf("STORNIERT") >= 0, "storno'd sale is marked STORNIERT");
    await page.click('[data-close="mSales"]');
    await page.click("#btnReport");
    const rep2 = await page.innerText("#repBody");
    ok(/Bar\s+19\.00/.test(rep2), "storno of the payout brings cash back to 19.00");

    // ---------- export ----------
    console.log("Export");
    const csv = await page.evaluate(() => { document.getElementById("btnExport").click(); return document.getElementById("exportText").value; });
    ok(csv.split("\n")[0].indexOf("Kasse;Name;Bon;Datum") === 0, "CSV has a header row with Kasse and Name");
    ok(csv.indexOf("Kasse 1;Anna;1;") >= 0 && csv.indexOf("Depot Becher") >= 0, "CSV contains sales and depot rows");
    ok(csv.indexOf(";ja") >= 0, "CSV marks storno rows");
    ok(csv.split("\n").slice(1).every((l) => /^[^;]+;Anna;/.test(l)), "every CSV row has Kasse and Name");
    ok((await page.getAttribute("#mailLink", "href")).indexOf("PINGLU_Kasse1_Anna_") >= 0, "export file name contains Kasse and Name");
    ok(csv.indexOf("Trinkgeld") >= 0, "CSV contains tip rows");
    ok(csv.indexOf("Startgeld") >= 0 && csv.indexOf("Geld entnommen") >= 0, "CSV contains float and cash movements");

    // ---------- persistence ----------
    console.log("Persistence and offline");
    await page.click('[data-close="mReport"]');
    await drink(page, "Cola");
    await page.reload();
    eq(await total(page), 5, "open order survives a reload (sleep / app closed)");
    await page.waitForTimeout(800);
    ok(await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)), "service worker active");
    await ctx.setOffline(true);
    await page.reload();
    eq(await page.textContent("#kname"), "Kasse 1 · Anna", "app loads without internet");
    await page.click("#btnReport");
    ok(/Anzahl Verkäufe\s+2/.test(await page.innerText("#repBody")), "sales are still there offline");

    // ---------- close Kasse ----------
    console.log("Close Kasse");
    await page.click("#btnReset");
    ok(await page.isVisible("#mSetup"), "closing the Kasse opens setup for a new one");
    await setup(page, "Kasse 2", "079 999 88 77");
    await page.click("#btnReport");
    ok(/Anzahl Verkäufe\s+0/.test(await page.innerText("#repBody")), "new Kasse starts at 0");
    const archived = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("pinglu_archiv_") === 0).length);
    eq(archived, 1, "old Kasse is archived on the device");
    await ctx.close();

    // ---------- portrait / small ----------
    console.log("iPad portrait");
    ctx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(URL); await setup(page, "Kasse 3");
    const over = await page.evaluate(() => [].slice.call(document.querySelectorAll(".drink")).filter((b) => { const n = b.querySelector(".nm"); return n.scrollWidth > n.clientWidth + 1; }).length);
    eq(over, 0, "no drink name is wider than its button (portrait)");
    const fitsP = await page.evaluate(() => { const d = document.getElementById("drinks"); return d.scrollHeight <= d.clientHeight + 2; });
    ok(fitsP, "all drinks fit on one screen (portrait)");
    await ctx.close();

    console.log("Test-Kasse");
    ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message)); page.on("dialog", (d) => d.accept());
    await page.goto(URL);
    await page.click("#btnTestToggle");
    await setup(page, "Kasse 1");
    ok(await page.isVisible("#testBanner"), "test banner is shown");
    await drink(page, "Bier"); await page.click("#btnCash"); await page.click("#cashOk");
    await page.click("#btnReport");
    ok(/Anzahl Verkäufe\s+1/.test(await page.innerText("#repBody")), "test sale is recorded in test mode");
    const tcsv = await page.evaluate(() => { document.getElementById("btnExport").click(); return document.getElementById("exportText").value; });
    ok(tcsv.indexOf("TEST Kasse 1") >= 0, "test sales are marked TEST in the CSV");
    await page.click('[data-close="mReport"]');
    await page.click("#btnEndTest");
    ok(await page.isVisible("#mSetup"), "ending the test opens setup for the real Kasse");
    await setup(page, "Kasse 1");
    ok(!(await page.isVisible("#testBanner")), "banner gone in the real Kasse");
    await page.click("#btnReport");
    ok(/Anzahl Verkäufe\s+0/.test(await page.innerText("#repBody")), "test sales are wiped, real Kasse starts at 0");
    const arch = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("pinglu_archiv_") === 0).length);
    eq(arch, 0, "test sales are not archived");
    await ctx.close();

    console.log("Reset with code");
    ctx = await browser.newContext({ viewport: { width: 1180, height: 820 } });
    page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept(d.type() === "prompt" ? promptAnswer : undefined));
    await page.goto(URL); await setup(page, "Kasse 9");
    await drink(page, "Bier"); await page.click("#btnCash"); await page.click("#cashOk");
    await page.click("#btnReport");
    promptAnswer = "1234"; await page.click("#btnWipe");
    ok(/Anzahl Verkäufe\s+1/.test(await page.innerText("#repBody")), "wrong code deletes nothing");
    promptAnswer = "6312"; await page.click("#btnWipe");
    ok(await page.isVisible("#mSetup"), "correct code wipes everything and opens setup");
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf("pinglu_") === 0 && k !== "pinglu_cart_v1").length);
    eq(left, 0, "no sales, archives or settings left on the device");
    promptAnswer = "";
    await ctx.close();

    console.log("Smartphone");
    ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    page = await ctx.newPage(); page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(URL); await setup(page, "Handy 1", "+41791234567");
    await page.tap(".drink >> nth=0"); await page.tap("#btnTwint");
    eq(await page.textContent("#twNumber"), "079 123 45 67", "+41 number is shown as 079 123 45 67");
    await page.tap('[data-close="mTwint"]'); await page.tap("#btnClear");
    await page.tap(".drink >> nth=0");
    eq(await total(page), 7, "tapping a drink works on a phone");
    const overM = await page.evaluate(() => [].slice.call(document.querySelectorAll(".drink")).filter((b) => { const n = b.querySelector(".nm"); return n.scrollWidth > n.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2; }).length);
    eq(overM, 0, "no drink name or price overflows its button (phone)");
    const fitsM = await page.evaluate(() => { const d = document.getElementById("drinks"); return d.scrollHeight <= d.clientHeight + 2; });
    ok(fitsM, "all drinks fit on a phone screen (iPhone size)");
    const uni = await page.evaluate(() => { const bs = [].slice.call(document.querySelectorAll(".drink"));
      const fs = {}, tops = []; bs.forEach((b) => { const n = b.querySelector(".nm"), ic = b.querySelector(".ic");
        fs[n.style.fontSize + "/" + ic.style.fontSize] = 1; tops.push(n.getBoundingClientRect().top - b.getBoundingClientRect().top);
        if (ic.getBoundingClientRect().top >= n.getBoundingClientRect().top) fs.bad = 1; });
      return { sizes: Object.keys(fs).length, tops: Math.max.apply(null, tops) - Math.min.apply(null, tops), price: document.querySelectorAll(".drink .p").length, red: (function () { var g = bs.map((b) => b.style.background), seen = {}, last = null, ok = true; g.forEach((c) => { if (c !== last && seen[c]) ok = false; seen[c] = 1; last = c; }); return ok; })() }; });
    eq(uni.sizes, 1, "all drink buttons use the same icon and name size, icon above name");
    ok(uni.tops <= 1.5, "names start at the same height on every button (spread " + uni.tops.toFixed(1) + " px)");
    eq(uni.price, 0, "no price on the drink buttons");
    ok(uni.red, "buttons of the same colour are next to each other");
    await page.tap("#btnClear");
    const h0 = await page.evaluate(() => document.querySelector(".drink").offsetHeight);
    for (const n of [0, 2, 4, 6, 8, 10, 12, 14]) await page.tap('.drink[data-i="' + n + '"]');
    const h1 = await page.evaluate(() => document.querySelector(".drink").offsetHeight);
    eq(h1, h0, "drink buttons keep their size when the order list grows");
    const vis = await page.evaluate(() => { const L = document.getElementById("lines"), el = document.getElementById("ln14");
      return el.offsetTop >= L.scrollTop && el.offsetTop + el.offsetHeight <= L.scrollTop + L.clientHeight + 1; });
    ok(vis, "newest drink is visible at the bottom of the order list");
    const lastLine = await page.evaluate(() => { const ls = document.querySelectorAll("#lines .line:not(.depot)"); return ls[ls.length - 1].id; });
    eq(lastLine, "ln14", "order list is in tap order (newest last)");
    await ctx.close();

    eq(errors.length, 0, "no JavaScript errors" + (errors.length ? ": " + errors.join(" | ") : ""));
  } catch (e) {
    failed++; console.log("  ✗ test crashed: " + e.message);
  } finally {
    await browser.close(); server.close();
  }
  console.log("\n" + passed + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})();
