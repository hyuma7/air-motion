import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.on("pageerror", (e) => console.log(e.message.slice(0, 300)));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 300));
  });
  p.on("dialog", (dialog) => dialog.accept());
  await p.goto(
    process.argv[2] || new URL("./dist/AirMotion.html", import.meta.url).href,
  );
  await p.waitForTimeout(600);
  if (process.env.SCREENSHOT) await p.screenshot({ path: "demo.png" });
  await p.mouse.move(250, 430);
  await p.mouse.down();
  await p.mouse.move(360, 350, { steps: 5 });
  await p.mouse.up();
  assert.match(await p.locator("#selected").textContent(), /cube/);
  await p.fill("input", "color mint");
  await p.press("input", "Enter");
  assert.equal(await p.locator(".active").getAttribute("title"), "mint");
  await p.keyboard.press("g");
  assert.equal(await p.locator("h1").textContent(), "Gravity On");
  await p.click("#cam");
  await p.locator("video").waitFor({ state: "visible", timeout: 45000 });
  await p.waitForTimeout(1100);
  console.log(await p.locator("section").innerText());
  assert.ok(await p.locator("video").isVisible());
  await p.click("#cam");
} finally {
  await browser.close();
}
