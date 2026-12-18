// Regression test for:
// 1. Visiting a friend's room with balcony (roomExpanded synced & accessible via 去陽台)
// 2. First-person (第一人稱) button positioned on the left below the top bar across Room/Lobby/Play/Discuss
// 3. Free roam (自由活動) stays active while studying (讀書) or playing on phone (玩手機)
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

// --- Part A: Source-level checks for 1P button placement & social sync ---
const roomSrc = fs.readFileSync(path.join(ROOT, 'pet-room.js'), 'utf8');
const lobbySrc = fs.readFileSync(path.join(ROOT, 'pet-lobby.js'), 'utf8');
const playSrc = fs.readFileSync(path.join(ROOT, 'pet-play.js'), 'utf8');
const discussSrc = fs.readFileSync(path.join(ROOT, 'pet-discuss.js'), 'utf8');
const socialSrc = fs.readFileSync(path.join(ROOT, 'pet-social.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(ROOT, 'service-worker.js'), 'utf8');

assert.ok(
  /this\.camModeBtn = SH\.mkBtn\('第一人稱',\s*'position:absolute;left:12px;top:calc\(max\(10px,env\(safe-area-inset-top\)\) \+ 68px\)/.test(roomSrc),
  'Room camModeBtn must be on left:12px below top bar'
);
assert.ok(
  /var zbar = div\('position:absolute;left:12px;top:calc\(max\(10px,env\(safe-area-inset-top\)\) \+ 112px\)/.test(roomSrc),
  'Room zoomBar must sit below camModeBtn on the left (+112px)'
);
assert.ok(
  /tlBar\.style\.cssText = 'position:absolute;left:12px;top:calc\(max\(10px,env\(safe-area-inset-top\)\) \+ 68px\)/.test(lobbySrc) &&
  /tlBar\.appendChild\(this\.camModeBtn\)/.test(lobbySrc),
  'Lobby camModeBtn must be in left tlBar below top bar'
);
assert.ok(
  /tlBar\.style\.cssText = 'position:absolute;left:12px;top:calc\(max\(10px,env\(safe-area-inset-top\)\) \+ 68px\)/.test(playSrc) &&
  /tlBar\.appendChild\(cb\);\s*this\.camModeBtn = cb/.test(playSrc),
  'Play camModeBtn must be in left tlBar below top bar'
);
assert.ok(
  /this\.camModeBtn = this\.mkBtn\('第一人稱',\s*'position:absolute;left:12px;top:calc\(max\(10px,env\(safe-area-inset-top\)\) \+ 68px\)/.test(discussSrc),
  'DiscussRoom camModeBtn must be on left:12px below top bar'
);

assert.ok(/roomExpanded:\s*!!s\.roomExpanded/.test(socialSrc), 'pet-social.js publish must include roomExpanded');
assert.ok(/roomExpanded:\s*!!v\.roomExpanded/.test(socialSrc), 'pet-social.js buildRoomInfo must preserve roomExpanded');
assert.ok(/roomItems:/.test(socialSrc), 'pet-social.js must include roomItems');
const swMatch = swSrc.match(/ntuvm-core-v(\d+)/);
assert.ok(swMatch && Number(swMatch[1]) >= 174, 'service-worker.js CACHE_CORE should be >= v174');

// --- Part B: Runtime test using pet-room-multi.cjs harness ---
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
  // 1. Visiting a friend WITH roomExpanded: true -> balcony visible, 去陽台 works
  const h1 = ctx.createHarness();
  h1.window.PetRoom.visit({
    code: 'HOST01', name: '有陽台好友', look: { g: 'm' },
    pets: [{ id: 'hp1', name: '屋主狗', breedId: 'shiba', bcs: 5, items: { clothes: {} }, wear: '' }],
    roomExpanded: true, roomItems: {}
  });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const v1 = h1.window.PetRoom.current();
  assert.strictEqual(v1.isExpanded(), true, 'Visiting expanded host must report isExpanded() === true');
  assert.strictEqual(v1.world.balcony.visible, true, 'Visiting expanded host must show 3D balcony');
  assert.strictEqual(v1.balconyBtn.style.display, '', 'Visiting expanded host must show 去陽台 button');
  assert.strictEqual(v1.balconyBtn.textContent, '去陽台');
  const hostPetZBefore = v1.pets[0].g.position.z;
  v1.toggleBalcony();
  assert.strictEqual(v1.onBalcony(), true, 'Clicking 去陽台 in visit mode must move visitor onto balcony');
  assert.strictEqual(v1.balconyBtn.textContent, '回房間');
  assert.strictEqual(v1.pets[0].g.position.z, hostPetZBefore, 'Visitor going to balcony should not yank host pets');
  v1.toggleBalcony();
  assert.strictEqual(v1.onBalcony(), false, 'Clicking 回房間 in visit mode must return visitor indoors');
  v1.close();

  // 2. Visiting a friend WITHOUT roomExpanded -> balcony hidden, 去陽台 button hidden
  const h2 = ctx.createHarness();
  h2.window.PetRoom.visit({
    code: 'HOST02', name: '無陽台好友', look: { g: 'f' },
    pets: [{ id: 'hp2', name: '屋主貓', breedId: 'orange', bcs: 5, items: { clothes: {} }, wear: '' }],
    roomExpanded: false, roomItems: {}
  });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const v2 = h2.window.PetRoom.current();
  assert.strictEqual(v2.isExpanded(), false, 'Visiting non-expanded host must report isExpanded() === false');
  assert.strictEqual(v2.world.balcony.visible, false, 'Visiting non-expanded host must hide 3D balcony');
  assert.strictEqual(v2.balconyBtn.style.display, 'none', 'Visiting non-expanded host must hide 去陽台 button');
  v2.close();

  // 3. Own room during 讀書 (study) & 玩手機 (phone) -> 自由活動 works instead of forcing follow/deskRest!
  const h3 = ctx.createHarness();
  h3.window.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const ownRoom = h3.window.PetRoom.current();
  assert(ownRoom && ownRoom.state === 'play', 'Own room should enter play state');

  for (const kind of ['study', 'phone']) {
    ownRoom.sess = { kind, sec: { study: 0, phone: 0 }, paid: 0, run: true, last: Date.now() };
    ownRoom.setMode('desk');
    ownRoom.setPetMoveMode('roam');
    assert.strictEqual(ownRoom.petMoveMode, 'roam', `petMoveMode must be roam during ${kind}`);
    const entry = ownRoom.pets[0];
    entry.g.position.set(0, 0, 0);
    entry._roam = { x: -3.2, z: 2.5, wait: 0, moveT: 0, run: false, restDown: false };
    const deskPetX = ownRoom.world.desk.pet.x;
    const deskPetZ = ownRoom.world.desk.pet.z;
    const distToRoamBefore = Math.hypot(entry._roam.x - entry.g.position.x, entry._roam.z - entry.g.position.z);
    const distToDeskBefore = Math.hypot(deskPetX - entry.g.position.x, deskPetZ - entry.g.position.z);

    ownRoom.last = 1000;
    for (let i = 1; i <= 15; i++) ownRoom.frame(1000 + i * 50);

    const distToRoamAfter = Math.hypot(entry._roam.x - entry.g.position.x, entry._roam.z - entry.g.position.z);
    const distToDeskAfter = Math.hypot(deskPetX - entry.g.position.x, deskPetZ - entry.g.position.z);
    assert.ok(distToRoamAfter < distToRoamBefore - 0.1, `During ${kind} with 自由活動, pet must move toward roam target`);
    assert.ok(distToDeskAfter >= distToDeskBefore - 0.1, `During ${kind} with 自由活動, pet must NOT be pulled toward deskRest`);

    // Switching back to follow pulls pet toward deskRest
    ownRoom.setPetMoveMode('follow');
    assert.strictEqual(ownRoom.petMoveMode, 'follow');
    const distToDeskFollowBefore = Math.hypot(deskPetX - entry.g.position.x, deskPetZ - entry.g.position.z);
    for (let i = 16; i <= 30; i++) ownRoom.frame(1000 + i * 50);
    const distToDeskFollowAfter = Math.hypot(deskPetX - entry.g.position.x, deskPetZ - entry.g.position.z);
    assert.ok(distToDeskFollowAfter < distToDeskFollowBefore - 0.1, `During ${kind} with 跟隨主人, pet should move toward deskRest`);
  }
  ownRoom.close();

  console.log('PASS: pet-visit-balcony-1p-roam (visit balcony + 1P left layout + study/phone free roam)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
