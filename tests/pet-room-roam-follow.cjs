'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const refSrc = fs.readFileSync(path.join(__dirname, 'pet-room-multi.cjs'), 'utf8');
const helperEnd = refSrc.indexOf('(async function run()');
assert(helperEnd !== -1, 'Expected (async function run() in pet-room-multi.cjs');
const helperCode = refSrc.slice(0, helperEnd);

const ctx = {
  require, assert, fs, path, vm, __dirname, console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite,
  setTimeout, clearTimeout, setInterval, clearInterval
};
vm.createContext(ctx);
vm.runInContext(helperCode, ctx);

(async () => {
  const h = ctx.createHarness();
  h.window.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const room = h.window.PetRoom.current();
  assert(room && room.state === 'play', 'Room should enter play state');
  assert(room.petModeBtn, 'Room HUD must include petModeBtn toggle button');

  // 1. Default mode is follow
  assert.strictEqual(room.petMoveMode, 'follow', 'Default room pet move mode should be follow');
  assert.strictEqual(room.petModeBtn.textContent, '🐾 跟隨主人');
  assert.strictEqual(room.petModeBtn.getAttribute('data-pet-move-mode'), 'follow');

  // 2. Click same button -> switches to roam
  room.petModeBtn.dispatch('click');
  assert.strictEqual(room.petMoveMode, 'roam', 'Clicking button should switch to roam');
  assert.strictEqual(room.petModeBtn.textContent, '🐾 自由活動', 'Button text must update to 自由活動');
  assert.strictEqual(room.petModeBtn.getAttribute('data-pet-move-mode'), 'roam');
  assert(room.pets[0]._roam && typeof room.pets[0]._roam.x === 'number', 'Pet should get a roam target immediately');

  // Place owner at origin and give pet a far roam target -> pet moves toward roam target, NOT owner
  room.me.root.position.set(0, 0, 0);
  room.pets[0].g.position.set(0, 0, 0.5);
  room.pets[0]._roam = { x: 2.8, z: 2.2, wait: 0, moveT: 0, run: false, restDown: false };
  for (let i = 0; i < 40; i++) room.step(0.05);
  assert(room.pets[0].g.position.x > 1.2, `In roam mode, pet should move toward roam target x=2.8, got x=${room.pets[0].g.position.x}`);

  // 3. Click the SAME button again -> switches back to follow
  room.petModeBtn.dispatch('click');
  assert.strictEqual(room.petMoveMode, 'follow', 'Second click should switch back to follow');
  assert.strictEqual(room.petModeBtn.textContent, '🐾 跟隨主人', 'Button text must change back to 跟隨主人');
  assert.strictEqual(room.petModeBtn.getAttribute('data-pet-move-mode'), 'follow');

  // Move owner to (-2.5, 0, -2.0) and verify pet follows owner again
  room.me.root.position.set(-2.5, 0, -2.0);
  const startDist = Math.hypot(room.pets[0].g.position.x - (-2.5), room.pets[0].g.position.z - (-2.0));
  for (let i = 0; i < 50; i++) room.step(0.05);
  const endDist = Math.hypot(room.pets[0].g.position.x - (-2.5), room.pets[0].g.position.z - (-2.0));
  assert(endDist < startDist - 1.0, `In follow mode, pet must move closer to owner (startDist=${startDist.toFixed(2)}, endDist=${endDist.toFixed(2)})`);

  // 4. Button hides inside tank view and returns when exiting tank
  if (room.world.tanks && room.world.tanks.length) {
    room.enterTank(room.world.tanks[0]);
    assert.strictEqual(room.petModeBtn.style.display, 'none', 'petModeBtn should hide in tank view');
    room.exitTank();
    assert.strictEqual(room.petModeBtn.style.display, '', 'petModeBtn should reappear after exiting tank');
  }

  room.close();
  console.log('PASS: pet-room-roam-follow (single toggle button switches text & roam/follow behavior cleanly)');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
