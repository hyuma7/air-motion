import { depthDrag, depthLimit, palmScale } from "./depth.js";
import { installVR } from "./vr.js";
import * as T from "three";
import * as C from "cannon-es";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
const $ = (s) => document.querySelector(s),
  area = $("main"),
  scene = new T.Scene(),
  renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
area.append(renderer.domElement);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const camera = new T.PerspectiveCamera(32, 1, 0.1, 80);
camera.position.set(0, 3.6, 18);
camera.lookAt(0, 0, 0);
scene.environment = new T.PMREMGenerator(renderer).fromScene(
  new RoomEnvironment(),
  0.04,
).texture;
scene.environmentIntensity = 0.83;
const sun = new T.DirectionalLight(0xc4edff, 2.3);
sun.position.set(-4, 7, -5);
scene.add(sun);
const grid = new T.GridHelper(30, 30, 0x749ec5, 0x749ec5);
grid.position.set(0, -3.4, -10);
grid.material.transparent = true;
grid.material.opacity = 0.25;
scene.add(grid);
scene.fog = new T.FogExp2(0x101929, 0.019);
const stars = new T.BufferGeometry(),
  coords = [];
for (let i = 0; i < 1100; i++)
  coords.push(
    Math.random() * 36 - 18,
    Math.random() * 19 - 5,
    -Math.random() * 16 - 4,
  );
stars.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
scene.add(
  new T.Points(
    stars,
    new T.PointsMaterial({
      size: 1.6,
      sizeAttenuation: false,
      color: 0x9ac5ee,
      transparent: true,
      opacity: 0.44,
    }),
  ),
);
const world = new C.World({ gravity: new C.Vec3() }),
  walls = [];
for (let i = 0; i < 6; i++) {
  const wall = new C.Body({ shape: new C.Plane() });
  wall.quaternion.setFromVectors(
    new C.Vec3(0, 0, 1),
    new C.Vec3(
      ...[
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ][i],
    ),
  );
  walls.push(wall);
  world.addBody(wall);
}
world.defaultContactMaterial.restitution = 0.64;
let width;
function resize() {
  if (renderer.xr.isPresenting) return;
  const w = area.clientWidth,
    h = area.clientHeight;
  width = Math.max(5.4, (w / h) * 5);
  camera.aspect = w / h;
  camera.fov = T.MathUtils.radToDeg(
    2 * Math.atan(width / camera.aspect / camera.position.length()),
  );
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  // Align side walls with the perspective frustum to keep throws in view.
  for (const [i, sign] of [
    [0, 1],
    [1, -1],
  ]) {
    const slope = width / camera.position.lengthSq();
    walls[i].quaternion.setFromVectors(
      new C.Vec3(0, 0, 1),
      new C.Vec3(
        sign,
        -camera.position.y * slope,
        -camera.position.z * slope,
      ).unit(),
    );
  }
  walls[0].position.x = -width;
  walls[1].position.x = width;
  walls[2].position.y = -3.4;
  walls[3].position.y = 3.4;
  walls[4].position.z = -depthLimit - 1.5;
  walls[5].position.z = depthLimit + 1.5;
  walls.forEach((w) => (w.aabbNeedsUpdate = true));
}
onresize = resize;
resize();
const colors = { mint: 0x23e5c6, lilac: 0xa275ff, coral: 0xff552b };
const geometries = {
  cube: new RoundedBoxGeometry(2, 2, 2, 6, 0.23),
  sphere: new T.SphereGeometry(1.14, 64, 48),
  ring: new T.TorusGeometry(1, 0.34, 40, 96),
};
let objects = [],
  selected,
  held,
  id = 0,
  source,
  offset,
  prevTime,
  velocity = new T.Vector3();
function choose(o) {
  selected = o;
  $("#selected").textContent = o
    ? "#" + String(o.id).padStart(2, "0") + " · " + o.type
    : "No selection";
  for (const b of $("#colors").children)
    b.classList.toggle("active", o?.color === b.title);
}
for (const [name, c] of Object.entries(colors)) {
  let b = document.createElement("button");
  b.title = name;
  b.style.background = "#" + c.toString(16).padStart(6, "0");
  b.dataset.c = "color " + name;
  $("#colors").append(b);
}
function add(type, x, y, color) {
  const mesh = new T.Mesh(
    geometries[type],
    new T.MeshPhysicalMaterial({
      color: colors[color],
      metalness: 0.48,
      roughness: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    }),
  );
  mesh.rotation.set(
    type === "ring" ? 0.43 : 0.4,
    type === "ring" ? -0.53 : 0.62,
    type === "cube" ? -0.24 : 0.3,
  );
  const body = new C.Body({
    mass: 1,
    linearDamping: 0.32,
    angularDamping: 0.38,
  });
  if (type === "ring")
    for (let i = 0; i < 16; i++)
      body.addShape(
        new C.Sphere(0.34),
        new C.Vec3(Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8), 0),
      );
  else
    body.addShape(
      type === "cube" ? new C.Box(new C.Vec3(1, 1, 1)) : new C.Sphere(1.14),
    );
  body.position.set(x, y, 0);
  body.quaternion.copy(mesh.quaternion);
  body.angularVelocity.set(0.09, 0.19, 0.08);
  mesh.position.copy(body.position);
  scene.add(mesh);
  world.addBody(body);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(4, 4),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;void main(){gl_FragColor=vec4(0.,.02,.05,.68*exp(-17.*dot(v-.5,v-.5)));}",
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const o = { mesh, body, shadow, id: ++id, type, color };
  objects.push(o);
  choose(o);
}
function remove(o) {
  if (o === held) release(false);
  scene.remove(o.mesh, o.shadow);
  o.mesh.material.dispose();
  o.shadow.material.dispose();
  o.shadow.geometry.dispose();
  world.removeBody(o.body);
  objects.splice(objects.indexOf(o), 1);
  choose(objects.at(-1));
}
function gravity(on) {
  world.gravity.y = on ? -10 : 0;
  $("#gravity").firstChild.textContent = "重力 " + (on ? "ON" : "OFF");
  $("h1").textContent = on ? "Gravity On" : "Zero Gravity";
}
function command(line) {
  const [op, arg, n, ...rest] = line.trim().toLowerCase().split(/\s+/),
    s = selected;
  let msg = "OK · " + line;
  if (rest.length || (op !== "spawn" && n)) msg = "Invalid command";
  else if (op === "reset" && !arg) {
    while (objects.length) remove(objects[0]);
    id = 0;
    gravity(false);
    add("cube", -3.25, -0.38, "lilac");
    add("ring", 3.18, -0.1, "mint");
    add("sphere", 0, 0.47, "coral");
  } else if (op === "gravity" && [undefined, "on", "off"].includes(arg))
    gravity(arg ? arg === "on" : !world.gravity.y);
  else if (
    (op === "spawn" &&
      Object.hasOwn(geometries, arg) &&
      /^[1-9]$/.test(n ?? "1")) ||
    (op === "duplicate" && s && !arg)
  ) {
    const type = op === "duplicate" ? s.type : arg;
    for (let i = 0; i < Number(n || 1); i++) {
      if (objects.length >= 12) {
        msg = "Limit · 12 objects";
        break;
      }
      add(
        type,
        (Math.random() - 0.5) * (width * 2 - 3),
        1.85,
        op === "duplicate"
          ? s.color
          : { ring: "mint", cube: "lilac", sphere: "coral" }[type],
      );
    }
  } else if (s && op === "delete" && !arg) remove(s);
  else if (s && op === "color" && Object.hasOwn(colors, arg)) {
    s.mesh.material.color.setHex(colors[arg]);
    s.color = arg;
    choose(s);
  } else msg = "Invalid command";
  $("output").textContent = msg;
}
command("reset");
$("output").textContent = "";
document
  .querySelectorAll("[data-c]")
  .forEach((b) => (b.onclick = () => command(b.dataset.c)));
$("form").onsubmit = (e) => {
  e.preventDefault();
  command($("input").value);
  $("input").value = "";
  $("input").blur();
};
onkeydown = (e) => {
  if (
    e.target.tagName === "INPUT" ||
    e.repeat ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  const cmd = {
    1: "spawn cube",
    2: "spawn sphere",
    3: "spawn ring",
    d: "duplicate",
    x: "delete",
    g: "gravity",
    r: "reset",
  }[e.key.toLowerCase()];
  if (cmd) command(cmd);
};
const ray = new T.Raycaster(),
  plane = new T.Plane(new T.Vector3(0, 0, 1), 0);
let depthAt;
function point(x, y, z) {
  plane.constant = -z;
  ray.setFromCamera(
    new T.Vector2(
      (2 * x) / area.clientWidth - 1,
      1 - (2 * y) / area.clientHeight,
    ),
    camera,
  );
  return ray.ray.intersectPlane(plane, new T.Vector3());
}
function grab(x, y, mode) {
  if (held) return;
  point(x, y, 0);
  const hit = ray.intersectObjects(objects.map((o) => o.mesh))[0];
  const o =
    objects.find((o) => o.mesh === hit?.object) ||
    objects.find(
      (o) =>
        o.type === "ring" &&
        point(x, y, o.mesh.position.z).distanceTo(o.mesh.position) < 1.25,
    );
  if (!o) return;
  choose(o);
  held = o;
  source = mode;
  offset = o.mesh.position.clone().sub(point(x, y, o.mesh.position.z));
  offset.z = 0;
  if (mode === "hand") depthAt = depthDrag(o.body.position.z);
  velocity.setScalar(0);
  prevTime = performance.now();
  o.body.type = C.Body.KINEMATIC;
  o.body.velocity.setZero();
  o.body.angularVelocity.setZero();
}
function move(x, y, z = held.body.position.z) {
  const p = point(x, y, z).add(offset);
  p.z = z;
  p.y = T.MathUtils.clamp(p.y, -2.1, 2.1);
  const visible =
    width *
    (1 -
      camera.position.dot(new T.Vector3(0, p.y, z)) /
        camera.position.lengthSq());
  p.x = T.MathUtils.clamp(p.x, 1.3 - visible, visible - 1.3);
  const now = performance.now();
  velocity
    .lerp(
      p
        .clone()
        .sub(held.body.position)
        .multiplyScalar(1000 / Math.max(8, now - prevTime)),
      0.5,
    )
    .clampLength(0, 14);
  held.body.position.copy(p);
  held.body.aabbNeedsUpdate = true;
  prevTime = now;
}
function release(toss = true) {
  if (!held) return;
  held.body.type = C.Body.DYNAMIC;
  if (toss && performance.now() - prevTime < 130) {
    held.body.velocity.copy(velocity);
    held.body.angularVelocity.set(-velocity.y * 0.4, velocity.x * 0.4, 0);
  }
  depthAt = null;
  $("#depth").hidden = true;
  held = null;
  source = null;
}
area.onpointerdown = (e) => {
  area.setPointerCapture(e.pointerId);
  grab(e.clientX, e.clientY, "mouse");
};
area.onpointermove = (e) => {
  if (source === "mouse") move(e.clientX, e.clientY);
};
area.onlostpointercapture = () => {
  if (source === "mouse") release();
};
onblur = () => release(false);

const video = $("video"),
  cam = $("#cam"),
  cursor = $("#cursor");
let tracker,
  lastVideo = -1,
  pinch = false,
  pos,
  lastSeen = 0;
async function init() {
  let files, baseOptions;
  if (window.offline) {
    const bytes = (i) =>
      Uint8Array.fromBase64
        ? Uint8Array.fromBase64(window.offline[i])
        : Uint8Array.from(atob(window.offline[i]), (c) => c.charCodeAt(0));
    const url = (i, type) =>
      URL.createObjectURL(new Blob([bytes(i)], { type }));
    files = {
      wasmLoaderPath: url(1, "text/javascript"),
      wasmBinaryPath: url(2, "application/wasm"),
    };
    baseOptions = { modelAssetBuffer: bytes(0) };
  } else {
    files = await FilesetResolver.forVisionTasks(
      new URL("./wasm", document.baseURI).href,
    );
    baseOptions = {
      modelAssetPath:
        "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
    };
  }
  return HandLandmarker.createFromOptions(files, {
    baseOptions,
    runningMode: "VIDEO",
    numHands: 1,
  });
}
function lost() {
  if (source === "hand") release(false);
  pinch = false;
  pos = null;
  cursor.hidden = true;
}
function stop() {
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  video.hidden = true;
  lost();
  cam.textContent = "カメラを開始";
  $("#status").textContent = "POINTER MODE";
  $("#help").textContent = "ドラッグでつかむ · 離して投げる";
}
function fail(e) {
  console.error(e);
  stop();
  $("#help").textContent =
    e.name === "NotAllowedError"
      ? "カメラの許可を確認してください"
      : "カメラを起動できません · Chromeで再試行";
}
cam.onclick = async () => {
  if (video.srcObject) return stop();
  if (
    !tracker &&
    !confirm(
      "カメラ映像はこの端末で処理します。MediaPipeは性能と利用状況の指標をGoogleに送信します。カメラを開始しますか？",
    )
  )
    return;
  cam.disabled = true;
  cam.textContent = "準備中…";
  try {
    tracker ??= await init();
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: "user" },
      audio: false,
    });
    await video.play();
    video.hidden = false;
    cam.textContent = "カメラを停止";
    $("#help").textContent = "つまんで前後に動かす · 離して投げる";
  } catch (e) {
    fail(e);
  } finally {
    cam.disabled = false;
  }
};
function track(now) {
  if (video.hidden || video.readyState < 2 || lastVideo === video.currentTime)
    return;
  lastVideo = video.currentTime;
  const l = tracker.detectForVideo(video, now).landmarks[0];
  if (!l) {
    if (now - lastSeen > 160) {
      lost();
      $("#status").textContent = "SHOW YOUR HAND";
    }
    return;
  }
  lastSeen = now;
  const dist = (i, j) =>
    Math.hypot(
      (l[i].x - l[j].x) * video.videoWidth,
      (l[i].y - l[j].y) * video.videoHeight,
    );
  const ratio = dist(4, 8) / Math.max(1, dist(0, 9));
  const next = ratio < (pinch ? 0.48 : 0.3);
  const v = new T.Vector2(
    0.5 + (0.5 - (l[8].x + l[4].x) / 2) * 1.55,
    0.5 + ((l[8].y + l[4].y) / 2 - 0.5) * 1.55,
  ).clampScalar(0, 1);
  v.x *= area.clientWidth;
  v.y *= area.clientHeight;
  pos = pos ? pos.lerp(v, 0.58) : v;
  cursor.hidden = false;
  cursor.style.left = pos.x + "px";
  cursor.style.top = pos.y + "px";
  cursor.classList.toggle("closed", next);
  if (next && !pinch) grab(pos.x, pos.y, "hand");
  if (source === "hand") {
    if (next) {
      const z = depthAt(palmScale(l, video.videoWidth, video.videoHeight), now);
      move(pos.x, pos.y, z);
      $("#depth").hidden = false;
      $("#depth meter").value = z;
    } else release();
  }
  pinch = next;
  $("#status").textContent = source === "hand" ? "GRABBED" : "HAND TRACKING";
}
let last = 0;
const renderVR = installVR(
  renderer,
  geometries,
  scene.environment,
  () => {
    release(false);
    stop();
  },
  resize,
);
renderer.setAnimationLoop((now, frame) => {
  if (frame && renderer.xr.isPresenting) return renderVR(frame, now);
  try {
    track(now);
  } catch (e) {
    fail(e);
  }
  world.step(1 / 90, Math.min(0.05, (now - last) / 1000), 5);
  last = now;
  for (const o of objects) {
    o.mesh.position.copy(o.body.position);
    o.mesh.quaternion.copy(o.body.quaternion);
    o.shadow.position.set(o.body.position.x, -3.39, o.body.position.z);
    o.mesh.material.emissive.setHex(held === o ? 0x285e56 : 0);
  }
  renderer.render(scene, camera);
});
