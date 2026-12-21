import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b1f35);
scene.fog = new THREE.FogExp2(0x3b2a24, 0.018);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 9, 16);

let qualityHigh = true;
let soundOn = true;
let paused = false;
let started = false;
let gameOver = false;
let victory = false;

const audioCtx = { ctx: null };
function ensureAudio() {
  if (!audioCtx.ctx) {
    try { audioCtx.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx.ctx = null; }
  }
  if (audioCtx.ctx && audioCtx.ctx.state === 'suspended') audioCtx.ctx.resume();
}
function tone(freq, dur = 0.12, type = 'square', vol = 0.07) {
  if (!soundOn) return;
  ensureAudio();
  const ctx = audioCtx.ctx;
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}
function chord(freqs, dur = 0.25, vol = 0.05) {
  freqs.forEach((f, i) => setTimeout(() => tone(f, dur, 'triangle', vol), i * 40));
}
let ambientOsc = null;
function startAmbient() {
  if (!soundOn) return;
  ensureAudio();
  const ctx = audioCtx.ctx;
  if (!ctx || ambientOsc) return;
  ambientOsc = ctx.createOscillator();
  const gain = ctx.createGain();
  ambientOsc.type = 'sine';
  ambientOsc.frequency.value = 55;
  gain.gain.value = 0.018;
  ambientOsc.connect(gain).connect(ctx.destination);
  ambientOsc.start();
}
function stopAmbient() {
  if (ambientOsc) { try { ambientOsc.stop(); } catch (e) {} ambientOsc = null; }
}

// ---------- UI helpers ----------
const $ = (id) => document.getElementById(id);
function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }
function toast(msg, ms = 1800) {
  const el = $('toast');
  el.textContent = msg;
  show('toast');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => hide('toast'), ms);
}
function toFa(n) { return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]); }

// ---------- quality ----------
function applyQuality() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, qualityHigh ? 1.5 : 1.0));
  dirLight.shadow.mapSize.set(qualityHigh ? 1024 : 512, qualityHigh ? 1024 : 512);
  dirLight.shadow.radius = qualityHigh ? 2 : 1;
  if (composer) {
    bloomPass.enabled = qualityHigh;
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  renderer.setSize(window.innerWidth, window.innerHeight, false);
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- scene content ----------
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb89a6a, roughness: 0.85, metalness: 0.05, flatShading: true });
const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b882, roughness: 0.95, metalness: 0.0, flatShading: true });
const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x6b5a4a, roughness: 0.9, metalness: 0.05, flatShading: true });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.85, flatShading: true });
const redMat = new THREE.MeshStandardMaterial({ color: 0x8b2a2a, roughness: 0.7, metalness: 0.2, flatShading: true });
const blueMat = new THREE.MeshStandardMaterial({ color: 0x1f3a6b, roughness: 0.6, metalness: 0.3, flatShading: true });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xc99a78, roughness: 0.8, metalness: 0.0, flatShading: true });
const clothMat = new THREE.MeshStandardMaterial({ color: 0x2a4a7f, roughness: 0.75, metalness: 0.05, flatShading: true });
const flameMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5500, emissiveIntensity: 1.6, roughness: 0.4, flatShading: true });

// ground
const groundTex = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d2b07a'; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 512, y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(120,80,40,0.25)' : 'rgba(240,210,160,0.25)';
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = 8 + Math.random() * 22;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(150,110,60,0.18)'; ctx.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
})();
const groundMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0.0, flatShading: false });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// columns
function makeColumn(x, z) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.4, 12), stoneMat);
  base.position.y = 0.2;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 4.2, 12), stoneMat);
  shaft.position.y = 2.5;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), goldMat);
  cap.position.y = 4.85;
  const v1 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.08, 8, 16), goldMat);
  v1.position.set(0.35, 4.6, 0); v1.rotation.y = Math.PI / 2;
  const v2 = v1.clone(); v2.position.x = -0.35;
  [base, shaft, cap, v1, v2].forEach((m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
  g.position.set(x, 0, z);
  scene.add(g);
}
const columnSpots = [[-10, -6], [-4, -6], [4, -6], [10, -6], [-10, -12], [-4, -12], [4, -12], [10, -12]];
columnSpots.forEach(([x, z]) => makeColumn(x, z));

// banners
function makeBanner(x, z, color, emblemColor) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.5, 8), darkStoneMat);
  pole.position.y = 2.75;
  g.add(pole);
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = emblemColor; ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 112, 240);
  ctx.fillStyle = emblemColor;
  ctx.beginPath(); ctx.arc(64, 90, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(64, 90, 14, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2, 8, 12), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.1, flatShading: true }));
  cloth.position.set(0.85, 3.6, 0);
  cloth.castShadow = true;
  g.add(cloth);
  g.position.set(x, 0, z);
  g.userData.cloth = cloth;
  g.userData.phase = Math.random() * Math.PI * 2;
  scene.add(g);
  return g;
}
const banners = [];
banners.push(makeBanner(-14, -9, '#1f3a6b', '#d4af37'));
banners.push(makeBanner(14, -9, '#1f3a6b', '#d4af37'));
banners.push(makeBanner(0, -16, '#7a1f1f', '#d4af37'));

// torches
const torches = [];
function makeTorch(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.6, 8), darkStoneMat);
  pole.position.y = 1.3;
  g.add(pole);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.2, 8), darkStoneMat);
  bowl.position.y = 2.65;
  g.add(bowl);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 8), flameMat);
  flame.position.y = 3.0;
  g.add(flame);
  const light = new THREE.PointLight(0xff8a3a, 2.2, 14, 2);
  light.position.set(0, 3.0, 0);
  light.castShadow = false;
  g.add(light);
  g.position.set(x, 0, z);
  g.userData.flame = flame;
  g.userData.light = light;
  g.userData.phase = Math.random() * Math.PI * 2;
  scene.add(g);
  torches.push(g);
}
[[ -12, -4], [12, -4], [-12, -14], [12, -14], [0, -2]].forEach(([x, z]) => makeTorch(x, z));

// collectibles (cities)
const cityDefs = [
  { name: 'پاسارگاد', pos: new THREE.Vector3(-8, 1.0, -8) },
  { name: 'شوش', pos: new THREE.Vector3(8, 1.0, -8) },
  { name: 'بابل', pos: new THREE.Vector3(0, 1.0, -18) }
];
const cities = [];
cityDefs.forEach((def, i) => {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.3, 12), stoneMat);
  base.position.y = 0.15;
  g.add(base);
  const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), goldMat);
  orb.position.y = 1.1;
  g.add(orb);
  const light = new THREE.PointLight(0xffd27a, 1.6, 8, 2);
  light.position.y = 1.1;
  g.add(light);
  g.position.copy(def.pos);
  g.userData = { name: def.name, collected: false, phase: i * 1.3, orb, light };
  scene.add(g);
  cities.push(g);
});

// ---------- lighting ----------
const hemi = new THREE.HemisphereLight(0xffd9a8, 0x3a2a1a, 0.55);
scene.add(hemi);
const dirLight = new THREE.DirectionalLight(0xffe6c2, 1.35);
dirLight.position.set(18, 28, 12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 120;
dirLight.shadow.camera.left = -45;
dirLight.shadow.camera.right = 45;
dirLight.shadow.camera.top = 45;
dirLight.shadow.camera.bottom = -45;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);
scene.add(dirLight.target);

// dust particles
const dustCount = 600;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 80;
  dustPos[i * 3 + 1] = Math.random() * 12;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 80;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dustMat = new THREE.PointsMaterial({ color: 0xf0d3a0, size: 0.08, transparent: true, opacity: 0.35, depthWrite: false });
const dust = new THREE.Points(dustGeo, dustMat);
scene.add(dust);

// ---------- humanoid factory ----------
function createHumanoid(color, scale = 1, isBoss = false) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.1, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc99a78, roughness: 0.8, metalness: 0.0, flatShading: true });
  const legGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.9, 8);
  const armGeo = new THREE.CylinderGeometry(0.13, 0.15, 0.85, 8);
  const torsoGeo = new THREE.BoxGeometry(0.7, 0.85, 0.4);
  const headGeo = new THREE.SphereGeometry(0.28, 12, 10);
  const legL = new THREE.Mesh(legGeo, mat); legL.position.set(-0.18, 0.45, 0);
  const legR = new THREE.Mesh(legGeo, mat); legR.position.set(0.18, 0.45, 0);
  const torso = new THREE.Mesh(torsoGeo, mat); torso.position.y = 1.3;
  const head = new THREE.Mesh(headGeo, skin); head.position.y = 1.95;
  const armL = new THREE.Mesh(armGeo, mat); armL.position.set(-0.5, 1.3, 0);
  const armR = new THREE.Mesh(armGeo, mat); armR.position.set(0.5, 1.3, 0);
  [legL, legR, torso, head, armL, armR].forEach((m) => { m.castShadow = true; m.receiveShadow = true; group.add(m); });
  // crown/helmet
  const helm = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.35, 8), isBoss ? goldMat : redMat);
  helm.position.y = 2.25;
  group.add(helm);
  // sword
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.1), goldMat);
  sword.position.set(0.5, 1.3, 0.55);
  sword.castShadow = true;
  group.add(sword);
  group.scale.setScalar(scale);
  group.userData.parts = { legL, legR, armL, armR, torso, head, sword };
  return group;
}

// ---------- player ----------
const player = {
  mesh: createHumanoid(0x2a4a7f, 1.0, false),
  hp: 100,
  maxHp: 100,
  speed: 5.2,
  attackCd: 0,
  attackTimer: 0,
  attacking: false,
  dashCd: 0,
  dashing: false,
  dashTimer: 0,
  hitTimer: 0,
  walkPhase: 0,
  moving: false
};
player.mesh.position.set(0, 0, 12);
scene.add(player.mesh);

// ---------- enemies ----------
const enemies = [];
function spawnEnemy(pos, color, hp, scale = 1, isBoss = false) {
  const mesh = createHumanoid(color, scale, isBoss);
  mesh.position.copy(pos);
  scene.add(mesh);
  const e = {
    mesh, hp, maxHp: hp, speed: isBoss ? 2.6 : 2.2, home: pos.clone(),
    state: 'idle', attackCd: 1.0, attackTimer: 0, attacking: false, hitTimer: 0,
    dead: false, isBoss, walkPhase: 0, moving: false, aggro: isBoss
  };
  enemies.push(e);
  return e;
}
// initial guards
for (let i = 0; i < 5; i++) {
  const angle = (i / 5) * Math.PI * 2;
  spawnEnemy(new THREE.Vector3(Math.cos(angle) * 9, 0, -6 + Math.sin(angle) * 4), 0x7a2a2a, 40, 1, false);
}

let boss = null;
let bossSpawned = false;

// ---------- game state ----------
let score = 0;
let collected = 0;
let checkpoint = { pos: new THREE.Vector3(0, 0, 12), score: 0, collected: 0 };
let introSteps = [
  { title: 'پاسارگاد', text: 'سال ۵۵۰ پیش از میلاد. پارس زیر سایهٔ مادهاست. کوروش هخامنشی در پاسارگاد برمی‌خیزد تا آتش آزادی را روشن کند.' },
  { title: 'آزادسازی شهرها', text: 'سه شهر را آزاد کن: پاسارگاد، شوش و بابل. هر شهر با نور زرین مشخص شده است.' },
  { title: 'نبرد با سردار', text: 'پس از آزادسازی هر سه شهر، سردار ماد برای نبرد نهایی می‌آید. او را شکست بده و پارس را آزاد کن.' }
];
let introIndex = 0;

function updateObjective() {
  if (collected < 3) {
    $('objective-text').textContent = `شهرهای آزادشده: ${toFa(collected)}/۳`;
    $('stage-text').textContent = 'پاسارگاد';
  } else if (boss && boss.hp > 0) {
    $('objective-text').textContent = 'سردار ماد را شکست بده';
    $('stage-text').textContent = 'نبرد نهایی';
  } else {
    $('objective-text').textContent = 'پیروزی';
    $('stage-text').textContent = 'پارس آزاد';
  }
}

function updateHUD() {
  $('hp-fill').style.width = (player.hp / player.maxHp * 100) + '%';
  $('hp-text').textContent = toFa(Math.ceil(player.hp));
  $('score-text').textContent = toFa(score);
  updateObjective();
  if (boss && boss.hp > 0) {
    $('boss-bar-wrap').classList.remove('hidden');
    $('boss-fill').style.width = (boss.hp / boss.maxHp * 100) + '%';
  } else {
    $('boss-bar-wrap').classList.add('hidden');
  }
}

// ---------- input ----------
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); doAttack(); }
  if (e.code === 'KeyE') doInteract();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') doDash();
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyR') restartGame();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

// mouse camera
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('mousedown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!dragging) return;
  rotateCamera(e.clientX - lastX, e.clientY - lastY);
  lastX = e.clientX; lastY = e.clientY;
});
canvas.addEventListener('wheel', (e) => {
  camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.02, 40, 75);
  camera.updateProjectionMatrix();
}, { passive: true });

let camYaw = 0, camPitch = 0.35;
function rotateCamera(dx, dy) {
  camYaw -= dx * 0.005;
  camPitch = THREE.MathUtils.clamp(camPitch - dy * 0.005, -0.25, 1.0);
}

// touch joystick
const joyBase = $('joy-base');
const joyKnob = $('joy-knob');
let joyActive = false;
let joyVec = { x: 0, y: 0 };
function setJoy(cx, cy) {
  const rect = joyBase.getBoundingClientRect();
  const dx = cx - (rect.left + rect.width / 2);
  const dy = cy - (rect.top + rect.height / 2);
  const max = rect.width / 2 - 10;
  const len = Math.hypot(dx, dy);
  const cl = Math.min(len, max);
  const ang = Math.atan2(dy, dx);
  joyVec.x = (Math.cos(ang) * cl) / max;
  joyVec.y = (Math.sin(ang) * cl) / max;
  joyKnob.style.transform = `translate(${joyVec.x * max}px, ${joyVec.y * max}px)`;
}
joyBase.addEventListener('pointerdown', (e) => { joyActive = true; joyBase.setPointerCapture(e.pointerId); setJoy(e.clientX, e.clientY); });
joyBase.addEventListener('pointermove', (e) => { if (joyActive) setJoy(e.clientX, e.clientY); });
joyBase.addEventListener('pointerup', () => { joyActive = false; joyVec.x = 0; joyVec.y = 0; joyKnob.style.transform = 'translate(0px,0px)'; });
joyBase.addEventListener('pointercancel', () => { joyActive = false; joyVec.x = 0; joyVec.y = 0; joyKnob.style.transform = 'translate(0px,0px)'; });

// touch camera on right side
let touchCam = null;
canvas.addEventListener('touchstart', (e) => {
  for (const t of e.changedTouches) {
    if (t.clientX > window.innerWidth * 0.45) {
      touchCam = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
}, { passive: true });
canvas.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    if (touchCam && t.identifier === touchCam.id) {
      rotateCamera(t.clientX - touchCam.x, t.clientY - touchCam.y);
      touchCam.x = t.clientX; touchCam.y = t.clientY;
    }
  }
}, { passive: true });
canvas.addEventListener('touchend', (e) => {
  for (const t of e.changedTouches) {
    if (touchCam && t.identifier === touchCam.id) touchCam = null;
  }
});

// touch buttons
$('btn-attack').addEventListener('pointerdown', (e) => { e.preventDefault(); doAttack(); });
$('btn-interact').addEventListener('pointerdown', (e) => { e.preventDefault(); doInteract(); });
$('btn-dash').addEventListener('pointerdown', (e) => { e.preventDefault(); doDash(); });

// ---------- actions ----------
function doAttack() {
  if (!started || paused || gameOver || victory) return;
  if (player.attackCd > 0) return;
  player.attacking = true;
  player.attackTimer = 0.32;
  player.attackCd = 0.42;
  tone(420, 0.08, 'square', 0.06);
}
function doInteract() {
  if (!started || paused || gameOver || victory) return;
  // collect cities
  for (const c of cities) {
    if (c.userData.collected) continue;
    if (c.position.distanceTo(player.mesh.position) < 2.6) {
      c.userData.collected = true;
      c.visible = false;
      collected++;
      score += 150;
      toast(`${c.userData.name} آزاد شد! +۱۵۰`);
      chord([523, 659, 784], 0.22, 0.05);
      spawnBurst(c.position.clone(), 0xffd27a, 18);
      if (collected === 3) {
        checkpoint = { pos: player.mesh.position.clone(), score, collected };
        toast('ایستگاه ذخیره شد', 1400);
        spawnBoss();
      }
      return;
    }
  }
  tone(220, 0.06, 'square', 0.04);
}
function doDash() {
  if (!started || paused || gameOver || victory) return;
  if (player.dashCd > 0 || player.dashing) return;
  player.dashing = true;
  player.dashTimer = 0.22;
  player.dashCd = 1.2;
  tone(300, 0.07, 'sawtooth', 0.05);
}
function togglePause() {
  if (!started || gameOver || victory) return;
  paused = !paused;
  if (paused) show('pause'); else hide('pause');
}
function restartGame() {
  // reset
  player.mesh.position.set(0, 0, 12);
  player.hp = 100;
  player.attackCd = 0; player.attackTimer = 0; player.attacking = false;
  player.dashCd = 0; player.dashing = false; player.dashTimer = 0; player.hitTimer = 0;
  score = 0; collected = 0;
  enemies.forEach((e) => scene.remove(e.mesh));
  enemies.length = 0;
  if (boss) { scene.remove(boss.mesh); boss = null; }
  // recreate guards
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    spawnEnemy(new THREE.Vector3(Math.cos(angle) * 9, 0, -6 + Math.sin(angle) * 4), 0x7a2a2a, 40, 1, false);
  }
  // reset cities
  cities.forEach((c) => { c.userData.collected = false; c.visible = true; });
  // remove boss
  if (boss) { scene.remove(boss.mesh); boss = null; }
  bossSpawned = false;
  $('boss-bar-wrap').classList.add('hidden');
  gameOver = false; victory = false;
  hide('win'); hide('lose'); hide('pause');
  started = true;
  startAmbient();
  toast('نبرد دوباره آغاز شد', 1200);
}
function spawnBoss() {
  if (bossSpawned) return;
  bossSpawned = true;
  boss = spawnEnemy(new THREE.Vector3(0, 0, -22), 0x4a1a6b, 120, 1.35, true);
  boss.aggro = true;
  toast('سردار ماد وارد میدان شد!', 2000);
  tone(110, 0.4, 'sawtooth', 0.09);
}

// ---------- particles ----------
const effects = [];
function spawnBurst(pos, color, n = 12) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color }));
    m.position.copy(pos);
    const vel = new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 5 + 1, (Math.random() - 0.5) * 6);
    scene.add(m);
    effects.push({ mesh: m, vel, life: 0.6, max: 0.6, gravity: -9 });
  }
}

// ---------- main loop ----------
const clock = new THREE.Clock();
let composer = null;
let bloomPass = null;
function setupComposer() {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.4, 0.72);
  bloomPass.enabled = qualityHigh;
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}
setupComposer();
applyQuality();

function animateHumanoid(e, dt, moving) {
  const p = e.mesh.userData.parts;
  e.walkPhase += moving ? dt * (e.isBoss ? 6 : 8) : dt * 1.5;
  const s = Math.sin(e.walkPhase);
  p.legL.rotation.x = moving ? s * 0.7 : 0.0;
  p.legR.rotation.x = moving ? -s * 0.7 : 0.0;
  p.armL.rotation.x = moving ? -s * 0.5 : 0.05 * Math.sin(e.walkPhase * 0.8);
  p.armR.rotation.x = moving ? s * 0.5 : -0.05 * Math.sin(e.walkPhase * 0.8);
  p.torso.position.y = 1.3 + (moving ? Math.abs(s) * 0.05 : 0.02 * Math.sin(e.walkPhase * 0.8));
  if (e.attacking) {
    const t = 1 - (e.attackTimer / 0.32);
    p.armR.rotation.x = -1.4 + t * 2.2;
    p.torso.rotation.y = Math.sin(t * Math.PI) * 0.5;
  } else {
    p.torso.rotation.y *= 0.85;
  }
  if (e.hitTimer > 0) {
    p.torso.rotation.x = -0.25;
  } else {
    p.torso.rotation.x *= 0.8;
  }
}

function updatePlayer(dt) {
  if (paused || gameOver || victory) return;
  // movement
  const move = new THREE.Vector3();
  const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
  const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
  if (keys['KeyW'] || keys['ArrowUp']) move.add(forward);
  if (keys['KeyS'] || keys['ArrowDown']) move.sub(forward);
  if (keys['KeyA'] || keys['ArrowLeft']) move.sub(right);
  if (keys['KeyD'] || keys['ArrowRight']) move.add(right);
  if (joyActive || Math.abs(joyVec.x) + Math.abs(joyVec.y) > 0.05) {
    move.addScaledVector(forward, -joyVec.y);
    move.addScaledVector(right, joyVec.x);
  }
  const hasMove = move.lengthSq() > 0.0001;
  if (hasMove) move.normalize();
  const speed = player.dashing ? 11 : player.speed;
  if (hasMove) {
    player.mesh.position.addScaledVector(move, speed * dt);
    const targetYaw = Math.atan2(move.x, move.z);
    player.mesh.rotation.y = THREE.MathUtils.lerpAngle(player.mesh.rotation.y, targetYaw, 0.18);
  }
  // clamp
  player.mesh.position.x = THREE.MathUtils.clamp(player.mesh.position.x, -42, 42);
  player.mesh.position.z = THREE.MathUtils.clamp(player.mesh.position.z, -42, 42);
  player.mesh.position.y = 0;
  player.moving = hasMove && !player.dashing;
  // timers
  player.attackCd = Math.max(0, player.attackCd - dt);
  player.dashCd = Math.max(0, player.dashCd - dt);
  if (player.attacking) {
    player.attackTimer -= dt;
    if (player.attackTimer <= 0) player.attacking = false;
    // hit check during active window
    if (player.attackTimer > 0.12 && player.attackTimer < 0.26) {
      // apply once
      if (!player._hitApplied) {
        player._hitApplied = true;
        doAttackHit();
      }
    } else {
      player._hitApplied = false;
    }
  } else {
    player._hitApplied = false;
  }
  if (player.dashing) {
    player.dashTimer -= dt;
    if (player.dashTimer <= 0) player.dashing = false;
  }
  if (player.hitTimer > 0) player.hitTimer -= dt;
  // regen? small
  // animate
  animateHumanoid(player, dt, player.moving || player.dashing);
  // camera follow
  const camTarget = new THREE.Vector3(
    player.mesh.position.x + Math.sin(camYaw) * 10 * Math.cos(camPitch),
    player.mesh.position.y + 4 + Math.sin(camPitch) * 6,
    player.mesh.position.z + Math.cos(camYaw) * 10 * Math.cos(camPitch)
  );
  camera.position.lerp(camTarget, 0.12);
  camera.lookAt(player.mesh.position.x, player.mesh.position.y + 1.3, player.mesh.position.z);
  // dash i-frames handled by flag
}

function doAttackHit() {
  const fwd = new THREE.Vector3(-Math.sin(player.mesh.rotation.y), 0, -Math.cos(player.mesh.rotation.y));
  let hitAny = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const toE = e.mesh.position.clone().sub(player.mesh.position);
    const dist = toE.length();
    if (dist < 2.6) {
      const ang = Math.acos(THREE.MathUtils.clamp(fwd.dot(toE.normalize()), -1, 1));
      if (ang < 1.25) {
        const dmg = 22;
        e.hp -= dmg;
        e.hitTimer = 0.2;
        hitAny = true;
        spawnBurst(e.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffd27a, 10);
        if (e.hp <= 0) {
          e.dead = true;
          e.mesh.visible = false;
          score += e.isBoss ? 500 : 60;
          toast(e.isBoss ? 'سردار ماد شکست خورد!' : 'نگهبان شکست خورد', 1200);
          tone(180, 0.15, 'sawtooth', 0.07);
          if (e.isBoss) {
            victory = true;
            started = false;
            stopAmbient();
            setTimeout(() => { show('win'); $('win-score').textContent = toFa(score); }, 900);
          }
        } else {
          tone(260, 0.06, 'square', 0.05);
        }
      }
    }
  }
  if (hitAny) {
    // screen shake
    camera.position.x += (Math.random() - 0.5) * 0.25;
    camera.position.y += (Math.random() - 0.5) * 0.15;
  } else {
    tone(120, 0.04, 'square', 0.03);
  }
}

function updateEnemies(dt) {
  if (paused || gameOver || victory) return;
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.hitTimer > 0) e.hitTimer -= dt;
    const toP = player.mesh.position.clone().sub(e.mesh.position);
    const dist = toP.length();
    let moving = false;
    if (e.aggro || dist < 13) {
      e.aggro = true;
      if (dist > 2.1) {
        const dir = toP.clone().normalize();
        e.mesh.position.addScaledVector(dir, e.speed * dt);
        const targetYaw = Math.atan2(dir.x, dir.z);
        e.mesh.rotation.y = THREE.MathUtils.lerpAngle(e.mesh.rotation.y, targetYaw, 0.12);
        moving = true;
      } else {
        // attack
        e.attackCd -= dt;
        if (e.attackCd <= 0 && !e.attacking) {
          e.attacking = true;
          e.attackTimer = e.isBoss ? 0.5 : 0.35;
          e.attackCd = e.isBoss ? 1.8 : 1.2;
          tone(e.isBoss ? 150 : 200, 0.08, 'square', 0.05);
        }
      }
    } else {
      // patrol
      const homeDist = e.mesh.position.distanceTo(e.home);
      if (homeDist > 3) {
        const dir = e.home.clone().sub(e.mesh.position).normalize();
        e.mesh.position.addScaledVector(dir, 1.2 * dt);
        e.mesh.rotation.y = THREE.MathUtils.lerpAngle(e.mesh.rotation.y, Math.atan2(dir.x, dir.z), 0.08);
        moving = true;
      }
    }
    // attack timer
    if (e.attacking) {
      e.attackTimer -= dt;
      if (e.attackTimer <= 0) {
        e.attacking = false;
        // apply damage if in range
        if (dist < (e.isBoss ? 2.8 : 2.3) && player.hitTimer <= 0 && !player.dashing) {
          const dmg = e.isBoss ? 18 : 12;
          player.hp -= dmg;
          player.hitTimer = 0.45;
          tone(140, 0.12, 'sawtooth', 0.08);
          spawnBurst(player.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xff4444, 8);
          if (player.hp <= 0) {
            player.hp = 0;
            gameOver = true;
            started = false;
            stopAmbient();
            setTimeout(() => show('lose'), 700);
          }
        }
      }
    }
    e.moving = moving;
    animateHumanoid(e, dt, moving);
  }
}

// ---------- effects update ----------
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const ef = effects[i];
    ef.life -= dt;
    if (ef.life <= 0) {
      scene.remove(ef.mesh);
      ef.mesh.geometry.dispose();
      ef.mesh.material.dispose();
      effects.splice(i, 1);
      continue;
    }
    ef.vel.y += ef.gravity * dt;
    ef.mesh.position.addScaledVector(ef.vel, dt);
    ef.mesh.scale.setScalar(ef.life / ef.max);
    ef.mesh.material.opacity = ef.life / ef.max;
  }
}

// ---------- collectibles animation ----------
function updateCities(dt) {
  for (const c of cities) {
    if (c.userData.collected) continue;
    c.userData.phase += dt * 2;
    const orb = c.userData.orb;
    orb.position.y = 1.1 + Math.sin(c.userData.phase) * 0.18;
    orb.rotation.y += dt * 1.5;
    c.userData.light.intensity = 1.4 + Math.sin(c.userData.phase * 1.7) * 0.4;
  }
}

// ---------- torches ----------
function updateTorches(dt) {
  for (const t of torches) {
    t.userData.phase += dt * (4 + Math.random() * 0.5);
    const f = t.userData.flame;
    f.scale.y = 0.9 + Math.sin(t.userData.phase) * 0.15;
    f.scale.x = 0.95 + Math.cos(t.userData.phase * 1.3) * 0.1;
    t.userData.light.intensity = 1.9 + Math.sin(t.userData.phase * 2.1) * 0.5;
  }
}

// ---------- banners ----------
function updateBanners(dt) {
  for (const b of banners) {
    b.userData.phase += dt * 1.2;
    const cloth = b.userData.cloth;
    cloth.rotation.y = Math.sin(b.userData.phase) * 0.06;
    cloth.position.x = 0.85 + Math.sin(b.userData.phase * 0.7) * 0.05;
  }
}

// ---------- dust ----------
function updateDust(dt) {
  const arr = dustGeo.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    arr[i * 3 + 1] += (Math.sin(i + clock.elapsedTime * 0.3) * 0.002);
    if (arr[i * 3 + 1] > 12) arr[i * 3 + 1] = 0;
    arr[i * 3] += Math.sin(clock.elapsedTime * 0.1 + i) * 0.001;
  }
  dustGeo.attributes.position.needsUpdate = true;
}

// ---------- intro ----------
function showIntro() {
  const step = introSteps[introIndex];
  $('intro-title').textContent = step.title;
  $('intro-text').textContent = step.text;
  show('intro');
}
$('btn-intro-next').addEventListener('click', () => {
  introIndex++;
  if (introIndex >= introSteps.length) {
    hide('intro');
    started = true;
    startAmbient();
    toast('برای حمله Space را بزن', 1600);
  } else {
    showIntro();
  }
});

// ---------- menu wiring ----------
$('btn-start').addEventListener('click', () => {
  hide('menu');
  introIndex = 0;
  showIntro();
  ensureAudio();
});
$('btn-help').addEventListener('click', () => show('help'));
$('btn-help-close').addEventListener('click', () => hide('help'));
$('btn-settings').addEventListener('click', () => show('settings'));
$('btn-settings-close').addEventListener('click', () => hide('settings'));
$('btn-pause').addEventListener('click', togglePause);
$('btn-resume').addEventListener('click', () => { paused = false; hide('pause'); });
$('btn-restart').addEventListener('click', restartGame);
$('btn-pause-menu').addEventListener('click', () => { paused = false; hide('pause'); started = false; stopAmbient(); show('menu'); });
$('btn-win-restart').addEventListener('click', restartGame);
$('btn-win-menu').addEventListener('click', () => { hide('win'); show('menu'); });
$('btn-lose-restart').addEventListener('click', restartGame);
$('btn-lose-menu').addEventListener('click', () => { hide('lose'); show('menu'); });

// settings sync
function syncSettings() {
  qualityHigh = $('set-quality').checked && $('set-quality2').checked;
  soundOn = $('set-sound').checked && $('set-sound2').checked;
  if (!soundOn) stopAmbient(); else if (started && !paused && !gameOver && !victory) startAmbient();
  applyQuality();
}
$('set-quality').addEventListener('change', syncSettings);
$('set-quality2').addEventListener('change', syncSettings);
$('set-sound').addEventListener('change', syncSettings);
$('set-sound2').addEventListener('change', syncSettings);

// ---------- loading ----------
function runLoading() {
  const fill = $('load-fill');
  const text = $('load-text');
  const steps = ['بارگذاری بافت‌ها…', 'آماده‌سازی نورها…', 'ساخت میدان نبرد…', 'پایان'];
  let i = 0;
  const iv = setInterval(() => {
    i++;
    fill.style.width = (i / steps.length * 100) + '%';
    text.textContent = steps[Math.min(i - 1, steps.length - 1)];
    if (i >= steps.length) {
      clearInterval(iv);
      setTimeout(() => { hide('loading'); show('menu'); }, 350);
    }
  }, 260);
}
runLoading();

// ---------- game loop ----------
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.033);
  if (started && !paused && !gameOver && !victory) {
    updatePlayer(dt);
    updateEnemies(dt);
    updateCities(dt);
    updateEffects(dt);
    updateTorches(dt);
    updateBanners(dt);
    updateDust(dt);
    updateHUD();
  } else {
    // idle anim for enemies? no
    updateTorches(dt);
    updateBanners(dt);
    updateDust(dt);
  }
  if (composer) composer.render();
  else renderer.render(scene, camera);
}
loop();
