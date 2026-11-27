// Clicks every button from the title through all five nights, the shop and the badges. No console errors.
// Usage: node e2e/fuzz.mjs
import { launch, pageUrl } from "./pw.mjs";

const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
const clicked = new Set();
let step = "start";
const ok = (cond, msg) => { if (!cond) throw new Error(`[${step}] ${msg}`); };
const screen = () => page.evaluate(() => __wrap.screen);

async function click(id) {
  step = id;
  const el = page.locator("#" + id);
  await el.waitFor({ state: "visible", timeout: 6000 });
  await el.click();
  clicked.add(id);
}
try {
  await page.goto(pageUrl("?debug&test"));
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("wrapnight")) localStorage.removeItem(k); });
  await page.goto(pageUrl("?debug&test"));
  await page.waitForFunction(() => window.__wrap);

  const problems = await page.evaluate(() => __wrap.audit());
  ok(!problems.length, "word audit: " + problems.join(" | "));

  await click("musicBtn");
  await click("musicBtn");
  await click("whoBtn");
  await click("whoClose");
  await click("badgesT");
  await click("badgeBack");
  await click("playBtn");
  await page.fill("#plName", "Tester");
  await click("plDone");
  ok(await screen() === "intro", "a new player lands on the night 1 intro");
  await click("backI");
  await click("playBtn");
  await click("startBtn");
  ok(await screen() === "play", "start opens the night");

  // Type the first toy's word on the letter pad, with one wrong letter and a backspace.
  step = "pad";
  await page.evaluate(() => __wrap.pump(3000));
  const first = await page.evaluate(() => __wrap.toys[0]);
  ok(first && first.kind === "nut", "night 1 opens with the nutcracker");
  await click("key-" + first.word[0]);
  ok(await page.evaluate(() => __wrap.target) === first.id, "the first letter picks the toy");
  const wrongKey = "qwertyuiopasdfghjklzxcvbnm".split("").find(c => c !== first.word[1]);
  await click("key-" + wrongKey);
  ok(await page.evaluate(() => __wrap.night.misses) === 1, "a wrong letter counts as a miss");
  await click("key-back");
  ok(await page.evaluate(() => __wrap.target) === null, "backspace to zero lets go of the toy");
  for (const c of first.word) await click("key-" + c);
  ok(await page.evaluate(id => !__wrap.toys.some(t => t.id === id), first.id), "typing the whole word wraps the toy");
  ok(await page.evaluate(() => __wrap.save.canes) >= 1, "a wrap pays a candy cane");

  // Real keyboard typing works too.
  step = "keyboard";
  await page.evaluate(() => __wrap.pump(7000));
  const kb = await page.evaluate(() => __wrap.toys.sort((a, b) => a.x - b.x)[0]);
  await page.keyboard.type(kb.word.toUpperCase());
  ok(await page.evaluate(id => !__wrap.toys.some(t => t.id === id), kb.id), "keyboard typing (any case) wraps the toy");

  await click("pauseBtn");
  ok(await screen() === "paused", "pause");
  const frozen = await page.evaluate(() => { const x = __wrap.night.t; __wrap.pump(2000); return __wrap.night.t === x; });
  ok(frozen, "paused nights don't move");
  await click("resumeBtn");

  for (let n = 1; n <= 5; n++) {
    step = "night " + n;
    if (n > 1) {
      ok(await screen() === "cleared", "night " + (n - 1) + " ended cleared");
      if (n === 2) { await click("shopK"); await click("shopBack"); await click("badgesK"); await click("badgeBack"); }
      await click("nextBtn");
      await click("startBtn");
    }
    const kinds = new Set();
    const end = await page.evaluate(() => {
      const seen = new Set();
      for (let i = 0; i < 4000 && __wrap.screen === "play"; i++) {
        __wrap.pump(200);
        for (const t of __wrap.toys) seen.add(t.kind + (t.small ? "-small" : ""));
        if (__wrap.toys.length && Math.min(...__wrap.toys.map(t => t.x)) < 0.5) __wrap.solveOne();
      }
      return { screen: __wrap.screen, seen: [...seen] };
    });
    end.seen.forEach(k => kinds.add(k));
    ok(end.screen === (n === 5 ? "morning" : "cleared"), `night ${n} ended on ${end.screen}`);
    const want = { 1: ["nut"], 2: ["jack"], 3: ["ginger"], 4: ["globe"], 5: ["boss"] }[n];
    for (const k of want) ok(kinds.has(k), `night ${n} should show ${k}; saw ${[...kinds]}`);
  }
  ok((await page.evaluate(() => __wrap.save.badges)).includes("n5"), "Christmas Morning badge");
  await click("badgesM");
  await click("badgeBack");
  await click("titleM");

  // Title: night picker, shop purchase and wearing.
  step = "title";
  await click("night3");
  ok(await page.evaluate(() => __wrap.nightNo) === 3, "night picker");
  await click("shopT");
  await click("buy-plaid");
  await click("buy-stripes");
  ok(await page.evaluate(() => __wrap.save.paper) === "stripes", "buying puts the paper on");
  await click("buy-green");
  await click("buy-gold");
  await click("shopBack");

  // Getting caught: start a night and type nothing.
  step = "caught";
  await click("playBtn");
  await click("startBtn");
  ok(await page.evaluate(() => { for (let i = 0; i < 1000 && __wrap.screen === "play"; i++) __wrap.pump(200); return __wrap.screen; }) === "caught", "an untouched toy catches you");
  ok(await page.evaluate(() => __wrap.save.ease[3]) > 0, "a catch slows that night down next time");
  await click("shopC");
  await click("shopBack");
  await click("tryBtn");
  await click("startBtn");
  await click("pauseBtn");
  await click("quitBtn");
  ok(await screen() === "title", "quit goes to the title");
  await click("playBtn");
  await click("startBtn");
  await page.evaluate(() => { for (let i = 0; i < 1000 && __wrap.screen === "play"; i++) __wrap.pump(200); });
  await click("titleC");

  // Players: add a second, switch back, delete it.
  step = "players";
  await click("whoBtn");
  await page.fill("#plName", "Second");
  await click("plDone");
  ok(await page.evaluate(() => __wrap.save.canes) === 0, "a new player starts fresh");
  await click("whoBtn");
  await click("plPick-p1");
  ok(await page.evaluate(() => __wrap.save.cleared.length) === 5, "switching back keeps progress");
  await click("whoBtn");
  await click("plDel-p2");
  await click("plDelNo-p2");
  await click("plDel-p2");
  await click("plDelYes-p2");
  await click("whoClose");

  // Deleting the player you're playing as, mid-night, goes back to the title with no stale night picker.
  step = "delete current";
  await click("whoBtn");
  await page.fill("#plName", "Third");
  await click("plDone");
  await click("startBtn");
  await click("whoBtn");
  await click("plDel-p2");
  await click("plDelYes-p2");
  await click("whoClose");
  ok(await screen() === "title", "deleting the current player goes to the title");
  ok(await page.isVisible("#night5") && !(await page.isDisabled("#night5")), "the remaining player's nights show");

  ok(!errors.length, "console errors: " + errors.join(" | "));
  console.log(`fuzz ok: ${clicked.size} buttons clicked, 5 nights played`);
} catch (e) {
  console.error("FUZZ FAILED", e.message, errors.length ? "\nerrors: " + errors.join(" | ") : "");
  process.exitCode = 1;
} finally {
  await browser.close();
}
