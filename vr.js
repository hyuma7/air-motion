import * as T from "three";
import * as C from "cannon-es";

const vec = (v) => new T.Vector3().copy(v);
const quat = (q) => new T.Quaternion().copy(q);

// All physics coordinates are meters relative to the initial eye position and yaw.
export function createSpace(geometries, environment) {
  const scene = new T.Scene(),
    stage = new T.Group();
  const camera = new T.PerspectiveCamera(70, 1, 0.025, 40);
  scene.add(stage);
  scene.background = new T.Color(0x090e20);
  scene.environment = environment;
  const light = new T.DirectionalLight(0xb5eeff, 2.5);
  light.position.set(-1, 2, -2);
  stage.add(light);
  const grid = new T.GridHelper(16, 80, 0x498aaa, 0x233454);
  grid.position.y = -1.45;
  stage.add(grid);
  const stars = new T.BufferGeometry().setFromPoints(
    Array.from({ length: 1800 }, () =>
      new T.Vector3().randomDirection().multiplyScalar(6),
    ),
  );
  stage.add(
    new T.Points(stars, new T.PointsMaterial({ size: 0.012, color: 0xb6cafa })),
  );
  const world = new C.World();
  world.defaultContactMaterial.restitution = 0.64;
  const shapes = [
    [geometries.cube, 0x9966ff, -0.235, -0.12, -0.41],
    [geometries.sphere, 0xff5834, 0, -0.085, -0.46],
    [geometries.ring, 0x27eed7, 0.235, -0.12, -0.41],
    [new T.IcosahedronGeometry(1.2), 0xffb535, -0.195, 0.085, -0.54],
    [new T.OctahedronGeometry(1.36), 0x60baff, 0.195, 0.085, -0.54],
    [new T.TorusKnotGeometry(0.82, 0.24, 96, 12), 0xff64bf, 0, -0.29, -0.37],
  ];
  const items = shapes.map(([geometry, color, x, y, z], i) => {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshPhysicalMaterial({
        color,
        roughness: 0.21,
        metalness: 0.46,
        clearcoat: 1,
      }),
    );
    mesh.scale.setScalar(0.059);
    stage.add(mesh);
    const body = new C.Body({
      mass: 1,
      linearDamping: 0.55,
      angularDamping: 0.42,
    });
    if (i === 2)
      for (let n = 0; n < 16; n++) {
        const a = (n * Math.PI) / 8;
        body.addShape(
          new C.Sphere(0.02),
          new C.Vec3(0.059 * Math.cos(a), 0.059 * Math.sin(a), 0),
        );
      }
    else
      body.addShape(
        i === 0
          ? new C.Box(new C.Vec3(0.059, 0.059, 0.059))
          : new C.Sphere(0.068),
      );
    world.addBody(body);
    return {
      mesh,
      body,
      home: new T.Vector3(x, y, z),
      grip: null,
      returning: false,
    };
  });
  const hands = new Map();
  const markers = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 8),
    new T.MeshBasicMaterial({
      color: 0x8dfff0,
      transparent: true,
      opacity: 0.78,
      depthTest: false,
    }),
    64,
  );
  markers.frustumCulled = false;
  markers.renderOrder = 5;
  stage.add(markers);
  const bones = new T.BufferGeometry();
  const ends = new T.BufferAttribute(new Float32Array(2 * 24 * 2 * 3), 3);
  bones.setAttribute("position", ends);
  const skeleton = new T.LineSegments(
    bones,
    new T.LineBasicMaterial({
      color: 0x6bffe2,
      transparent: true,
      opacity: 0.75,
      depthTest: false,
    }),
  );
  skeleton.frustumCulled = false;
  skeleton.renderOrder = 4;
  stage.add(skeleton);
  let count = 0;
  const matrix = new T.Matrix4();
  function mark(p, r) {
    if (markers.count >= 64) return;
    matrix.makeScale(r, r, r).setPosition(p);
    markers.setMatrixAt(markers.count++, matrix);
  }
  let anchored = false,
    inverse = new T.Quaternion(),
    last = 0;

  const progress = new T.Mesh(
    new T.RingGeometry(0.018, 0.021, 72),
    new T.MeshBasicMaterial({
      color: 0x70f7da,
      depthTest: false,
      transparent: true,
    }),
  );
  progress.renderOrder = 6;
  scene.add(progress);
  let elapsed = 0,
    latched = false;
  function reset() {
    elapsed = 0;
    latched = false;
    progress.visible = false;

    anchored = false;
    last = 0;
    hands.clear();
    for (const item of items) {
      drop(item, false);
      item.returning = false;
      const b = item.body;
      b.position.copy(item.home);
      b.quaternion.setFromEuler(0.25, 0.35, 0.18);
      b.angularVelocity.set(0.12, 0.36, 0.09);
      b.aabbNeedsUpdate = true;
    }
  }
  function drop(item, toss) {
    const { body, grip } = item;
    body.type = C.Body.DYNAMIC;
    body.velocity.setZero();
    body.angularVelocity.setZero();
    if (toss && grip) {
      body.velocity.copy(grip.velocity);
      body.angularVelocity.copy(grip.spin);
    }
    item.grip = null;
  }
  function follow(item, p, q, dt) {
    const { body, grip: g } = item;
    const target = g.offset.clone().applyQuaternion(q).add(p);
    const rotation = q.clone().multiply(g.relative);
    const delta = rotation.clone().multiply(quat(body.quaternion).invert());
    const axis = vec(delta);
    const angle = 2 * Math.atan2(axis.length(), Math.abs(delta.w));
    g.spin
      .lerp(
        axis.normalize().multiplyScalar((Math.sign(delta.w) * angle) / dt),
        0.35,
      )
      .clampLength(0, 10);
    g.velocity
      .lerp(target.clone().sub(body.position).divideScalar(dt), 0.35)
      .clampLength(0, 3);
    body.position.copy(target);
    body.quaternion.copy(rotation);
    body.aabbNeedsUpdate = true;
  }
  function interact(key, p, q, closed, dt) {
    const previous = hands.get(key);
    hands.set(key, closed);
    const held = items.find((o) => o.grip?.key === key);
    if (held) {
      if (!closed) drop(held, true);
      else follow(held, p, q, dt);
      return;
    }
    let best = null,
      d = 0.117;
    for (const item of items) {
      const distance = p.distanceTo(item.body.position);
      if (!item.grip && distance < d) {
        best = item;
        d = distance;
      }
    }
    if (!best) return;
    best.mesh.material.emissive.setHex(0x264259);
    if (!closed || previous !== false) return;
    const inv = q.clone().invert(),
      b = best.body;
    best.grip = {
      key,
      offset: vec(b.position).sub(p).applyQuaternion(inv),
      relative: inv.multiply(quat(b.quaternion)),
      velocity: new T.Vector3(),
      spin: new T.Vector3(),
    };
    best.returning = false;
    b.type = C.Body.KINEMATIC;
    b.velocity.setZero();
    b.angularVelocity.setZero();
  }
  function local(pos) {
    return vec(pos).sub(stage.position).applyQuaternion(inverse);
  }
  function input(frame, space, key, dt) {
    let p, q, closed;
    if (key.hand) {
      const joint = (name) =>
        frame.getJointPose(key.hand.get(name), space)?.transform;
      const thumb = joint("thumb-tip"),
        index = joint("index-finger-tip"),
        wrist = joint("wrist");
      if (!thumb || !index || !wrist) return false;
      let previous;
      for (const jointSpace of key.hand.values()) {
        const pose = frame.getJointPose(jointSpace, space);
        const point = pose && local(pose.transform.position);
        if (point) {
          mark(point, 0.005);
          if (jointSpace.jointName?.endsWith("metacarpal"))
            previous = local(wrist.position);
          if (previous && count + 2 <= ends.count) {
            ends.setXYZ(count++, previous.x, previous.y, previous.z);
            ends.setXYZ(count++, point.x, point.y, point.z);
          }
        }
        previous = point;
      }
      const a = local(thumb.position),
        b = local(index.position);
      p = a.clone().lerp(b, 0.5);
      q = quat(wrist.orientation).premultiply(inverse);
      closed = a.distanceTo(b) < (hands.get(key) ? 0.039 : 0.025);
    } else {
      if (!key.gripSpace) return false;
      const pose = frame.getPose(key.gripSpace, space);
      if (!pose) return false;
      q = quat(pose.transform.orientation).premultiply(inverse);
      p = local(pose.transform.position).add(
        new T.Vector3(0, 0, -0.055).applyQuaternion(q),
      );
      closed = !!(
        key.gamepad?.buttons[0]?.pressed || key.gamepad?.buttons[1]?.pressed
      );
    }
    mark(p, closed ? 0.009 : 0.013);
    interact(key, p, q, closed, dt);
    return true;
  }

  function recenter(viewer, dt) {
    const bothClosed = hands.size === 2 && [...hands.values()].every(Boolean);
    if (!bothClosed) latched = false;
    progress.visible =
      bothClosed && !latched && !items.some((item) => item.grip);
    if (!progress.visible) {
      elapsed = 0;
      return;
    }
    elapsed += dt;
    progress.quaternion.copy(viewer.transform.orientation);
    progress.position
      .set(0, -0.07, -0.5)
      .applyQuaternion(progress.quaternion)
      .add(viewer.transform.position);
    progress.geometry.setDrawRange(0, 6 * Math.floor((72 * elapsed) / 1.2));
    if (elapsed >= 1.2) {
      reset();
      latched = true;
      markers.count = 0;
      bones.setDrawRange(0, 0);
    }
  }
  function update(frame, space, now) {
    const viewer = frame.getViewerPose(space);
    if (viewer && !anchored) {
      stage.position.copy(viewer.transform.position);
      const forward = new T.Vector3(0, 0, -1).applyQuaternion(
        viewer.transform.orientation,
      );
      stage.rotation.y = Math.atan2(-forward.x, -forward.z);
      inverse.copy(stage.quaternion).invert();
      anchored = true;
    }
    const dt = T.MathUtils.clamp((now - last) / 1000, 0.004, 0.05);
    const active =
      viewer &&
      frame.session.visibilityState === "visible" &&
      (!last || now - last < 180);
    last = now;
    markers.count = 0;
    count = 0;
    const tracked = new Set();
    for (const item of items) item.mesh.material.emissive.setHex(0);
    if (active)
      for (const key of frame.session.inputSources) {
        if (input(frame, space, key, dt)) tracked.add(key);
      }
    markers.instanceMatrix.needsUpdate = true;
    bones.setDrawRange(0, count);
    ends.needsUpdate = true;
    for (const key of hands.keys()) if (!tracked.has(key)) hands.delete(key);
    for (const item of items) {
      const { body: b, grip } = item;
      if (grip) {
        if (!tracked.has(grip.key)) drop(item, false);
        else item.mesh.material.emissive.setHex(0x246f64);
        continue;
      }
      // Spring distant or stationary thrown objects back into reach.
      const diff = item.home.clone().sub(b.position);
      if (
        diff.length() > 0.62 ||
        (diff.length() > 0.25 && b.velocity.length() < 0.13) ||
        b.position.z > -0.15
      )
        item.returning = true;
      if (item.returning) {
        if (diff.length() < 0.025 && b.velocity.length() < 0.1)
          item.returning = false;
        else
          b.force.copy(diff.multiplyScalar(13).addScaledVector(b.velocity, -6));
      }
    }
    recenter(viewer, dt);
    world.step(1 / 90, dt, 5);
    for (const { mesh, body } of items) {
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
    }
  }
  reset();
  return { scene, camera, update, reset, items };
}

export function installVR(renderer, geometries, environment, onEnter, onExit) {
  const button = document.querySelector("#vr"),
    cam = document.querySelector("#cam");
  let room;
  const xr = renderer.xr;
  xr.enabled = true;
  xr.setReferenceSpaceType("local");
  xr.addEventListener("sessionend", () => {
    room?.reset();
    button.disabled = false;
    cam.disabled = false;
    onExit();
  });
  button.onclick = async () => {
    if (cam.disabled) return;
    if (!navigator.xr) {
      document.querySelector("#help").textContent =
        "VRヘッドセットのWebXR対応ブラウザで開いてください";
      return;
    }
    button.disabled = true;
    cam.disabled = true;
    let session;
    try {
      session = await navigator.xr.requestSession("immersive-vr", {
        optionalFeatures: ["hand-tracking"],
      });
      onEnter();
      room ??= createSpace(geometries, environment);
      room.reset();
      await xr.setSession(session);
    } catch (error) {
      await session?.end().catch(() => {});
      button.disabled = false;
      cam.disabled = false;
      document.querySelector("#help").textContent =
        "VRを開始できません。ヘッドセットとブラウザのVR権限を確認してください";
    }
  };
  return (frame, now) => {
    room.update(frame, xr.getReferenceSpace(), now);
    renderer.render(room.scene, room.camera);
  };
}
