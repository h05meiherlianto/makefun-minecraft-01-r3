import * as THREE from '../vendor/three.module.js';
import { createBlockAtlas, HOTBAR } from './blocks.js';
import { World, SUNSTONE_TOTAL } from './world.js';
import { Player } from './player.js';
import { createSky } from './sky.js';
import { HUD } from './hud.js';
import { Fx } from './fx.js';
import { SoundKit } from './audio.js';

/* ------------------------------ bootstrap ------------------------------ */

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const SEED = Number.isFinite(seedParam) && seedParam !== 0 ? seedParam >>> 0 : 20261129;
const shotParam = params.get('shot');
const SHOT = ['start', 'play', 'end'].includes(shotParam) ? shotParam : null;
if (SHOT) document.body.classList.add(`shot-${SHOT}`);

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcadff0, 95, 340);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(28, 24, 40);

const atlas = createBlockAtlas();
const sky = createSky(scene, SEED);
const fx = new Fx(scene);
const sounds = new SoundKit();
const hud = new HUD(atlas.canvas);
hud.setSeed(SEED);

let world = new World(scene, SEED, atlas);
const player = new Player(world, camera);

const highlightGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
const highlightMat = new THREE.LineBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.6 });
const highlight = new THREE.LineSegments(highlightGeo, highlightMat);
highlight.visible = false;
scene.add(highlight);

const input = {
  forward: false,
  back: false,
  left: false,
  right: false,
  jump: false,
  sprint: false,
  mouseLeft: false,
  mouseRight: false,
};

const state = {
  mode: 'start',
  timer: 30,
  maxTimer: 30,
  score: 0,
  time: 0,
  falls: 0,
  waves: 0,
  placed: 0,
  mined: 0,
  selected: 1,
  shake: 0,
  mineCooldown: 0,
  placeCooldown: 0,
  hudClock: 0,
  elapsed: 0,
  shotClock: 0,
};

const carried = startingInventory();

function startingInventory() {
  const inv = {};
  for (const b of HOTBAR) inv[b.id] = 0;
  inv[1] = 48;
  inv[2] = 12;
  inv[3] = 8;
  inv[4] = 8;
  inv[5] = 4;
  inv[7] = 2;
  return inv;
}

function inventoryTotal() {
  return HOTBAR.reduce((sum, b) => sum + (carried[b.id] || 0), 0);
}

function selectedBlock() {
  return HOTBAR[state.selected - 1];
}

/* -------------------------------- input -------------------------------- */

window.addEventListener('keydown', (e) => {
  if (SHOT) return;
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.forward = true;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.back = true;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = true;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = true;
      break;
    case 'Space':
      input.jump = true;
      e.preventDefault();
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
      input.sprint = true;
      break;
    case 'KeyR':
      if (state.mode === 'playing' || state.mode === 'paused' || state.mode === 'won') restartGame();
      break;
    default:
      if (/^Digit[1-9]$/.test(e.code)) {
        selectSlot(Number(e.code.slice(5)));
      }
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.forward = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.back = false;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = false;
      break;
    case 'Space':
      input.jump = false;
      break;
    case 'ShiftLeft':
    case 'ShiftRight':
      input.sprint = false;
      break;
  }
});

window.addEventListener('blur', () => {
  input.forward = input.back = input.left = input.right = false;
  input.jump = input.sprint = input.mouseLeft = input.mouseRight = false;
});

document.addEventListener('mousemove', (e) => {
  if (SHOT || state.mode !== 'playing') return;
  if (document.pointerLockElement !== canvas) return;
  const sensitivity = 0.0023;
  player.yaw -= e.movementX * sensitivity;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - e.movementY * sensitivity));
});

canvas.addEventListener('mousedown', (e) => {
  if (SHOT) return;
  if (state.mode === 'playing' && document.pointerLockElement !== canvas) {
    requestLock();
  }
  if (state.mode !== 'playing') return;
  if (e.button === 0) {
    input.mouseLeft = true;
    state.mineCooldown = 0;
    mineBlock();
  } else if (e.button === 2) {
    input.mouseRight = true;
    state.placeCooldown = 0;
    placeBlock();
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) input.mouseLeft = false;
  if (e.button === 2) input.mouseRight = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener(
  'wheel',
  (e) => {
    if (SHOT || state.mode !== 'playing') return;
    e.preventDefault();
    const dir = e.deltaY > 0 ? 1 : -1;
    selectSlot(((state.selected - 1 + dir + HOTBAR.length) % HOTBAR.length) + 1);
  },
  { passive: false }
);

function selectSlot(id) {
  if (id < 1 || id > HOTBAR.length) return;
  state.selected = id;
  hud.setInventory(carried, state.selected);
  sounds.ensure();
  sounds.ui();
}

function requestLock() {
  if (SHOT) return;
  if (document.pointerLockElement === canvas) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (err) {
    /* pointer lock can be unavailable in embedded views; game still runs */
  }
}

document.addEventListener('pointerlockchange', () => {
  if (SHOT) return;
  if (document.pointerLockElement === canvas) {
    if (state.mode === 'paused') {
      state.mode = 'playing';
      hud.showPause(false);
    }
  } else if (state.mode === 'playing') {
    state.mode = 'paused';
    input.mouseLeft = input.mouseRight = false;
    hud.showPause(true);
  }
});

/* -------------------------------- actions ------------------------------ */

function mineBlock() {
  const hit = player.raycast();
  if (!hit) return;
  const id = world.getBlock(hit.x, hit.y, hit.z);
  if (!id) return;
  world.setBlock(hit.x, hit.y, hit.z, 0);
  carried[id] = (carried[id] || 0) + 1;
  state.mined++;
  fx.burst(new THREE.Vector3(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5), blockColor(id), 12, 1.1, 2.0);
  sounds.mine(id);
  hud.setInventory(carried, state.selected);
}

function placeBlock() {
  const hit = player.raycast();
  if (!hit) return;
  const x = hit.x + hit.nx;
  const y = hit.y + hit.ny;
  const z = hit.z + hit.nz;
  if (world.getBlock(x, y, z)) return;
  const block = selectedBlock();
  if ((carried[block.id] || 0) <= 0) {
    hud.toast(`No ${block.name} left — mine some`);
    sounds.deny();
    return;
  }
  if (player.intersectsBlock(x, y, z)) {
    hud.toast('Too close to place there');
    sounds.deny();
    return;
  }
  world.setBlock(x, y, z, block.id);
  carried[block.id]--;
  state.placed++;
  state.score += 2;
  fx.burst(new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5), block.color, 8, 0.9, 1.4);
  sounds.place();
  hud.setInventory(carried, state.selected);
}

function blockColor(id) {
  const block = HOTBAR.find((b) => b.id === id);
  return block ? block.color : '#c2d7e6';
}

function onSunstone(s) {
  state.score += 100;
  sounds.collect();
  fx.burst(s.group.position, '#ffd166', 42, 1.6, 3.0);
  hud.toast(`Sunstone secured — ${world.collected} / ${SUNSTONE_TOTAL}`, 2600);
  hud.setSun(world.collected, SUNSTONE_TOTAL);
  if (world.collected >= SUNSTONE_TOTAL) winGame();
}

function triggerCrumble() {
  const result = world.crumble();
  state.waves = result.waves;
  state.shake = 0.7;
  sounds.crumble();
  for (const d of result.debris) {
    fx.burst(new THREE.Vector3(d.x, d.y, d.z), d.color, 2, 1.3, 1.0);
  }
  world.flushDirty(10);
  hud.toast(result.removed > 0 ? `The rim gives way — ${result.removed} blocks lost` : 'The rims are spent', 2800);
}

function handleFall() {
  state.falls++;
  state.score = Math.max(0, state.score - 30);
  state.timer = Math.max(0.5, state.timer - 8);
  const safe = player.safe.clone();
  let y = world.surfaceAt(safe.x, safe.z, Math.floor(safe.y) + 4);
  if (y === null || y < -10) {
    player.spawnAt(world.spawn, player.yaw);
  } else {
    player.spawnAt(new THREE.Vector3(safe.x, y + 1.02, safe.z), player.yaw);
  }
  state.shake = 0.4;
  sounds.fall();
  hud.toast('You fell — 8 seconds lost', 2600);
}

/* ------------------------------ game flow ------------------------------ */

function resetRun(freshWorld) {
  if (freshWorld) {
    world.dispose();
    world = new World(scene, SEED, atlas);
    player.world = world;
  }
  Object.assign(carried, startingInventory());
  state.timer = state.maxTimer;
  state.score = 0;
  state.time = 0;
  state.falls = 0;
  state.waves = 0;
  state.placed = 0;
  state.mined = 0;
  state.selected = 1;
  state.shake = 0;
  state.mineCooldown = 0;
  state.placeCooldown = 0;
  player.spawnAt(world.spawn, -0.66);
  highlight.visible = false;
  hud.setInventory(carried, state.selected);
  hud.setSun(0, SUNSTONE_TOTAL);
  hud.setTimer(state.maxTimer, state.maxTimer);
  hud.setStats({ score: 0, carried: inventoryTotal(), altitude: player.pos.y });
  hud.showWin(false);
  hud.showPause(false);
  hud.showStart(false);
}

function startGame() {
  if (state.mode !== 'start') return;
  sounds.ensure();
  sounds.ui();
  resetRun(false);
  state.mode = 'playing';
  hud.showHud(true);
  requestLock();
}

function restartGame() {
  sounds.ensure();
  if (SHOT) return;
  resetRun(true);
  state.mode = 'playing';
  hud.showHud(true);
  hud.showWin(false);
  hud.showPause(false);
  requestLock();
}

function winGame() {
  if (state.mode === 'won') return;
  state.mode = 'won';
  input.mouseLeft = input.mouseRight = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  highlight.visible = false;
  hud.setWinStats({
    score: state.score,
    time: state.time,
    waves: state.waves,
    falls: state.falls,
  });
  hud.showWin(true);
  hud.showHud(false);
  sounds.win();
}

/* ------------------------- screenshot staging -------------------------- */

function hideSunstone(s) {
  if (!s || s.collected) return;
  s.collected = true;
  s.group.visible = false;
  world.collected++;
}

function preparePlayShot() {
  player.spawnAt(new THREE.Vector3(8.5, 30, -8.5), -Math.PI / 4);
  const sy = world.surfaceAt(8, -8, 26);
  if (sy !== null) player.pos.y = sy + 1.02;
  player.pitch = -0.12;
  player.yaw = -Math.PI / 4;
  player.updateCamera();

  // a bridge-in-progress pointing at Ember Reach
  const by = (world.surfaceAt(10, -10, 26) ?? 8) + 1;
  for (let i = 0; i < 6; i++) {
    world.setBlock(10 + i, by, -10 - i, 1);
    world.setBlock(9 + i, by, -10 - i, 1);
  }

  // five sunstones already secured elsewhere in the chain
  for (let i = 0; i < 5; i++) hideSunstone(world.sunstones[3 + i]);

  Object.assign(carried, startingInventory());
  carried[1] = 31;
  carried[2] = 7;
  carried[3] = 4;
  carried[4] = 3;
  carried[5] = 2;
  state.score = 620;
  state.timer = 7;
  state.placed = 14;
  state.time = 138;
  state.falls = 1;

  // mid-collapse: shear the outer band and throw the debris into the air
  const crumble = world.crumble();
  state.waves = crumble.waves;
  for (const d of crumble.debris) {
    fx.burst(new THREE.Vector3(d.x, d.y, d.z), d.color, 2, 1.3, 1.0);
  }
  hud.toast(`The rim gives way — ${crumble.removed} blocks lost`, 45000);

  hud.showHud(true);
  hud.setSun(5, SUNSTONE_TOTAL);
  hud.setTimer(state.timer, state.maxTimer);
  hud.setInventory(carried, state.selected);
  hud.setStats({ score: state.score, carried: inventoryTotal(), altitude: player.pos.y });
  world.flushDirty(9999);
}

function prepareEndShot() {
  for (const s of world.sunstones) hideSunstone(s);
  world.crumble();
  world.crumble();
  world.flushDirty(9999);
  hud.showHud(true);
  hud.setSun(12, SUNSTONE_TOTAL);
  hud.setTimer(12, state.maxTimer);
  hud.setInventory(carried, state.selected);
  hud.setStats({ score: 1460, carried: 49, altitude: 12 });
  hud.setWinStats({ score: 1460, time: 402, waves: 7, falls: 1 });
  hud.showWin(true);
}

function setupShot() {
  if (!SHOT) return;
  hud.showStart(SHOT === 'start');
  hud.showPause(false);
  hud.showWin(false);
  if (SHOT === 'start') {
    state.mode = 'shot-start';
    hud.showHud(false);
  } else if (SHOT === 'play') {
    state.mode = 'shot-play';
    preparePlayShot();
  } else {
    state.mode = 'shot-end';
    prepareEndShot();
  }
  state.shotClock = 0;
}

function shotCamera(dt) {
  state.shotClock += dt;
  const t = state.shotClock;
  if (SHOT === 'start') {
    const angle = 0.92 + Math.sin(t * 0.05) * 0.16;
    camera.position.set(Math.cos(angle) * 60, 29 + Math.sin(t * 0.12) * 1.4, Math.sin(angle) * 60);
    camera.lookAt(-7, 6.5, 0);
  } else if (SHOT === 'end') {
    const angle = 2.42 + Math.sin(t * 0.05) * 0.16;
    camera.position.set(Math.cos(angle) * 55, 30, Math.sin(angle) * 55);
    camera.lookAt(0, 6.5, 0);
  } else {
    player.updateCamera();
  }
}

let shotFrames = 0;
function markShotReady() {
  if (!SHOT) return;
  shotFrames++;
  if (shotFrames === 3) {
    setTimeout(() => {
      window.__shotReady = true;
    }, 300);
  }
}

/* -------------------------------- update ------------------------------- */

const clock = new THREE.Clock();
let hudTimer = 0;

function applyShake() {
  if (state.shake <= 0.001) return;
  const s = state.shake;
  camera.position.x += (Math.random() - 0.5) * s;
  camera.position.y += (Math.random() - 0.5) * s * 0.7;
  camera.position.z += (Math.random() - 0.5) * s;
  state.shake *= 0.9;
  if (state.shake < 0.005) state.shake = 0;
}

function updatePlaying(dt) {
  state.time += dt;
  state.timer -= dt;
  if (state.timer <= 0) {
    triggerCrumble();
    state.timer = state.maxTimer;
  }

  state.mineCooldown -= dt;
  state.placeCooldown -= dt;
  if (input.mouseLeft && state.mineCooldown <= 0) {
    mineBlock();
    state.mineCooldown = 0.22;
  }
  if (input.mouseRight && state.placeCooldown <= 0) {
    placeBlock();
    state.placeCooldown = 0.18;
  }

  const res = player.update(dt, input);
  if (res.fell) handleFall();

  world.update(dt, player.center(), onSunstone);
  world.flushDirty(5);
  sky.update(dt);
  fx.update(dt);

  const hit = player.raycast();
  if (hit) {
    highlight.visible = true;
    highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
  } else {
    highlight.visible = false;
  }

  applyShake();

  hudTimer += dt;
  if (hudTimer > 0.08) {
    hudTimer = 0;
    hud.setTimer(state.timer, state.maxTimer);
    hud.setStats({
      score: state.score,
      carried: inventoryTotal(),
      altitude: player.pos.y,
    });
    hud.setSun(world.collected, SUNSTONE_TOTAL);
  }

  if (world.collected >= SUNSTONE_TOTAL) winGame();
}

function updateWin(dt) {
  world.update(dt, new THREE.Vector3(9999, 9999, 9999), null);
  sky.update(dt);
  fx.update(dt);
  applyShake();
}

function updateMenu(dt) {
  state.elapsed += dt;
  const t = state.elapsed;
  const angle = 0.85 + t * 0.02;
  camera.position.set(Math.cos(angle) * 60, 29 + Math.sin(t * 0.3) * 0.8, Math.sin(angle) * 60);
  camera.lookAt(-7, 6.5, 0);
  world.update(dt, new THREE.Vector3(9999, 9999, 9999), null);
  world.flushDirty(4);
  sky.update(dt);
  fx.update(dt);
}

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());

  if (SHOT) {
    shotCamera(dt);
    world.update(dt, new THREE.Vector3(9999, 9999, 9999), null);
    world.flushDirty(4);
    sky.update(dt);
    fx.update(dt);
    markShotReady();
  } else if (state.mode === 'playing') {
    updatePlaying(dt);
  } else if (state.mode === 'won') {
    updateWin(dt);
  } else if (state.mode === 'start') {
    updateMenu(dt);
  }

  renderer.render(scene, camera);
}

/* ------------------------------- lifecycle ----------------------------- */

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onResize);

document.getElementById('play-btn').addEventListener('click', startGame);
document.getElementById('again-btn').addEventListener('click', () => {
  sounds.ensure();
  restartGame();
});
document.getElementById('restart-btn').addEventListener('click', () => restartGame());
document.getElementById('resume-btn').addEventListener('click', () => {
  sounds.ensure();
  if (document.pointerLockElement !== canvas) requestLock();
  state.mode = 'playing';
  hud.showPause(false);
});
document.getElementById('overlay-pause').addEventListener('click', (e) => {
  if (e.target.id === 'overlay-pause') {
    requestLock();
    state.mode = 'playing';
    hud.showPause(false);
  }
});

hud.setInventory(carried, state.selected);
hud.setSun(0, SUNSTONE_TOTAL);
hud.setTimer(state.maxTimer, state.maxTimer);

if (SHOT) {
  setupShot();
} else {
  hud.showHud(false);
  hud.showStart(true);
}

// debug / automation handle (also handy for curious players in devtools)
window.__game = {
  player,
  world,
  state,
  carried,
  seed: SEED,
  shot: SHOT,
  startGame,
  restartGame,
  triggerCrumble,
  get mode() {
    return state.mode;
  },
  get sunstones() {
    return world.collected;
  },
  get selectedBlock() {
    return selectedBlock();
  },
  get carriedTotal() {
    return inventoryTotal();
  },
};

loop();
