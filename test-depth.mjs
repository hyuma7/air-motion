import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { depthDrag } from "./depth.js";
const depth = depthDrag(1);
assert.equal(depth(100, 0), 1);
assert.equal(depth(103, 30), 1);
assert.equal(depth(null, 50), 1);
for (let i = 1; i <= 100; i++) assert.ok(depth(200, i * 50 + 50) <= 3);
assert.ok(depth(200, 5100) > 2.99);

// Substitute landmarks only in the test server. The camera, pinch logic,
// ray casting, simulation and rendering all run in the real browser.
const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 5197 },
  plugins: [
    {
      name: "synthetic-hand",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/main.js")) return;
        return (
          code.replace(
            "tracker ??= await init();",
            "tracker = { detectForVideo:()=>({landmarks:[window.sample]}) };",
          ) +
          '\nwindow.currentSphere=()=>objects.find(o=>o.type==="sphere").body;'
        );
      },
    },
  ],
});
await server.listen();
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
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(server.resolvedUrls.local[0]);
  await p.click("#cam");
  await p.waitForSelector("video");
  async function hand(size, closed = true) {
    await p.evaluate(
      ({ size, closed }) => {
        const points = Array.from({ length: 21 }, () => ({
          x: 0.5,
          y: 0.47,
          z: 0,
        }));
        points[0].y += size;
        points[5].x -= size * 0.32;
        points[17].x += size * 0.32;
        points[4].x -= closed ? 0.005 : 0.06;
        points[8].x += closed ? 0.005 : 0.06;
        window.sample = points;
      },
      { size, closed },
    );
  }
  await hand(0.16, false);
  await p.waitForSelector("#cursor");
  await hand(0.16);
  await p.waitForSelector("#depth");
  await hand(0.22);
  await p.waitForFunction(() => window.currentSphere().position.z > 2.2);
  if (process.env.SCREENSHOT) await p.screenshot({ path: "depth-preview.png" });
  await hand(0.115);
  await p.waitForFunction(() => window.currentSphere().position.z < -2.4);
  await p.waitForTimeout(700);
  const z = () => p.evaluate(() => window.currentSphere().position.z);
  const far = await z();
  await hand(0.115, false);
  await p.waitForSelector("#depth", { state: "hidden" });
  await hand(0.2);
  await p.waitForSelector("#depth");
  assert.ok(Math.abs((await z()) - far) < 0.15);
  await p.evaluate(() => {
    window.sample = null;
  });
  await p.waitForSelector("#depth", { state: "hidden" });
  assert.equal(await p.evaluate(() => window.currentSphere().velocity.z), 0);
  await p.mouse.move(510, 370);
  await p.mouse.down();
  await p.mouse.move(620, 350, { steps: 3 });
  assert.ok(await p.evaluate(() => window.currentSphere().position.x > 1));
  assert.ok(Math.abs((await z()) - far) < 0.15);
  await p.mouse.up();
  await p.keyboard.press("r");
  await hand(0.16, false);
  await p.waitForSelector("#cursor");
  await hand(0.16);
  await p.waitForSelector("#depth");
  await hand(0.29);
  await p.waitForFunction(
    () => document.querySelector("#depth meter").value > 0.25,
  );
  await hand(0.29, false);
  await p.waitForSelector("#depth", { state: "hidden" });
  assert.ok(await p.evaluate(() => window.currentSphere().velocity.z > 0));
  assert.deepEqual(errors, []);
  console.log(
    "Passed: camera depth, release, re-grab, tracking loss, mouse depth lock",
  );
} finally {
  await browser.close();
  await server.close();
}
