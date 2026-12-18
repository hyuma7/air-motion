import fs from "node:fs";
fs.cpSync("public/wasm", "dist/wasm", { recursive: true });
fs.copyFileSync("public/notices.txt", "dist/notices.txt");
fs.writeFileSync("dist/.nojekyll", "");

const license = fs.readFileSync("LICENSE", "utf8");
fs.writeFileSync("dist/LICENSE.txt", license);
const html = fs
  .readFileSync("dist/index.html", "utf8")
  .replace(
    /<head>(?:<!--\s*MIT License[\s\S]*?-->)?/,
    () => "<head><!--\n" + license + "\n-->",
  );
fs.writeFileSync("dist/index.html", html);
if (process.argv.includes("--offline")) {
  const notices = fs
    .readFileSync("dist/notices.txt", "utf8")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;");

  if (!fs.existsSync("public/hand.task")) {
    const res = await fetch(
      "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    );
    if (!res.ok) throw Error(res.statusText);
    fs.writeFileSync(
      "public/hand.task",
      new Uint8Array(await res.arrayBuffer()),
    );
  }
  const assets = [
    "hand.task",
    "wasm/vision_wasm_internal.js",
    "wasm/vision_wasm_internal.wasm",
  ].map((x) => fs.readFileSync("public/" + x).toString("base64"));
  fs.writeFileSync(
    "dist/AirMotion.html",
    html
      .replace(
        "</body>",
        () => "<pre hidden id=third-party-notices>" + notices + "</pre></body>",
      )
      .replace(
        "<head>",
        () =>
          "<head><script>window.offline=" +
          JSON.stringify(assets) +
          "</script>",
      ),
  );
}
fs.copyFileSync("demo.png", "dist/demo.png");
