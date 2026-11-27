// Screenshots of every screen at 1920x1080 and 1366x768, every button inside the window,
// a reload that keeps progress, and a slow typist who can still clear the nights.
// Usage: node e2e/play.mjs
import { launch, pageUrl } from "./pw.mjs";
import { mkdirSync } from "node:fs";
mkdirSync(new URL("../shots/", import.meta.url), { recursive: true });
const shot = (page, name) => page.screenshot({ path: new URL(`../shots/${name}.png`, import.meta.url).pathname });
const browser = await launch();
const errors = [];
let step = "start";
const ok = (cond, msg) => { if (!cond) throw new Error(`[${step}] ${msg}`); };

async function open(vp, q) {
  const page = await browser.newPage({ viewport: vp });
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(pageUrl("?debug&test"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("wrapnight")) localStorage.removeItem(k); });
  await page.goto(pageUrl("?debug&test" + (q ? "=" + q : "")));
  await page.waitForFunction(() => window.__wrap, null, { timeout: 5000 });
  return page;
}
async function fit(page) {
  return page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("button, input")) {
      if (el.hidden || el.closest("[hidden]")) continue;
      const dlg = el.closest("dialog");
      if (dlg && !dlg.open) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push((el.id || el.textContent || "").trim().slice(0, 40));
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push("page scrolls sideways");
    return bad;
  });
}
const SHOTS = ["title", "who", "intro", "play", "jack", "ginger", "fog", "boss", "caught", "cleared", "morning", "shop", "badges"];

try {
  for (const [vp, tag] of [[{ width: 1920, height: 1080 }, ""], [{ width: 1366, height: 768 }, "1366-"]]) {
    for (const [i, name] of SHOTS.entries()) {
      step = tag + name;
      const page = await open(vp, name);
      await page.waitForTimeout(150);
      const bad = await fit(page);
      ok(!bad.length, "outside the window: " + bad.join(", "));
      if (["play", "jack", "ginger", "fog", "boss"].includes(name)) {
        ok((await page.evaluate(() => __wrap.toys.length)) > 0, "toys on screen");
        const canvasH = await page.evaluate(() => document.getElementById("c").getBoundingClientRect().height);
        ok(canvasH >= 380, "the workshop is tall enough to read: " + canvasH);
      }
      if (name === "fog") ok(await page.evaluate(() => !!__wrap.night.fog), "fog is up");
      if (name === "ginger") ok(await page.evaluate(() => __wrap.toys.some(t => t.kind === "ginger")), "a gingerbread kid is out");
      await shot(page, `${String(i + 1).padStart(2, "0")}-${tag}${name}`);
      await page.close();
    }
  }

  // Saves survive a reload.
  step = "reload";
  const page = await open({ width: 1920, height: 1080 }, "cleared");
  const before = await page.evaluate(() => ({ canes: __wrap.save.canes, unlocked: __wrap.save.unlocked }));
  await page.goto(pageUrl("?debug&test"));
  await page.waitForFunction(() => window.__wrap);
  const after = await page.evaluate(() => ({ canes: __wrap.save.canes, unlocked: __wrap.save.unlocked }));
  ok(after.canes === before.canes && after.unlocked === 2, "reload kept " + JSON.stringify(before) + " got " + JSON.stringify(after));
  ok(await page.isVisible("#night2"), "night picker shows after a reload");

  // A slow typist: one letter every 0.9 s, always the closest toy. Every night should be clearable,
  // allowing one catch per night (each catch slows that night down).
  step = "slow typist";
  const result = await page.evaluate(() => {
    const out = [];
    for (let n = 1; n <= 5; n++) {
      let tries = 0, end = "";
      while (tries < 3) {
        tries++;
        __wrap.startNight(n);
        let clock = 0;
        for (let i = 0; i < 6000 && __wrap.screen === "play"; i++) {
          __wrap.pump(100);
          clock += 100;
          if (clock >= 900) {
            clock = 0;
            const toys = __wrap.toys.sort((a, b) => a.x - b.x);
            const t = toys.find(x => x.id === __wrap.target) || toys[0];
            if (t) __wrap.type(t.word[t.typed]);
          }
        }
        end = __wrap.screen;
        if (end !== "caught") break;
      }
      out.push({ n, end, tries });
    }
    return out;
  });
  console.log("slow typist:", result.map(r => `night ${r.n}: ${r.end} in ${r.tries}`).join(", "));
  for (const r of result) ok(r.end === "cleared" || r.end === "morning", `night ${r.n} not clearable at 0.9 s a letter`);

  ok(!errors.length, "console errors: " + errors.join(" | "));
  console.log("play ok: " + SHOTS.length * 2 + " screenshots in shots/");
} catch (e) {
  console.error("PLAY FAILED", e.message, errors.length ? "\nerrors: " + errors.join(" | ") : "");
  process.exitCode = 1;
} finally {
  await browser.close();
}
