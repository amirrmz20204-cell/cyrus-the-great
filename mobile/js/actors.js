import * as THREE from 'three';

/* بازیگران: کوروش و سربازان دشمن */

const ease = (t) => t * t * (3 - 2 * t);
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * Math.min(1, t);
};

const GOLD = new THREE.MeshStandardMaterial({ color: '#d9a94f', metalness: 0.92, roughness: 0.28, emissive: '#3a2405', emissiveIntensity: 0.55 });
const GOLD_DARK = new THREE.MeshStandardMaterial({ color: '#a97c33', metalness: 0.85, roughness: 0.38 });

/* ================= کوروش ================= */
export class Cyrus {
  constructor() {
    const root = new THREE.Group();
    this.root = root;

    const skin = new THREE.MeshStandardMaterial({ color: '#c4906a', roughness: 0.72 });
    const robe = new THREE.MeshStandardMaterial({ color: '#2b3f5e', roughness: 0.82 });
    const robeDark = new THREE.MeshStandardMaterial({ color: '#1b2a40', roughness: 0.86 });
    const capeMat = new THREE.MeshStandardMaterial({
      color: '#8d2b2b', roughness: 0.78, side: THREE.DoubleSide,
      emissive: '#2a0808', emissiveIntensity: 0.5,
    });
    const steel = new THREE.MeshStandardMaterial({ color: '#cfd6dd', metalness: 0.95, roughness: 0.18, emissive: '#22303a', emissiveIntensity: 0.35 });
    const leather = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 0.9 });

    const body = new THREE.Group();
    root.add(body);
    this.body = body;

    // پاها
    const legGeo = new THREE.CylinderGeometry(0.105, 0.085, 0.86, 8);
    const bootGeo = new THREE.BoxGeometry(0.19, 0.14, 0.32);
    this.legs = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.14, 0.9, 0);
      const leg = new THREE.Mesh(legGeo, robeDark);
      leg.position.y = -0.43; leg.castShadow = true;
      pivot.add(leg);
      const boot = new THREE.Mesh(bootGeo, leather);
      boot.position.set(0, -0.86, 0.06); boot.castShadow = true;
      pivot.add(boot);
      body.add(pivot);
      this.legs.push(pivot);
    }

    // تنه
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.27, 0.62, 12), robe);
    torso.position.y = 1.2; torso.castShadow = true;
    body.add(torso);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 6, 18), GOLD);
    belt.rotation.x = Math.PI / 2; belt.position.y = 0.98;
    body.add(belt);

    const chestTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.06, 12), GOLD);
    chestTrim.position.y = 1.44;
    body.add(chestTrim);

    // شنل: صفحه‌ای که از شانه‌ها آویزان است
    const capeGeo = new THREE.PlaneGeometry(0.78, 1.25, 6, 8);
    capeGeo.translate(0, -0.625, 0);
    this.cape = new THREE.Mesh(capeGeo, capeMat);
    this.cape.position.set(0, 1.5, -0.17);
    this.cape.rotation.x = 0.16;
    this.cape.castShadow = true;
    body.add(this.cape);

    // شانه‌ها
    for (const s of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), GOLD_DARK);
      pad.position.set(s * 0.33, 1.47, 0);
      pad.scale.set(1, 0.85, 1.05);
      pad.castShadow = true;
      body.add(pad);
    }

    // دست‌ها
    const armGeo = new THREE.CylinderGeometry(0.078, 0.062, 0.62, 8);
    this.armL = new THREE.Group();
    this.armL.position.set(-0.36, 1.44, 0);
    const armLMesh = new THREE.Mesh(armGeo, robe);
    armLMesh.position.y = -0.31; armLMesh.castShadow = true;
    this.armL.add(armLMesh);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), skin);
    handL.position.y = -0.64; this.armL.add(handL);
    body.add(this.armL);

    this.armR = new THREE.Group();
    this.armR.position.set(0.36, 1.44, 0);
    const armRMesh = new THREE.Mesh(armGeo, robe);
    armRMesh.position.y = -0.31; armRMesh.castShadow = true;
    this.armR.add(armRMesh);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 6), skin);
    handR.position.y = -0.64; this.armR.add(handR);
    body.add(this.armR);

    // شمشیر
    const sword = new THREE.Group();
    sword.position.y = -0.64;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), leather);
    grip.position.y = 0.02; sword.add(grip);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), GOLD);
    pommel.position.y = 0.15; sword.add(pommel);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.07), GOLD);
    guard.position.y = -0.11; sword.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.92, 0.024), steel);
    blade.position.y = -0.6; blade.castShadow = true; sword.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 4), steel);
    tip.position.y = -1.14; tip.rotation.y = Math.PI / 4; tip.rotation.x = Math.PI; sword.add(tip);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.78, 0.032), GOLD);
    fuller.position.y = -0.58; sword.add(fuller);
    this.sword = sword;
    this.armR.add(sword);

    // گردن و سر
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 8), skin);
    neck.position.y = 1.54; body.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), skin);
    head.position.y = 1.72; head.scale.set(0.94, 1.05, 0.95); head.castShadow = true;
    body.add(head);
    this.head = head;

    // ریش
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.28, 10), new THREE.MeshStandardMaterial({ color: '#2a1d15', roughness: 0.95 }));
    beard.position.set(0, 1.6, 0.055); beard.rotation.x = 0.12;
    body.add(beard);
    // مو
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.196, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#221710', roughness: 0.95 }));
    hair.position.y = 1.74; hair.scale.set(0.98, 1.0, 0.98);
    body.add(hair);

    // تاج هخامنشی
    const crown = new THREE.Group();
    crown.position.y = 1.86;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.2, 0.13, 14, 1, true), GOLD);
    band.material.side = THREE.DoubleSide;
    crown.add(band);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.16, 4), GOLD);
      spike.position.set(Math.cos(a) * 0.185, 0.11, Math.sin(a) * 0.185);
      spike.rotation.z = Math.cos(a) * 0.12;
      spike.rotation.x = -Math.sin(a) * 0.12;
      crown.add(spike);
    }
    body.add(crown);
    this.crown = crown;

    // نور شخصیت برای جدا شدن از پس‌زمینه
    const rim = new THREE.PointLight(0xffcf95, 3.4, 6.5, 2);
    rim.position.set(0.4, 1.7, 0.5);
    body.add(rim);

    this.phase = 0;
    this.hitFlash = 0;
    this.materials = [robe, robeDark, capeMat, skin];
  }

  update(dt, s) {
    const moving = s.moving ? 1 : 0;
    const spd = Math.min(1.3, s.speed / 6);
    this.phase += dt * (4.2 + spd * 5.2) * (moving ? 1 : 0.28);
    const sw = Math.sin(this.phase);
    const swingAmt = (moving ? 0.72 : 0.06) * Math.min(1, s.speed / 3);

    this.legs[0].rotation.x = sw * swingAmt;
    this.legs[1].rotation.x = -sw * swingAmt;

    // پایهٔ دست‌ها
    let armX = -0.15 - sw * 0.35 * (moving ? 1 : 0.2);
    let armZ = -0.12;

    // حمله
    if (s.attackT >= 0) {
      const t = s.attackT;
      if (t < 0.28) {
        const k = ease(t / 0.28);
        armX = THREE.MathUtils.lerp(-0.2, 1.95, k);
        armZ = THREE.MathUtils.lerp(-0.12, -0.5, k);
      } else if (t < 0.52) {
        const k = ease((t - 0.28) / 0.24);
        armX = THREE.MathUtils.lerp(1.95, -1.35, k);
        armZ = THREE.MathUtils.lerp(-0.5, 0.18, k);
      } else {
        const k = ease(Math.min(1, (t - 0.52) / 0.3));
        armX = THREE.MathUtils.lerp(-1.35, -0.2, k);
      }
    }
    this.armR.rotation.x = armX;
    this.armR.rotation.z = armZ;

    // در حالت دویدن دست چپ آزادتر
    this.armL.rotation.x = -armX * 0.62 - 0.1;
    this.armL.rotation.z = 0.16;

    // بالا و پایین شدن بدن
    const bob = Math.abs(Math.sin(this.phase)) * 0.045 * (moving ? 1 : 0.2);
    this.body.position.y = bob;
    this.body.rotation.x = moving ? 0.09 + spd * 0.06 : Math.sin(s.elapsed * 1.6) * 0.012;
    this.body.rotation.z = sw * 0.03 * moving;

    // شنل
    this.cape.rotation.x = 0.16 + spd * 0.5 + Math.sin(this.phase) * 0.06 + (moving ? 0 : 0.03);
    this.cape.rotation.z = Math.sin(this.phase * 0.7) * 0.06;

    // تاج آرام می‌درخشد
    GOLD.emissiveIntensity = 0.45 + Math.sin(s.elapsed * 2.4) * 0.15;

    if (s.attackT >= 0) {
      const k = Math.min(1, s.attackT / 0.3);
      this.sword.rotation.z = -0.2 + k * 0.2;
    }
  }
}

/* ================= سرباز دشمن ================= */
const TYPES = {
  soldier: {
    hp: 58, speed: 2.9, dmg: 9, range: 2.05, scale: 1,
    tunic: '#5b2a2a', trim: '#c99a52', helmet: '#8b7d68', name: 'سرباز ماد',
  },
  guard: {
    hp: 82, speed: 3.25, dmg: 11, range: 2.0, scale: 0.96,
    tunic: '#3f3a52', trim: '#9c7f4a', helmet: '#6f7484', name: 'جاویدان',
  },
  captain: {
    hp: 170, speed: 2.35, dmg: 17, range: 2.35, scale: 1.32,
    tunic: '#6d1f26', trim: '#e0b262', helmet: '#c19a4e', name: 'سردار',
  },
};

export class Enemy {
  constructor(type, position) {
    this.type = type;
    this.cfg = TYPES[type] || TYPES.soldier;
    this.hp = this.cfg.hp;
    this.maxHp = this.cfg.hp;
    this.radius = 0.55 * this.cfg.scale;
    this.state = 'spawn';
    this.t = 0;
    this.dead = false;
    this.remove = false;
    this.dir = new THREE.Vector2(0, 1);
    this.facing = 0;
    this.knock = new THREE.Vector3();
    this.hitFlash = 0;
    this.cooldown = 0;
    this.struck = false;
    this.tint = new THREE.Color(this.cfg.tunic);

    const root = new THREE.Group();
    root.position.copy(position);
    root.scale.setScalar(this.cfg.scale);
    this.root = root;

    const skin = new THREE.MeshStandardMaterial({ color: '#b98462', roughness: 0.8 });
    const tunic = new THREE.MeshStandardMaterial({ color: this.cfg.tunic, roughness: 0.85 });
    const trim = new THREE.MeshStandardMaterial({ color: this.cfg.trim, metalness: 0.7, roughness: 0.45 });
    const helmet = new THREE.MeshStandardMaterial({ color: this.cfg.helmet, metalness: 0.8, roughness: 0.35 });
    const leather = new THREE.MeshStandardMaterial({ color: '#33251b', roughness: 0.92 });
    const steel = new THREE.MeshStandardMaterial({ color: '#b9c2c9', metalness: 0.9, roughness: 0.25 });
    this.mats = [skin, tunic, trim, helmet, leather, steel];

    const body = new THREE.Group();
    root.add(body);
    this.body = body;

    this.legs = [];
    const legGeo = new THREE.CylinderGeometry(0.1, 0.08, 0.8, 7);
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.13, 0.82, 0);
      const leg = new THREE.Mesh(legGeo, leather);
      leg.position.y = -0.4; leg.castShadow = true;
      pivot.add(leg);
      body.add(pivot);
      this.legs.push(pivot);
    }

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.66, 10), tunic);
    torso.position.y = 1.13; torso.castShadow = true; body.add(torso);

    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.34, 10), leather);
    skirt.position.y = 0.76; skirt.castShadow = true; body.add(skirt);

    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 5, 14), trim);
    sash.rotation.x = Math.PI / 2; sash.position.y = 0.94; body.add(sash);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 6), skin);
    neck.position.y = 1.48; body.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin);
    head.position.y = 1.64; head.castShadow = true; body.add(head);
    this.head = head;

    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), helmet);
    helm.position.y = 1.67; body.add(helm);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.3, 5), helmet);
    crest.position.y = 1.9; body.add(crest);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 8), new THREE.MeshStandardMaterial({ color: '#241a13', roughness: 1 }));
    beard.position.set(0, 1.52, 0.05); body.add(beard);

    // دست راست با نیزه
    const armR = new THREE.Group();
    armR.position.set(0.32, 1.36, 0);
    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.56, 7), tunic);
    armMesh.position.y = -0.28; armMesh.castShadow = true;
    armR.add(armMesh);
    body.add(armR);
    this.armR = armR;

    const spear = new THREE.Group();
    spear.position.set(0, -0.55, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 2.15, 6), leather);
    shaft.rotation.x = 0.35; shaft.position.y = -0.15; shaft.castShadow = true;
    spear.add(shaft);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 5), steel);
    blade.position.set(0, 0.88, 0.35); blade.rotation.x = 0.35;
    spear.add(blade);
    this.spear = spear;
    armR.add(spear);

    // دست چپ با سپر
    const armL = new THREE.Group();
    armL.position.set(-0.32, 1.36, 0);
    const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.54, 7), tunic);
    armLMesh.position.y = -0.27; armLMesh.castShadow = true;
    armL.add(armLMesh);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14), leather);
    shield.rotation.z = Math.PI / 2;
    shield.position.set(-0.06, -0.42, 0.06);
    shield.castShadow = true;
    armL.add(shield);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), trim);
    boss.position.set(-0.1, -0.42, 0.06);
    armL.add(boss);
    body.add(armL);
    this.armL = armL;
    this.armL.rotation.x = -0.35;

    if (type === 'captain') {
      const capeGeo = new THREE.PlaneGeometry(0.5, 1.0, 3, 5);
      capeGeo.translate(0, -0.5, 0);
      const cape = new THREE.Mesh(capeGeo, new THREE.MeshStandardMaterial({ color: '#4a1418', side: THREE.DoubleSide, roughness: 0.85 }));
      cape.position.set(0, 1.42, -0.16);
      cape.rotation.x = 0.2;
      body.add(cape);
      this.cape = cape;
      const aura = new THREE.PointLight(0xff7a4a, 1.4, 4, 2);
      aura.position.y = 1.2;
      root.add(aura);
    }

    root.position.y = -1.6;
    this.phase = Math.random() * 6;
    this.scaleGoal = 1;
  }

  hurt(amount, fromDir) {
    if (this.dead) return false;
    this.hp -= amount;
    this.hitFlash = 0.16;
    if (fromDir) {
      this.knock.x += fromDir.x * 0.55;
      this.knock.z += fromDir.z * 0.55;
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.die();
      return true;
    }
    return false;
  }

  die() {
    this.dead = true;
    this.state = 'dead';
    this.t = 0;
    this.mats.forEach((m) => { m.transparent = true; });
  }

  update(dt, ctx) {
    this.t += dt;
    const { playerPos } = ctx;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.struck = false;

    // درخشش ضربه
    this.mats.forEach((m) => {
      if (!m.emissive) return;
      if (this.hitFlash > 0) {
        m.emissive.setRGB(1, 0.3, 0.2);
        m.emissiveIntensity = 1.4;
      } else if (this.type === 'captain') {
        m.emissive.setRGB(0.16, 0.05, 0.02);
        m.emissiveIntensity = 0.4;
      } else {
        m.emissiveIntensity = 0;
      }
    });

    if (this.state === 'dead') {
      this.root.rotation.z = Math.min(1.45, this.root.rotation.z + dt * 4.2);
      this.root.position.y -= dt * (0.45 + this.t * 0.7);
      const o = Math.max(0, 1 - this.t * 0.85);
      this.mats.forEach((m) => { m.opacity = o; });
      if (this.t > 1.5) this.remove = true;
      return;
    }

    if (this.state === 'spawn') {
      const k = Math.min(1, this.t / 0.7);
      this.root.position.y = THREE.MathUtils.lerp(-1.6, 0, ease(k));
      this.root.rotation.y = this.facing;
      if (k >= 1) { this.state = 'chase'; this.t = 0; }
      return;
    }

    const dx = playerPos.x - this.root.position.x;
    const dz = playerPos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);
    const targetAngle = Math.atan2(dx, dz);
    this.facing = lerpAngle(this.facing, targetAngle, dt * 7);
    this.root.rotation.y = this.facing;

    // فاصله‌گیری از همرزمان
    let sepX = 0, sepZ = 0;
    for (const o of ctx.others) {
      if (o === this || o.removed) continue;
      const ox = this.root.position.x - o.root.position.x;
      const oz = this.root.position.z - o.root.position.z;
      const d2 = ox * ox + oz * oz;
      const minD = this.radius + o.radius + 0.15;
      if (d2 < minD * minD && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        sepX += (ox / d) * (minD - d) * 3.4;
        sepZ += (oz / d) * (minD - d) * 3.4;
      }
    }

    let moveSpeed = 0;
    if (this.state === 'chase') {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (dist > this.cfg.range * 0.92) {
        moveSpeed = this.cfg.speed;
      } else if (this.cooldown <= 0) {
        this.state = 'windup';
        this.t = 0;
      }
    } else if (this.state === 'windup') {
      if (this.t > 0.62) { this.state = 'strike'; this.t = 0; this.struck = true; }
    } else if (this.state === 'strike') {
      if (this.t > 0.2) { this.state = 'recover'; this.t = 0; }
    } else if (this.state === 'recover') {
      if (this.t > 0.68) { this.state = 'chase'; this.t = 0; this.cooldown = 0.5 + Math.random() * 0.5; }
    }

    // حرکت
    const nx = dist > 0.001 ? dx / dist : 0;
    const nz = dist > 0.001 ? dz / dist : 0;
    const lunge = this.state === 'strike' ? 5.2 : 0;
    const knockFade = Math.exp(-dt * 7.5);
    this.knock.x *= knockFade; this.knock.z *= knockFade;

    const vx = nx * moveSpeed + sepX + nx * lunge + this.knock.x;
    const vz = nz * moveSpeed + sepZ + nz * lunge + this.knock.z;
    this.root.position.x += vx * dt;
    this.root.position.z += vz * dt;

    // محدودهٔ میدان
    const r = Math.hypot(this.root.position.x, this.root.position.z);
    if (r > 27.5) {
      this.root.position.x *= 27.5 / r;
      this.root.position.z *= 27.5 / r;
    }

    // انیمیشن
    this.phase += dt * (moveSpeed > 0.1 ? 7.4 : 2.6);
    const sw = Math.sin(this.phase);
    this.legs[0].rotation.x = sw * (moveSpeed > 0.1 ? 0.62 : 0.05);
    this.legs[1].rotation.x = -sw * (moveSpeed > 0.1 ? 0.62 : 0.05);
    this.body.position.y = Math.abs(sw) * 0.03;

    if (this.state === 'windup') {
      const k = Math.min(1, this.t / 0.62);
      this.armR.rotation.x = THREE.MathUtils.lerp(0, 1.7, ease(k));
      this.body.rotation.x = -0.12 * k;
      this.body.rotation.z = 0;
    } else if (this.state === 'strike') {
      const k = Math.min(1, this.t / 0.2);
      this.armR.rotation.x = THREE.MathUtils.lerp(1.7, -0.95, ease(k));
      this.body.rotation.x = THREE.MathUtils.lerp(-0.12, 0.24, k);
    } else {
      const k = this.state === 'recover' ? Math.min(1, this.t / 0.3) : 1;
      this.armR.rotation.x = THREE.MathUtils.lerp(-0.95, 0.1, this.state === 'recover' ? k : 1);
      this.body.rotation.x *= 0.9;
      this.body.rotation.z = Math.sin(this.phase * 0.5) * 0.03;
    }
    this.armL.rotation.x = -0.35 - Math.sin(this.phase) * 0.06;
  }
}

export { TYPES };