import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld } from './world.js';
import { Cyrus, Enemy } from './actors.js';
import { createFX } from './fx.js';
import { Sound } from './audio.js';

/* =========================================================
   کوروش بزرگ — نبرد پاسارگاد
   بازی سه‌بعدی بلادرنگ با Three.js
========================================================= */

const $ = (sel) => document.querySelector(sel);
const fa = (n) => String(Math.round(n)).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * Math.min(1, t);
};

const canvas = $('#game');
// ?fx=low برای دستگاه‌های ضعیف یا پیش‌نمایش‌های نرم‌افزاری
const LOW_FX = new URLSearchParams(location.search).get('fx') === 'low';
// تشخیص صفحهٔ لمسی (گوشی/تبلت). صفحه‌کلید و ماوس همچنان کار می‌کنند.
const isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0;
if (isTouch) document.body.classList.add('touch');
const MAX_DPR = isTouch ? 1.5 : 1.6;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(LOW_FX ? 1 : Math.min(window.devicePixelRatio || 1, MAX_DPR));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(0, 12, 34);

// بافت رندر با ۴ نمونه برای لبه‌های نرم (MSAA) و دامنهٔ دینامیکی بالا
const hdrTarget = new THREE.WebGLRenderTarget(
  window.innerWidth, window.innerHeight,
  { type: THREE.HalfFloatType, samples: LOW_FX ? 0 : (isTouch ? 2 : 4) }
);
const composer = new EffectComposer(renderer, hdrTarget);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), LOW_FX ? 0.45 : 0.62, 0.64, 0.78);
composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------------- کیفیت تطبیقی ---------------- */
let qualityLevel = LOW_FX ? 1 : 3;
let perfTimer = 0;
let perfFrames = 0;
let bloomScale = 1;

function applyQuality(level) {
  if (level === qualityLevel) return;
  qualityLevel = level;
  if (level === 2) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.2 : 1.15));
    bloomScale = 0.85;
    const s2 = isTouch ? 1024 : 1536;
    world.sun.shadow.mapSize.set(s2, s2);
  } else if (level === 1) {
    renderer.setPixelRatio(isTouch ? 0.85 : 1);
    // روی گوشی بلوم روشن می‌ماند و فقط ضعیف‌تر و کم‌تفکیک‌تر می‌شود
    if (isTouch) bloomScale = 0.6;
    else bloom.enabled = false;
    world.sun.shadow.mapSize.set(1024, 1024);
  }
  if (world.sun.shadow.map) {
    world.sun.shadow.map.dispose();
    world.sun.shadow.map = null;
  }
  composer.setSize(window.innerWidth, window.innerHeight);
}

const world = buildWorld(scene);
// سایهٔ سبک‌تر روی صفحه‌های لمسی
if (isTouch) world.sun.shadow.mapSize.set(1024, 1024);
const player = new Cyrus();
player.root.position.set(0, 0, 10);
scene.add(player.root);

const fx = createFX(scene);
const sound = new Sound();

/* ---------------- وضعیت بازی ---------------- */
const game = {
  state: 'menu', // menu | playing | paused | victory | defeat
  hp: 100,
  maxHp: 100,
  stamina: 100,
  score: 0,
  kills: 0,
  combo: 0,
  comboTimer: 0,
  wave: 1,
  time: 0,
  sinceDamage: 99,
  invuln: 0,
  hitstop: 0,
  shake: 0,
  attackT: -1,
  attackDone: false,
  attackCd: 0,
  beaconProgress: 0,
  activeBeacon: -1,
  dashCd: 0,
  dashT: 0,
  vy: 0,
  grounded: true,
  captured: false,
  spawnTimer: 28,
  endTimer: 0,
  enemies: [],
  spawnQueue: [],
};

const keys = Object.create(null);
// ورودی لمسی: اهرم حرکت (‎-1 تا 1)، دویدن، دکمهٔ آتشدان و صف جهش
const touch = { moveX: 0, moveY: 0, sprint: false, brazier: false, jumpBuffer: 0 };
const cam = {
  yaw: 0, pitch: 0.21, dist: 7.0,
  pos: new THREE.Vector3(0, 12, 34),
  target: new THREE.Vector3(0, 1.4, 0),
  shakeVec: new THREE.Vector3(),
};
const playerFacing = { angle: Math.PI };
const moveDir = new THREE.Vector3();
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();
const clock = new THREE.Clock();

/* ---------------- متن‌های روایی ---------------- */
const NARRATION = [
  { kicker: 'آتشدان نخست', text: 'پاسارگاد بیدار شد. نخستین آتشدان، راه را روشن کرد.' },
  { kicker: 'آتشدان دوم', text: 'سپاه ماد از دشت می‌رسد؛ کوروش شمشیر نمی‌کشد، فرمان می‌دهد.' },
  { kicker: 'آتشدان سوم', text: 'آتش سوم زبانه می‌کشد؛ پرچم‌های پارس در باد می‌رقصند.' },
  { kicker: 'آتشدان چهارم', text: 'چهار آتشدان، چهار سو. دشت پاسارگاد از آنِ پارس است.' },
];

const WAVE_LINES = [
  'موج دوم — سرداری از سپاه دشمن وارد میدان شد.',
  'موج سوم — جاویدان‌ها صف بسته‌اند.',
  'موج چهارم — آخرین یورش؛ آتشدان‌ها را رها نکن.',
];

/* ---------------- رابط کاربری ---------------- */
const ui = {
  hud: $('#hud'),
  menu: $('#menu'),
  pause: $('#pause'),
  end: $('#end'),
  modal: $('#modal'),
  loading: $('#loading'),
  score: $('#score'),
  wave: $('#wave'),
  hpFill: $('#hp-fill'),
  hpText: $('#hp-text'),
  hpBar: $('#hp-fill').parentElement,
  stFill: $('#st-fill'),
  prompt: $('#prompt'),
  promptProgress: $('#prompt-progress'),
  arrow: $('#beacon-arrow'),
  arrowDist: $('#beacon-dist'),
  toast: $('#toast'),
  toastKicker: $('#toast-kicker'),
  toastText: $('#toast-text'),
  combo: $('#combo'),
  pips: [...document.querySelectorAll('.altar-pip')],
  dmgFlash: $('#damage-flash'),
  goldFlash: $('#gold-flash'),
  objectiveSub: $('#objective-sub'),
  brazierBtn: $('#btn-brazier'),
  sprintBtn: $('#btn-sprint'),
  muteBtn: $('#btn-mute'),
};

let toastTimer = 0;
function toast(kicker, text, dur = 2800) {
  ui.toastKicker.textContent = kicker;
  ui.toastText.textContent = text;
  ui.toast.classList.remove('hidden', 'fade');
  ui.toast.style.animation = 'none';
  void ui.toast.offsetWidth;
  ui.toast.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast.classList.add('fade');
  }, dur);
}

function flash(el, ms = 140, opacity = 0.85) {
  el.style.opacity = String(opacity);
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = '0'; }, ms);
}

let hudCache = '';
function updateHud() {
  ui.score.textContent = fa(game.score);
  ui.wave.textContent = fa(game.wave);
  const hpPct = clamp(game.hp / game.maxHp, 0, 1);
  ui.hpFill.style.width = `${hpPct * 100}%`;
  ui.hpText.textContent = fa(Math.ceil(game.hp));
  ui.hpBar.classList.toggle('low', hpPct < 0.3);
  ui.stFill.style.width = `${clamp(game.stamina / 100, 0, 1) * 100}%`;

  const litCount = world.altars.filter((a) => a.lit).length;
  const key = `${litCount}-${world.altars.map((a) => (a.lit ? 1 : 0)).join('')}`;
  if (key !== hudCache) {
    hudCache = key;
    ui.pips.forEach((p, i) => p.classList.toggle('lit', world.altars[i].lit));
    ui.objectiveSub.innerHTML = litCount === 4
      ? 'دشت آزاد شد'
      : isTouch
        ? `نزدیک آتشدان، دکمهٔ <b>آتشدان</b> را نگه دار — ${fa(litCount)} از ۴`
        : `هر آتشدان را با نگه‌داشتن <b>E</b> روشن کن — ${fa(litCount)} از ۴`;
  }
}

/* ---------------- ورودی ---------------- */
let locked = false;
let suppressUnlock = false;

function requestLock() {
  if (isTouch) return;
  if (document.pointerLockElement !== canvas) {
    const p = canvas.requestPointerLock?.();
    if (p && p.catch) p.catch(() => {});
  }
}

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  if (!locked && game.state === 'playing' && !suppressUnlock) {
    setPaused(true);
  }
});

let lastTouchAt = -1e9;
document.addEventListener('mousemove', (e) => {
  if (game.state !== 'playing') return;
  if (performance.now() - lastTouchAt < 700) return;
  // حتی بدون قفل نشانگر (مثلاً داخل iframe) چرخش با حرکت ماوس کار می‌کند
  const k = locked ? 1 : 0.85;
  const mx = e.movementX || 0;
  const my = e.movementY || 0;
  if (!mx && !my) return;
  cam.yaw -= mx * 0.0025 * k;
  cam.pitch = clamp(cam.pitch + my * 0.0019 * k, -0.12, 0.92);
});

canvas.addEventListener('mousedown', (e) => {
  if (game.state !== 'playing') return;
  if (performance.now() - lastTouchAt < 700) return;
  if (!locked) requestLock();
  if (e.button === 0) tryAttack();
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------------- چرخش دوربین با کشیدن انگشت روی صفحه ---------------- */
let lookId = null, lookX = 0, lookY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || game.state !== 'playing' || lookId !== null) return;
  lastTouchAt = performance.now();
  lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
  canvas.setPointerCapture?.(e.pointerId);
  e.preventDefault();
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookId) return;
  if (game.state !== 'playing') { lookId = null; return; }
  const dx = e.clientX - lookX, dy = e.clientY - lookY;
  lookX = e.clientX; lookY = e.clientY;
  cam.yaw -= dx * 0.0046;
  cam.pitch = clamp(cam.pitch + dy * 0.0036, -0.12, 0.92);
  e.preventDefault();
});
const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
canvas.addEventListener('pointerup', endLook);
canvas.addEventListener('pointercancel', endLook);

/* ---------------- اهرم حرکت ---------------- */
const joyZone = $('#joy-zone');
const joyBase = $('#joy-base');
const joyKnob = $('#joy-knob');
const JOY_R = 44;
let joyId = null, joyCX = 0, joyCY = 0;

function homeJoystick() {
  if (!joyZone || !joyBase) return;
  const h = joyZone.clientHeight || 300;
  joyKnob.style.transform = '';
  joyBase.style.left = '76px';
  joyBase.style.top = `${Math.max(72, h - 80)}px`;
}
function resetTouchInput() {
  touch.moveX = 0; touch.moveY = 0; touch.jumpBuffer = 0;
  touch.brazier = false; touch.sprint = false;
  joyId = null; lookId = null;
  joyZone?.classList.remove('active');
  ui.sprintBtn?.classList.remove('active');
  homeJoystick();
}
if (joyZone) {
  const joyRect = () => joyZone.getBoundingClientRect();
  const paintJoy = () => {
    joyBase.style.left = `${joyCX}px`;
    joyBase.style.top = `${joyCY}px`;
    joyKnob.style.transform = `translate(${touch.moveX * JOY_R}px, ${-touch.moveY * JOY_R}px)`;
  };
  joyZone.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing' || joyId !== null) return;
    e.preventDefault();
    lastTouchAt = performance.now();
    joyId = e.pointerId;
    const r = joyRect();
    joyCX = clamp(e.clientX - r.left, 64, Math.max(64, r.width - 16));
    joyCY = clamp(e.clientY - r.top, 64, Math.max(64, r.height - 64));
    joyZone.classList.add('active');
    joyZone.setPointerCapture?.(e.pointerId);
    paintJoy();
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyId) return;
    e.preventDefault();
    const r = joyRect();
    let dx = e.clientX - (r.left + joyCX);
    let dy = e.clientY - (r.top + joyCY);
    const len = Math.hypot(dx, dy);
    if (len > JOY_R) { dx *= JOY_R / len; dy *= JOY_R / len; }
    const dead = 4;
    touch.moveX = Math.abs(dx) < dead ? 0 : dx / JOY_R;
    touch.moveY = Math.abs(dy) < dead ? 0 : -dy / JOY_R;
    paintJoy();
  });
  const endJoy = (e) => {
    if (e.pointerId !== joyId) return;
    joyId = null; touch.moveX = 0; touch.moveY = 0;
    joyZone.classList.remove('active');
    homeJoystick();
  };
  joyZone.addEventListener('pointerup', endJoy);
  joyZone.addEventListener('pointercancel', endJoy);
  joyZone.addEventListener('lostpointercapture', endJoy);
}

/* ---------------- دکمه‌های لمسی ---------------- */
function bindTouchButton(el, onDown, onUp) {
  if (!el) return;
  el.addEventListener('pointerdown', (e) => {
    if (game.state !== 'playing') return;
    e.preventDefault(); e.stopPropagation();
    lastTouchAt = performance.now();
    el.classList.add('pressed');
    el.setPointerCapture?.(e.pointerId);
    onDown?.(e);
  });
  const up = (e) => {
    if (!el.classList.contains('pressed')) return;
    el.classList.remove('pressed');
    onUp?.(e);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
bindTouchButton($('#btn-attack'), () => tryAttack());
bindTouchButton($('#btn-jump'), () => { touch.jumpBuffer = 0.18; });
bindTouchButton($('#btn-sprint'), () => {
  touch.sprint = !touch.sprint;
  ui.sprintBtn.classList.toggle('active', touch.sprint);
});
bindTouchButton($('#btn-brazier'), () => { touch.brazier = true; }, () => { touch.brazier = false; });
$('#btn-pause-touch')?.addEventListener('click', (e) => {
  e.preventDefault();
  if (game.state === 'playing') setPaused(true);
});

// جلوگیری از اسکرول، زوم و منوی مرورگر روی صفحهٔ بازی (منو و مودال‌ها خودشان اسکرول می‌شوند)
document.addEventListener('touchmove', (e) => {
  if (!e.cancelable) return;
  if (e.target.closest && e.target.closest('.screen, .modal-card, button')) return;
  e.preventDefault();
}, { passive: false });
document.addEventListener('touchstart', (e) => {
  lastTouchAt = performance.now();
  if (!e.cancelable) return;
  if (e.target.closest && e.target.closest('.screen, .modal-card, button')) return;
  e.preventDefault();
}, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Escape') {
    if (game.state === 'playing') setPaused(true);
    else if (game.state === 'paused') setPaused(false);
  }
  if (e.code === 'Enter' && game.state === 'menu') startGame();
  if (e.code === 'KeyM') sound.setMuted(!sound.muted);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});

/* ---------------- دوربین ---------------- */
function updateCamera(dt, instant = false) {
  const targetY = 1.45 + player.root.position.y;
  cam.target.lerp(tmp.set(player.root.position.x, targetY, player.root.position.z), instant ? 1 : 1 - Math.exp(-dt * 9));

  const cp = Math.cos(cam.pitch);
  tmp2.set(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch) + 0.12, Math.cos(cam.yaw) * cp).normalize();

  const desired = tmp.copy(cam.target).addScaledVector(tmp2, cam.dist);
  desired.y = Math.max(desired.y, 0.8);

  if (instant) cam.pos.copy(desired);
  else cam.pos.lerp(desired, 1 - Math.exp(-dt * 7.5));

  game.shake = Math.max(0, game.shake - dt * 2.6);
  const sk = game.shake * game.shake;
  cam.shakeVec.set(
    (Math.random() - 0.5) * sk * 0.9,
    (Math.random() - 0.5) * sk * 0.7,
    (Math.random() - 0.5) * sk * 0.5
  );

  camera.position.copy(cam.pos).add(cam.shakeVec);
  camera.lookAt(cam.target);
}

/* ---------------- حالت منو: چرخش آرام ---------------- */
function updateMenuCamera(dt, t) {
  const a = t * 0.055 + 0.6;
  cam.pos.set(Math.sin(a) * 33, 11 + Math.sin(t * 0.22) * 1.6, Math.cos(a) * 33);
  camera.position.copy(cam.pos);
  camera.lookAt(0, 4.2, 0);
  cam.target.set(0, 4.2, 0);
}
/* =========================================================
   منطق بازی
========================================================= */

function setState(next) {
  game.state = next;
  document.body.classList.toggle('is-playing', next === 'playing');
  ui.menu.classList.toggle('hidden', next !== 'menu');
  ui.pause.classList.toggle('hidden', next !== 'paused');
  ui.end.classList.toggle('hidden', next !== 'victory' && next !== 'defeat');
  ui.hud.classList.toggle('hidden', next === 'menu' || next === 'victory' || next === 'defeat');
}

function resetGame() {
  game.enemies.forEach((e) => scene.remove(e.root));
  game.enemies = [];
  game.spawnQueue = [];
  Object.assign(game, {
    hp: 100, stamina: 100, score: 0, kills: 0, combo: 0, comboTimer: 0,
    wave: 1, time: 0, sinceDamage: 99, hitstop: 0, shake: 0,
    attackT: -1, attackDone: false, attackCd: 0,
    beaconProgress: 0, activeBeacon: -1, dashCd: 0, dashT: 0, vy: 0,
    grounded: true, captured: false, spawnTimer: 28, endTimer: 0, invuln: 0,
  });
  player.root.position.set(0, 0, 10);
  player.root.rotation.set(0, 0, 0);
  playerFacing.angle = Math.PI;
  cam.yaw = 0;
  cam.pitch = 0.24;
  cam.dist = 7.0;
  world.altars.forEach((a) => { a.lit = false; a.litAmount = 0; });
  ui.pips.forEach((p) => p.classList.remove('lit'));
  ui.prompt.classList.add('hidden');
  ui.arrow.classList.add('hidden');
  ui.brazierBtn?.classList.add('hidden');
  resetTouchInput();
  spawnWave(1, true);
  updateHud();
}

function startGame() {
  sound.init();
  sound.ui();
  resetGame();
  setState('playing');
  suppressUnlock = false;
  requestLock();
  updateCamera(0.016, true);
  toast('پاسارگاد — ۵۵۰ پیش از میلاد', 'چهار آتشدان خاموش است؛ آن‌ها را روشن کن.', 4400);
  sound.wave();
}

function setPaused(p) {
  if (p && game.state === 'playing') {
    for (const k in keys) keys[k] = false;
    resetTouchInput();
    setState('paused');
    ui.prompt.classList.add('hidden');
    suppressUnlock = true;
    document.exitPointerLock?.();
    sound.ui();
  } else if (!p && game.state === 'paused') {
    setState('playing');
    suppressUnlock = false;
    requestLock();
    sound.init();
  }
}

function quitToMenu() {
  game.enemies.forEach((e) => scene.remove(e.root));
  game.enemies = [];
  game.spawnQueue = [];
  world.altars.forEach((a) => { a.lit = false; a.litAmount = 0; });
  document.exitPointerLock?.();
  setState('menu');
}

/* ---------------- موج‌ها ---------------- */
function waveComposition(n) {
  const list = [];
  if (n === 1) list.push('soldier', 'soldier', 'soldier');
  else if (n === 2) list.push('soldier', 'soldier', 'soldier', 'guard', 'captain');
  else if (n === 3) list.push('soldier', 'soldier', 'guard', 'guard', 'soldier', 'captain');
  else list.push('soldier', 'soldier', 'soldier', 'guard', 'guard', 'soldier', 'captain', 'captain');
  return list;
}

function spawnWave(n, immediate = false, announce = true) {
  game.wave = n;
  const comp = waveComposition(n);
  comp.forEach((type, i) => {
    game.spawnQueue.push({ type, delay: (immediate ? 0.35 : 0.6) + i * 0.55 });
  });
  if (!immediate && announce) {
    toast('موج', WAVE_LINES[Math.min(WAVE_LINES.length - 1, n - 2)] || 'دشمن از هر سو می‌رسد.', 3000);
    sound.wave();
  } else if (!immediate) {
    sound.wave();
  }
}

function spawnEnemy(type) {
  let angle = Math.random() * Math.PI * 2;
  let r = 15 + Math.random() * 6;
  for (let tries = 0; tries < 6; tries++) {
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    if (Math.hypot(x - player.root.position.x, z - player.root.position.z) > 9) break;
    angle = Math.random() * Math.PI * 2;
    r = 15 + Math.random() * 6;
  }
  const pos = new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r);
  const e = new Enemy(type, pos);
  scene.add(e.root);
  game.enemies.push(e);
  fx.burst(tmp.set(pos.x, 0.25, pos.z), {
    color: 0xd9b58c, count: 18, speed: 2.4, up: 1.2, size: 0.07, life: 0.9, gravity: 4,
  });
  fx.ring(tmp.set(pos.x, 0.05, pos.z), 0xd9b58c, 3.6, 0.75);
}

function updateSpawns(dt) {
  for (let i = game.spawnQueue.length - 1; i >= 0; i--) {
    const q = game.spawnQueue[i];
    q.delay -= dt;
    if (q.delay <= 0) {
      game.spawnQueue.splice(i, 1);
      if (game.enemies.filter((e) => !e.dead).length < 16) spawnEnemy(q.type);
    }
  }
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    game.spawnTimer = 24;
    const lit = world.altars.filter((a) => a.lit).length;
    const extra = lit >= 3 ? ['guard', 'captain'] : ['soldier', 'soldier'];
    extra.forEach((t, i) => game.spawnQueue.push({ type: t, delay: 0.6 + i * 0.7 }));
  }
}

/* ---------------- شمشیر ---------------- */
function tryAttack() {
  if (game.state !== 'playing' || game.attackCd > 0 || game.attackT >= 0) return;
  if (game.stamina < 10) return;
  game.attackT = 0;
  game.attackDone = false;
  game.attackCd = 0.5;
  game.stamina -= 10;
  sound.swing();
  tmp.set(player.root.position.x, player.root.position.y + 1.15, player.root.position.z);
  fx.slash(tmp, playerFacing.angle, Math.random() > 0.5 ? 1 : -1);
}

function resolveAttack() {
  const origin = player.root.position;
  let hits = 0;
  for (const e of game.enemies) {
    if (e.dead) continue;
    const dx = e.root.position.x - origin.x;
    const dz = e.root.position.z - origin.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 3.25 + e.radius) continue;
    let diff = Math.atan2(dx, dz) - playerFacing.angle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > 1.2) continue;

    const dmg = 34 + Math.min(20, game.combo * 2.2);
    const dir = new THREE.Vector3(dx, 0, dz).normalize();
    const died = e.hurt(dmg, dir);
    hits++;
    tmp.set(e.root.position.x, e.root.position.y + 1.15, e.root.position.z);
    fx.burst(tmp, { color: 0xffd48a, count: 18, speed: 4.4, up: 1.6, size: 0.07, life: 0.55, gravity: 9 });
    fx.burst(tmp, { color: 0xff7a3a, count: 8, speed: 2.4, up: 1, size: 0.05, life: 0.4, gravity: 5 });
    if (died) onEnemyDeath(e);
  }

  if (hits > 0) {
    game.hitstop = 0.055;
    game.shake = Math.min(1.1, game.shake + 0.3);
    game.combo += hits;
    game.comboTimer = 3.2;
    game.score += 18 * hits * Math.max(1, game.combo);
    sound.hit();
    showCombo();
  }
}

function onEnemyDeath(e) {
  game.kills++;
  const base = e.type === 'captain' ? 320 : e.type === 'guard' ? 150 : 100;
  game.score += Math.round(base * (1 + Math.min(1.5, game.combo * 0.08)));
  tmp.set(e.root.position.x, e.root.position.y + 1.1, e.root.position.z);
  fx.burst(tmp, { color: 0xffb45c, count: 34, speed: 5.2, up: 2.6, size: 0.085, life: 1.1, gravity: 8 });
  fx.burst(tmp, { color: 0x9d3030, count: 12, speed: 3, up: 1.2, size: 0.06, life: 0.7, gravity: 12 });
  sound.death();
  if (e.type === 'captain') {
    game.hp = Math.min(game.maxHp, game.hp + 14);
    flash(ui.goldFlash, 180, 0.32);
    toast('سردار شکست خورد', 'نفس تازه‌ای در سینه؛ جان بازیابی شد.', 1800);
  }
}

function showCombo() {
  ui.combo.textContent = `×${fa(game.combo)}`;
  ui.combo.classList.remove('hidden');
  ui.combo.style.animation = 'none';
  void ui.combo.offsetWidth;
  ui.combo.style.animation = '';
  clearTimeout(ui.combo._t);
  ui.combo._t = setTimeout(() => ui.combo.classList.add('hidden'), 780);
}

/* ---------------- آسیب به بازیکن ---------------- */
function damagePlayer(amount) {
  if (game.state !== 'playing' || game.invuln > 0 || game.dashT > 0) return;
  game.hp -= amount;
  game.invuln = 0.55;
  game.sinceDamage = 0;
  game.combo = 0;
  game.comboTimer = 0;
  game.shake = Math.min(1.2, game.shake + 0.5);
  flash(ui.dmgFlash, 200, 0.9);
  sound.hurt();
  if (game.hp <= 0) {
    game.hp = 0;
    updateHud();
    endGame(false);
  }
}

/* ---------------- حرکت بازیکن ---------------- */
function updatePlayer(dt) {
  const yaw = cam.yaw;
  const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
  const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);

  const f = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + touch.moveY, -1, 1);
  const s = clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.moveX, -1, 1);

  moveDir.set(fwdX * f + rightX * s, 0, fwdZ * f + rightZ * s);
  let inputLen = moveDir.length();
  if (inputLen > 1) { moveDir.multiplyScalar(1 / inputLen); inputLen = 1; }

  const wantSprint = (keys.ShiftLeft || keys.ShiftRight || touch.sprint) && inputLen > 0 && game.stamina > 1;
  let speed = wantSprint ? 8.7 : 5.4;
  if (wantSprint) game.stamina = Math.max(0, game.stamina - 22 * dt);
  else game.stamina = Math.min(100, game.stamina + 16 * dt);

  // جهش/داش
  game.dashCd = Math.max(0, game.dashCd - dt);
  touch.jumpBuffer = Math.max(0, touch.jumpBuffer - dt);
  if ((keys.Space || touch.jumpBuffer > 0) && game.grounded && game.dashCd <= 0 && game.stamina > 18) {
    touch.jumpBuffer = 0;
    game.dashCd = 0.95;
    game.dashT = 0.24;
    game.vy = 6.2;
    game.grounded = false;
    game.stamina -= 20;
    if (inputLen < 0.01) moveDir.set(Math.sin(playerFacing.angle), 0, Math.cos(playerFacing.angle));
    sound.dash();
    tmp.set(player.root.position.x, 0.06, player.root.position.z);
    fx.ring(tmp, 0xffd9a0, 3.2, 0.6);
  }

  if (game.dashT > 0) {
    game.dashT -= dt;
    speed = 13.5;
  }

  if (inputLen > 0.001) {
    player.root.position.x += moveDir.x * speed * dt;
    player.root.position.z += moveDir.z * speed * dt;
    const targetAngle = Math.atan2(moveDir.x, moveDir.z);
    playerFacing.angle = lerpAngle(playerFacing.angle, targetAngle, dt * (game.dashT > 0 ? 16 : 10));
  }
  player.root.rotation.y = playerFacing.angle;

  // گرانش
  if (!game.grounded) {
    game.vy -= 19 * dt;
    player.root.position.y += game.vy * dt;
    if (player.root.position.y <= 0) {
      player.root.position.y = 0;
      game.vy = 0;
      game.grounded = true;
      if (game.dashT > 0) game.dashT = 0;
      tmp.set(player.root.position.x, 0.05, player.root.position.z);
      fx.burst(tmp, { color: 0xd9b58c, count: 8, speed: 2, up: 0.6, size: 0.06, life: 0.5, gravity: 4 });
    }
  }

  // مرز میدان
  const r = Math.hypot(player.root.position.x, player.root.position.z);
  if (r > 24.4) {
    player.root.position.x *= 24.4 / r;
    player.root.position.z *= 24.4 / r;
  }

  // برخورد با ستون‌ها
  for (const c of world.colliders) {
    const dx = player.root.position.x - c.x;
    const dz = player.root.position.z - c.z;
    const d = Math.hypot(dx, dz);
    const min = c.r + 0.5;
    if (d < min && d > 0.0001) {
      player.root.position.x = c.x + (dx / d) * min;
      player.root.position.z = c.z + (dz / d) * min;
    }
  }

  // حملات
  game.attackCd = Math.max(0, game.attackCd - dt);
  if (game.attackT >= 0) {
    game.attackT += dt;
    if (!game.attackDone && game.attackT >= 0.26) {
      game.attackDone = true;
      resolveAttack();
    }
    if (game.attackT > 0.92) game.attackT = -1;
  }

  game.invuln = Math.max(0, game.invuln - dt);
  game.sinceDamage += dt;
  if (game.sinceDamage > 6 && game.hp < game.maxHp) {
    game.hp = Math.min(game.maxHp, game.hp + 4.5 * dt);
  }

  player.update(dt, {
    moving: inputLen > 0.001,
    speed: speed,
    attackT: game.attackT,
    elapsed: game.time,
  });

}

/* ---------------- دشمنان ---------------- */
function updateEnemies(dt) {
  const playerPos = player.root.position;
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const e = game.enemies[i];
    e.update(dt, { playerPos, others: game.enemies });

    if (e.struck && !e.dead) {
      const d = Math.hypot(e.root.position.x - playerPos.x, e.root.position.z - playerPos.z);
      if (d < e.cfg.range * 1.6) {
        damagePlayer(e.cfg.dmg);
        tmp.set(playerPos.x, 1.1, playerPos.z);
        fx.burst(tmp, { color: 0xff6a4a, count: 12, speed: 3.2, up: 1.4, size: 0.06, life: 0.5, gravity: 8 });
      }
    }

    if (e.remove) {
      scene.remove(e.root);
      game.enemies.splice(i, 1);
    }
  }
}

/* ---------------- آتشدان‌ها ---------------- */
function updateBeacons(dt) {
  let nearest = -1;
  let best = Infinity;
  world.altars.forEach((a, i) => {
    if (a.lit) return;
    const d = Math.hypot(a.position.x - player.root.position.x, a.position.z - player.root.position.z);
    if (d < best) { best = d; nearest = i; }
  });

  const nearAltar = nearest >= 0 && best < 4.8;
  ui.brazierBtn?.classList.toggle('hidden', !nearAltar);
  if (nearAltar) {
    game.activeBeacon = nearest;
    ui.prompt.classList.remove('hidden');
    if (keys.KeyE || touch.brazier) {
      game.beaconProgress += dt / 2.35;
      if (Math.random() < dt * 10) {
        const a = world.altars[nearest];
        fx.burst(tmp.set(a.position.x + (Math.random() - 0.5), 2.5, a.position.z + (Math.random() - 0.5)), {
          color: 0xffb45c, count: 3, speed: 1.6, up: 2.4, size: 0.05, life: 1.1, gravity: -1.2,
        });
      }
      if (game.beaconProgress >= 1) {
        game.beaconProgress = 0;
        lightBeacon(nearest);
      }
    } else {
      game.beaconProgress = Math.max(0, game.beaconProgress - dt * 1.1);
    }
    ui.promptProgress.parentElement.style.setProperty('--p', `${game.beaconProgress * 360}deg`);
  } else {
    game.activeBeacon = -1;
    touch.brazier = false;
    ui.prompt.classList.add('hidden');
    game.beaconProgress = Math.max(0, game.beaconProgress - dt * 1.6);
  }
}

function lightBeacon(index) {
  const a = world.altars[index];
  world.setLit(index);
  const pos = tmp.set(a.position.x, 0.06, a.position.z);
  fx.ring(pos, 0xffc070, 14, 1.4);
  fx.ring(pos, 0xffe0a2, 8, 1.0);
  fx.burst(tmp.set(a.position.x, 2.5, a.position.z), {
    color: 0xffb45c, count: 60, speed: 6, up: 5, size: 0.1, life: 1.6, gravity: 3, jitter: 1.6,
  });
  flash(ui.goldFlash, 260, 0.55);
  sound.lit();

  const litCount = world.altars.filter((x) => x.lit).length;
  game.score += 500;
  updateHud();

  if (litCount >= 4) {
    game.captured = true;
    game.endTimer = 2.4;
    toast('چهار آتشدان', 'دشت پاسارگاد روشن شد.', 2600);
  } else {
    const n = NARRATION[index] || NARRATION[0];
    toast(n.kicker, n.text, 3200);
    spawnWave(Math.min(4, litCount + 1), false, false);
  }
}

/* ---------------- نشانگر جهت آتشدان ---------------- */
function updateArrow() {
  if (game.state !== 'playing' || game.captured) { ui.arrow.classList.add('hidden'); return; }
  let best = Infinity;
  let target = null;
  world.altars.forEach((a) => {
    if (a.lit) return;
    const d = Math.hypot(a.position.x - player.root.position.x, a.position.z - player.root.position.z);
    if (d < best) { best = d; target = a; }
  });
  if (!target || best < 5.5) { ui.arrow.classList.add('hidden'); return; }

  tmp.set(target.position.x, 3.1, target.position.z).project(camera);
  const W = window.innerWidth, H = window.innerHeight;
  let x = (tmp.x * 0.5 + 0.5) * W;
  let y = (-tmp.y * 0.5 + 0.5) * H;
  if (tmp.z > 1) { x = W - x; y = H - y; }
  const mx = 58, my = 82;
  const cx = W / 2, cy = H / 2;
  const clampedX = clamp(x, mx, W - mx);
  const clampedY = clamp(y, my, H - my);
  const off = Math.abs(clampedX - x) > 1 || Math.abs(clampedY - y) > 1;
  if (off) { x = clampedX; y = clampedY; }
  const ang = Math.atan2(y - cy, x - cx) + Math.PI / 2;
  ui.arrow.style.transform = `translate(${x - cx}px, ${y - cy}px) rotate(${ang}rad)`;
  ui.arrow.classList.remove('hidden');
  ui.arrowDist.textContent = `${fa(best)} متر`;
  ui.arrowDist.style.transform = `translateX(-50%) rotate(${-ang}rad)`;
}

/* ---------------- پایان ---------------- */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${fa(m)}:${String(Math.floor(s)).padStart(2, '0').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])}`;
}

function endGame(win) {
  if (game.state === 'victory' || game.state === 'defeat') return;
  game.state = win ? 'victory' : 'defeat';
  suppressUnlock = true;
  document.exitPointerLock?.();
  ui.hud.classList.add('hidden');
  ui.prompt.classList.add('hidden');
  ui.arrow.classList.add('hidden');
  ui.end.classList.remove('hidden');

  const lit = world.altars.filter((a) => a.lit).length;
  $('#end-badge').textContent = win ? 'پیروزی' : 'شکست';
  $('#end-badge').classList.toggle('fail', !win);
  $('#end-title').textContent = win ? 'پاسارگاد آزاد شد' : 'آتش‌ها خاموش ماندند';
  $('#end-sub').textContent = win ? 'چهار آتشدان می‌سوزند' : 'دشت در تاریکی فرو رفت';
  $('#end-quote').innerHTML = win
    ? '«من کوروش، شاه جهان، شاه بزرگ، شاه توانا، شاه بابل، شاه سرزمین سومر و اکد، شاه چهار گوشهٔ جهان...»<cite>استوانهٔ کوروش — بابل، ۵۳۹ پیش از میلاد</cite>'
    : '«هر سپاهی که در پاسارگاد زمین بخورد، دوباره از خاک برمی‌خیزد.»<cite>روایت پاسارگاد</cite>';
  $('#end-stats').innerHTML = `
    <div class="stat"><b>${fa(game.score)}</b><span>امتیاز</span></div>
    <div class="stat"><b>${fa(game.kills)}</b><span>کشته</span></div>
    <div class="stat"><b>${fa(lit)} / ۴</b><span>آتشدان</span></div>
    <div class="stat"><b>${formatTime(game.time)}</b><span>زمان</span></div>
  `;

  if (win) {
    sound.victory();
    flash(ui.goldFlash, 600, 0.7);
    world.altars.forEach((a) => {
      fx.burst(tmp.set(a.position.x, 3, a.position.z), {
        color: 0xffd08a, count: 40, speed: 5, up: 6, size: 0.1, life: 2, gravity: 2,
      });
    });
  } else {
    sound.defeat();
  }
}

/* ---------------- مودال‌ها ---------------- */
const HELP_GOAL = isTouch
  ? 'چهار آتشدان مقدس را روشن کن. برای هر آتشدان باید نزدیک آن بایستی و دکمهٔ <b>آتشدان</b> را نگه داری تا شعله بالا بگیرد. با روشن شدن هر آتشدان، موج تازه‌ای از دشمن می‌رسد.'
  : 'چهار آتشدان مقدس را روشن کن. برای هر آتشدان باید نزدیک آن بایستی و کلید <span class="kbd">E</span> را نگه داری تا شعله بالا بگیرد. با روشن شدن هر آتشدان، موج تازه‌ای از دشمن می‌رسد.';

const HELP_CONTROLS = isTouch
  ? `
      <ul>
        <li><b>اهرم سمت چپ</b> — حرکت (هر جای نیمهٔ چپ پایین صفحه بگذاری، همان‌جا ظاهر می‌شود)</li>
        <li><b>کشیدن انگشت روی صفحه</b> — چرخش دوربین</li>
        <li><b>شمشیر</b> — ضربهٔ شمشیر</li>
        <li><b>دویدن</b> — دویدن؛ روشن و خاموش می‌شود (توان مصرف می‌کند)</li>
        <li><b>جهش</b> — جهش رو به جلو با لحظه‌ای آسیب‌ناپذیری</li>
        <li><b>آتشدان</b> — وقتی نزدیک آتشدان باشی ظاهر می‌شود؛ نگه دار تا شعله بالا بگیرد</li>
        <li><b>توقف</b> (بالای صفحه) — توقف بازی · در منوی توقف: قطع یا وصل کردن صدا</li>
      </ul>`
  : `
      <ul>
        <li><b>W A S D</b> — حرکت (نسبت به دوربین)</li>
        <li><b>ماوس</b> — چرخش دوربین</li>
        <li><b>کلیک چپ</b> — ضربهٔ شمشیر</li>
        <li><b>Shift</b> — دویدن (توان مصرف می‌کند)</li>
        <li><b>Space</b> — جهش رو به جلو با لحظه‌ای آسیب‌ناپذیری</li>
        <li><b>E</b> — روشن کردن آتشدان</li>
        <li><b>Esc</b> — توقف بازی · <b>M</b> — قطع صدا</li>
      </ul>`;

const MODALS = {
  help: {
    title: 'راهنمای فرماندهی',
    kicker: 'چگونه پاسارگاد را آزاد کنیم',
    body: `
      <h3>هدف</h3>
      <p>${HELP_GOAL}</p>
      <h3>کنترل‌ها</h3>
      ${HELP_CONTROLS}
      <h3>نکته‌های نبرد</h3>
      <ul>
        <li>ضربه‌های پشت‌سرهم، ضریب امتیاز را بالا می‌برد؛ اما با دریافت آسیب صفر می‌شود.</li>
        <li>هنگام جهش، آسیب نمی‌بینی؛ از آن برای عبور از حلقهٔ محاصره استفاده کن.</li>
        <li>سرداران سپر سنگین دارند؛ چند ضربه می‌خواهند و با شکستشان جان بازیابی می‌کنی.</li>
        <li>فلش طلایی روی صفحه، جهت نزدیک‌ترین آتشدان خاموش را نشان می‌دهد.</li>
      </ul>
    `,
  },
  about: {
    title: 'دربارهٔ کوروش',
    kicker: 'تاریخ، الهام، افسانه',
    body: `
      <p><b>کوروش دوم</b> (حدود ۵۹۰ تا ۵۳۰ پیش از میلاد) بنیان‌گذار شاهنشاهی هخامنشی است؛ نخستین ابرقدرت تاریخ که از دریای اژه تا رود سند گسترده بود.</p>
      <h3>گاه‌شمار کوتاه</h3>
      <ul>
        <li><b>۵۵۰ پ.م</b> — پیروزی بر آستیاگ و پیوند پارس و ماد</li>
        <li><b>۵۴۶ پ.م</b> — فتح لیدی و شهر سارد</li>
        <li><b>۵۳۹ پ.م</b> — ورود به بابل و نگارش استوانهٔ کوروش</li>
        <li><b>۵۳۰ پ.م</b> — مرگ او در نبرد با سکاها/ماساگت‌ها (روایت‌ها متفاوت است)</li>
      </ul>
      <h3>پاسارگاد</h3>
      <p>پاسارگاد، مجموعهٔ کاخ‌ها و باغ‌های شاهی در استان فارس، با آرامگاه کوروش، دروازهٔ ورودی، کاخ بار و باغ ایرانی؛ در سال ۲۰۰۴ در فهرست میراث جهانی یونسکو ثبت شد. این بازی نه بازسازی دقیق باستان‌شناسی، که تفسیری دراماتیک از آن دشت است.</p>
      <h3>استوانهٔ کوروش</h3>
      <p>استوانهٔ گلی سال ۵۳۹ پ.م، پس از فتح بابل، سیاست بازگرداندن مردمان تبعیدی و آزادی پرستش را روایت می‌کند؛ متن آن امروز در موزهٔ بریتانیا نگهداری می‌شود و یکی از شناخته‌شده‌ترین اسناد جهان باستان است.</p>
      <h3>ساخت این بازی</h3>
      <p>موتور: Three.js (WebGL) · زبان: HTML، CSS، JavaScript و شیدرهای GLSL · گرافیک: تمام مدل‌ها، بافت‌ها، آتش و ذرات به‌صورت رویه‌ای ساخته شده‌اند · صدا: سنتز زندهٔ Web Audio · فونت: وزیرمتن.</p>
    `,
  },
};

function openModal(key) {
  const data = MODALS[key];
  if (!data) return;
  $('#modal-title').textContent = data.title;
  $('#modal-kicker').textContent = data.kicker;
  $('#modal-body').innerHTML = data.body;
  ui.modal.classList.remove('hidden');
  $('#modal-close-touch')?.classList.remove('hidden');
  sound.ui();
}
function closeModal() {
  ui.modal.classList.add('hidden');
  $('#modal-close-touch')?.classList.add('hidden');
}

/* ---------------- حلقهٔ اصلی ---------------- */
function step(dt, raw, t) {
  if (game.state === 'playing') {
    game.time += raw;
    updatePlayer(dt);
    updateEnemies(dt);
    updateSpawns(dt);
    updateBeacons(dt);

    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 0;

    updateCamera(dt);
    updateArrow();
    updateHud();

    world.update(dt, t, camera);
    fx.update(dt);

    if (game.captured) {
      game.endTimer -= raw;
      if (game.endTimer <= 0) endGame(true);
    }
  } else if (game.state === 'paused') {
    world.update(0, t, camera);
  } else {
    updateMenuCamera(raw, t);
    world.update(raw, t, camera);
    fx.update(raw);
  }

  bloom.strength = (0.58 + Math.min(0.35, game.shake * 0.25) + (game.state === 'playing' ? 0 : 0.08)) * bloomScale;
}

let rafId = 0;
function frame() {
  rafId = 0;
  if (document.hidden) return; // تب پنهان است: رندر را متوقف کن
  rafId = requestAnimationFrame(frame);
  const raw = Math.min(clock.getDelta(), 0.05);
  let dt = raw;
  if (game.hitstop > 0) {
    game.hitstop -= raw;
    dt = raw * 0.15;
  }
  step(dt, raw, clock.elapsedTime);
  composer.render();

  // پایش کارایی: در صورت افت شدید، کیفیت را پله‌ای پایین می‌آوریم
  if (!LOW_FX && game.state === 'playing') {
    perfTimer += raw;
    perfFrames++;
    if (perfTimer > 2.6) {
      const fps = perfFrames / perfTimer;
      if (fps < 40 && qualityLevel > 1) applyQuality(qualityLevel - 1);
      perfTimer = 0;
      perfFrames = 0;
    }
  }
}

/* ---------------- رویدادها ---------------- */
$('#btn-start').addEventListener('click', startGame);
$('#btn-help').addEventListener('click', () => openModal('help'));
$('#btn-about').addEventListener('click', () => openModal('about'));
$('#modal-close').addEventListener('click', closeModal);
$('#modal-close-touch')?.addEventListener('click', closeModal);
ui.modal.addEventListener('click', (e) => { if (e.target === ui.modal) closeModal(); });
$('#btn-resume').addEventListener('click', () => setPaused(false));
$('#btn-restart').addEventListener('click', startGame);
$('#btn-quit').addEventListener('click', quitToMenu);
function updateMuteLabel() {
  if (ui.muteBtn) ui.muteBtn.textContent = sound.muted ? 'روشن کردن صدا' : 'قطع صدا';
}
ui.muteBtn?.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  updateMuteLabel();
});
$('#btn-again').addEventListener('click', startGame);
$('#btn-menu').addEventListener('click', quitToMenu);

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  homeJoystick();
}
window.addEventListener('resize', onResize);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (game.state === 'playing') setPaused(true);
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  } else if (!rafId) {
    clock.getDelta();
    frame();
  }
});

/* ---------------- شروع ---------------- */
updateHud();
updateCamera(0.016, true);
frame();

// راهنمای متناسب با دستگاه: لمسی یا صفحه‌کلید و ماوس
if (isTouch) {
  const foot = document.querySelector('.menu-foot');
  if (foot) foot.innerHTML = '<span>لمسی: اهرم حرکت · کشیدن انگشت برای دوربین · دکمه‌های شمشیر، جهش، دویدن و آتشدان</span>';
  const pt = $('#prompt-text');
  if (pt) pt.innerHTML = 'نگه دار <b>آتشدان</b> — روشن کردن آتشدان';
  homeJoystick();
}

// پنهان کردن صفحهٔ بارگذاری پس از آماده شدن فونت و اولین فریم
Promise.race([
  document.fonts ? document.fonts.ready : Promise.resolve(),
  new Promise((r) => setTimeout(r, 1600)),
]).then(() => {
  setTimeout(() => {
    ui.loading.classList.add('done');
  }, 240);
});

// دسترسی سریع برای اشکال‌زدایی
window.__cyrus = {
  game, world, player, scene, camera, renderer, composer, touch, isTouch,
  tryAttack, spawnEnemy, lightBeacon, damagePlayer, startGame, step, setPaused, cam,
  setCam: (yaw, pitch, dist) => { cam.yaw = yaw; if (pitch !== undefined) cam.pitch = pitch; if (dist) cam.dist = dist; },
};