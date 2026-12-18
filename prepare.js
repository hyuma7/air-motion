import fs from "node:fs";
const base = "node_modules/@mediapipe/tasks-vision";
fs.mkdirSync("public/wasm", { recursive: true });
for (const file of fs.readdirSync(base + "/wasm"))
  fs.copyFileSync(base + "/wasm/" + file, "public/wasm/" + file);
fs.writeFileSync(
  "public/notices.txt",
  [
    "three/LICENSE",
    "cannon-es/LICENSE",
    "@mediapipe/tasks-vision/LICENSE",
    "@mediapipe/tasks-vision/NOTICE",
  ]
    .map(
      (name) => name + "\n\n" + fs.readFileSync("node_modules/" + name, "utf8"),
    )
    .join("\n\n"),
);
