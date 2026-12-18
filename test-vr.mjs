import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 700 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 200));
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  await p.addInitScript({ path: "node_modules/iwer/build/iwer.js" });
  await p.goto(
    process.argv[2] || new URL("./dist/AirMotion.html", import.meta.url).href,
  );
  await p.evaluate(() => {
    window.device = new IWER.XRDevice(IWER.metaQuest3);
    device.installRuntime({ forceInstall: true });
    device.primaryInputMode = "hand";
  });
  await p.click("#vr");
  await p.waitForTimeout(1800);
  console.log(
    await p.evaluate(() => [
      document.querySelector("#help").textContent,
      device.activeSession?.inputSources.length,
      document.querySelector("canvas")?.width,
    ]),
  );
  assert.equal(
    await p.evaluate(
      () => device.activeSession.inputSources.filter((x) => x.hand).length,
    ),
    2,
  );
  if (process.env.SCREENSHOT) await p.screenshot({ path: "vr-preview.png" });
  await p.evaluate(() => device.activeSession.end());
  await p.locator("#vr:enabled").waitFor({ timeout: 3000 });
  await p.keyboard.press("g");
  assert.equal(await p.locator("h1").textContent(), "Gravity On");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
