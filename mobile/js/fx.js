import * as THREE from 'three';

/* جلوه‌های بصری: ذرات، شمشیرکِش، حلقهٔ ضربه */

const MAX = 900;

export function createFX(scene) {
  /* ---------- ذرات ---------- */
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  const size = new Float32Array(MAX);
  const alpha = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
      varying float vAlpha; varying vec3 vColor;
      void main() {
        vAlpha = aAlpha; vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (260.0 / max(-mv.z, 0.001));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      varying float vAlpha; varying vec3 vColor;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = length(d);
        float glow = smoothstep(0.5, 0.0, r);
        glow = pow(glow, 1.7);
        gl_FragColor = vec4(vColor, glow * vAlpha);
        if (gl_FragColor.a < 0.004) discard;
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);

  const particles = [];
  for (let i = 0; i < MAX; i++) {
    particles.push({ alive: false, life: 0, max: 1, vx: 0, vy: 0, vz: 0, grav: 0, drag: 0.98, size: 1 });
  }
  let cursor = 0;

  const palette = new THREE.Color();

  function burst(origin, opts = {}) {
    const {
      count = 16, color = 0xffc070, speed = 3.4, spread = 0.3, up = 1.4,
      size: psize = 0.055, life = 0.8, gravity = 6, dragY = 0.99, jitter = 1,
    } = opts;
    palette.set(color);
    for (let i = 0; i < count; i++) {
      const p = particles[cursor];
      const idx = cursor;
      cursor = (cursor + 1) % MAX;
      p.alive = true;
      p.life = p.max = life * (0.65 + Math.random() * 0.7);
      p.vx = (Math.random() - 0.5) * speed * jitter;
      p.vy = Math.random() * speed * 0.8 + up;
      p.vz = (Math.random() - 0.5) * speed * jitter;
      p.grav = gravity;
      p.drag = dragY;
      p.size = psize * (0.6 + Math.random() * 0.9);
      pos[idx * 3] = origin.x + (Math.random() - 0.5) * spread;
      pos[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * spread;
      pos[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * spread;
      const c = palette.clone().offsetHSL((Math.random() - 0.5) * 0.05, 0, (Math.random() - 0.35) * 0.28);
      col[idx * 3] = c.r; col[idx * 3 + 1] = c.g; col[idx * 3 + 2] = c.b;
      size[idx] = p.size;
      alpha[idx] = 1;
    }
    geo.attributes.aColor.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }

  /* ---------- شمشیرکِش (کمان ضربه) ---------- */
  const slashTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.55, 'rgba(255,240,210,.15)');
    grad.addColorStop(1, 'rgba(255,210,140,.9)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const slashPool = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 2.15, 32, 1, 0, Math.PI * 0.95),
      new THREE.MeshBasicMaterial({
        map: slashTex, color: 0xffe2b0, transparent: true, opacity: 0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    m.visible = false;
    m.renderOrder = 6;
    scene.add(m);
    slashPool.push({ mesh: m, t: 0, active: false, dir: 1 });
  }
  let slashCursor = 0;

  function slash(position, angle, dir = 1) {
    const s = slashPool[slashCursor];
    slashCursor = (slashCursor + 1) % slashPool.length;
    s.mesh.position.copy(position);
    s.mesh.rotation.set(-Math.PI / 2 + 0.32, 0, 0);
    s.mesh.rotation.y = angle;
    s.mesh.scale.setScalar(1);
    s.mesh.visible = true;
    s.mesh.material.opacity = 0.95;
    s.t = 0;
    s.active = true;
    s.dir = dir;
  }

  /* ---------- حلقهٔ موج ---------- */
  const rings = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.15, 48, 1),
      new THREE.MeshBasicMaterial({
        color: 0xffc27a, transparent: true, opacity: 0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    rings.push({ mesh: m, t: 0, active: false, max: 1, scale: 8 });
  }
  let ringCursor = 0;

  function ring(position, color = 0xffc27a, size = 8, dur = 0.9) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.mesh.position.copy(position);
    r.mesh.position.y = 0.06;
    r.mesh.material.color.set(color);
    r.mesh.visible = true;
    r.mesh.scale.setScalar(0.4);
    r.mesh.material.opacity = 0.85;
    r.t = 0;
    r.max = dur;
    r.scale = size;
    r.active = true;
  }

  /* ---------- به‌روزرسانی ---------- */
  function update(dt) {
    let dirty = false;
    for (let i = 0; i < MAX; i++) {
      const p = particles[i];
      if (!p.alive) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        alpha[i] = 0;
        continue;
      }
      p.vy -= p.grav * dt;
      p.vx *= p.drag; p.vz *= p.drag;
      pos[i * 3] += p.vx * dt;
      pos[i * 3 + 1] += p.vy * dt;
      pos[i * 3 + 2] += p.vz * dt;
      if (pos[i * 3 + 1] < 0.03) {
        pos[i * 3 + 1] = 0.03;
        p.vy *= -0.28;
        p.vx *= 0.7; p.vz *= 0.7;
      }
      alpha[i] = Math.min(1, p.life / (p.max * 0.85));
    }
    if (dirty) {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aAlpha.needsUpdate = true;
    }

    slashPool.forEach((s) => {
      if (!s.active) return;
      s.t += dt;
      const k = s.t / 0.26;
      if (k >= 1) { s.active = false; s.mesh.visible = false; return; }
      s.mesh.material.opacity = (1 - k) * 0.95;
      s.mesh.scale.setScalar(0.82 + k * 0.5);
      s.mesh.rotation.z += s.dir * dt * 9;
    });

    rings.forEach((r) => {
      if (!r.active) return;
      r.t += dt;
      const k = r.t / r.max;
      if (k >= 1) { r.active = false; r.mesh.visible = false; return; }
      r.mesh.scale.setScalar(0.4 + k * r.scale);
      r.mesh.material.opacity = (1 - k) * 0.7;
    });
  }

  return { burst, slash, ring, update, points };
}