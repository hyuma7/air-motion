import assert from "node:assert/strict";
import * as T from "three";
import { createSpace } from "./vr.js";
const room = createSpace(
  {
    cube: new T.BoxGeometry(),
    sphere: new T.SphereGeometry(),
    ring: new T.TorusGeometry(),
  },
  null,
);
const [cube, sphere] = room.items;
const makeHand = (o) => ({
  hand: new Map(
    ["wrist", "thumb-tip", "index-finger-tip"].map((name) => [
      name,
      { name, base: o.home.clone() },
    ]),
  ),
});
const left = makeHand(cube),
  right = makeHand(sphere);
const turn = new T.Quaternion();
let gap = 0.06;
const frame = {
  session: { inputSources: [left, right], visibilityState: "visible" },
  getViewerPose: () => ({
    transform: { position: new T.Vector3(), orientation: new T.Quaternion() },
  }),
  getJointPose: ({ name, base }) => ({
    transform: {
      position: base
        .clone()
        .add(new T.Vector3(name === "thumb-tip" ? -gap / 2 : gap / 2, 0, 0)),
      orientation: turn,
    },
  }),
};
let now = 10;
const tick = () => room.update(frame, null, (now += 12));
tick();
gap = 0.01;
tick();
assert.equal(cube.grip.key, left);
assert.equal(sphere.grip.key, right);
turn.setFromAxisAngle(new T.Vector3(0, 1, 0), 0.5);
const before = new T.Quaternion().copy(cube.body.quaternion);
for (const j of left.hand.values()) j.base.z -= 0.16;
tick();
assert.ok(Math.abs(cube.mesh.position.z - cube.home.z + 0.16) < 0.001);
assert.ok(before.angleTo(cube.mesh.quaternion) > 0.49);
frame.session.inputSources = [left];
gap = 0.06;
tick();
assert.ok(cube.body.velocity.z < -0.5);
assert.equal(sphere.grip, null);
assert.equal(sphere.body.velocity.length(), 0);
for (let i = 0; i < 450; i++) tick();
assert.ok(cube.mesh.position.distanceTo(cube.home) < 0.1);
const controller = {
  gripSpace: {},
  gamepad: { buttons: [{ pressed: false }] },
};
frame.session.inputSources = [controller];
frame.getPose = () => ({
  transform: { position: sphere.home, orientation: new T.Quaternion() },
});
tick();
controller.gamepad.buttons[0].pressed = true;
tick();
assert.equal(sphere.grip.key, controller);
frame.session.visibilityState = "hidden";
tick();
assert.equal(sphere.grip, null);
console.log(
  "Passed: independent hands, depth, rotation, throw, return, controller and tracking loss",
);

room.reset();
frame.session.visibilityState = "visible";
frame.session.inputSources = [left, right];
const head = new T.Vector3();
frame.getViewerPose = () => ({
  transform: { position: head, orientation: new T.Quaternion() },
});
for (const hand of [left, right])
  for (const j of hand.hand.values()) j.base.set(0.7, 0, -0.2);
gap = 0.06;
tick();
head.x = 0.4;
gap = 0.01;
for (let i = 0; i < 75; i++) tick();
const stage = cube.mesh.parent;
assert.equal(stage.position.x, 0);
gap = 0.06;
tick();
gap = 0.01;
for (let i = 0; i < 105; i++) tick();
assert.equal(stage.position.x, 0.4);
head.x = 0.7;
for (let i = 0; i < 120; i++) tick();
assert.equal(stage.position.x, 0.4);
console.log("Passed: cancel, recenter and prevent repeated resets");
