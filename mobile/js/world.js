import * as THREE from 'three';

/* ---------------------------------------------------------------
   ساخت دنیای پاسارگاد: آسمان، دشت، ستون‌ها، دروازه، آتشدان‌ها، پرچم‌ها
   همهٔ هندسه و بافت‌ها به‌صورت رویه‌ای (procedural) ساخته می‌شوند.
----------------------------------------------------------------*/

const PAL = {
  sandLight: '#d8b98d',
  sandDeep: '#b08a5c',
  stone: '#c8b394',
  stoneDark: '#8e7a60',
  bronze: '#c08b3e',
  fire: '#ff9a3c',
};

const rand = (a, b) => a + Math.random() * (b - a);

function canvasTexture(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat !== 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
  }
  return tex;
}

/* ---------- بافت‌ها ---------- */

function makeFloorTexture() {
  return canvasTexture(1024, (ctx, S) => {
    const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.05, S / 2, S / 2, S * 0.72);
    g.addColorStop(0, '#cdb08a');
    g.addColorStop(0.55, '#b89770');
    g.addColorStop(1, '#8f7150');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // دانه‌بندی سنگ
    for (let i = 0; i < 24000; i++) {
      const x = Math.random() * S, y = Math.random() * S;
      const a = Math.random() * 0.1;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,240,215,${a})` : `rgba(70,50,30,${a})`;
      ctx.fillRect(x, y, 2, 2);
    }

    const cx = S / 2, cy = S / 2;
    // حلقه‌های سنگی
    for (let r = 60; r < S * 0.5; r += 58) {
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(74, 54, 34, .38)';
      ctx.lineWidth = 5;
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255, 238, 205, .18)';
      ctx.lineWidth = 2;
      ctx.arc(cx, cy, r - 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // پرتوهای شعاعی
    ctx.strokeStyle = 'rgba(78, 58, 38, .3)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 62, cy + Math.sin(a) * 62);
      ctx.lineTo(cx + Math.cos(a) * S * 0.48, cy + Math.sin(a) * S * 0.48);
      ctx.stroke();
    }
    // گل‌های نیلوفر روی حلقه میانی
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = cx + Math.cos(a) * S * 0.335, y = cy + Math.sin(a) * S * 0.335;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      for (let p = 0; p < 8; p++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.ellipse(0, -13, 5, 13, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 236, 198, .16)';
        ctx.fill();
      }
      ctx.restore();
    }
    // نشان مرکزی: خورشید بال‌دار انتزاعی
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(255, 232, 190, .34)';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 4;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 58, Math.sin(a) * 58);
      ctx.lineTo(Math.cos(a) * (i % 2 ? 72 : 84), Math.sin(a) * (i % 2 ? 72 : 84));
      ctx.stroke();
    }
    ctx.restore();
  });
}

function makeStoneTexture() {
  return canvasTexture(512, (ctx, S) => {
    ctx.fillStyle = '#c3ab8a';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) {
      const a = Math.random() * 0.16;
      ctx.fillStyle = Math.random() > 0.45 ? `rgba(255,246,225,${a})` : `rgba(90,68,44,${a})`;
      const r = Math.random() * 3 + 1;
      ctx.beginPath(); ctx.arc(Math.random() * S, Math.random() * S, r, 0, 7); ctx.fill();
    }
    // درزهای سنگ‌تراشی
    ctx.strokeStyle = 'rgba(84, 62, 40, .22)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < S; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
    }
  }, 1);
}

function makeFluteTexture() {
  return canvasTexture(256, (ctx, S) => {
    const g = ctx.createLinearGradient(0, 0, S, 0);
    g.addColorStop(0, '#a8906d');
    g.addColorStop(0.5, '#d3bb95');
    g.addColorStop(1, '#a8906d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) {
      const gg = ctx.createLinearGradient(x, 0, x + 16, 0);
      gg.addColorStop(0, 'rgba(60,42,26,.28)');
      gg.addColorStop(0.42, 'rgba(255,244,220,.22)');
      gg.addColorStop(1, 'rgba(60,42,26,.3)');
      ctx.fillStyle = gg; ctx.fillRect(x, 0, 16, S);
    }
  }, 1);
}

function makeBannerTexture() {
  return canvasTexture(512, (ctx, S) => {
    const g = ctx.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, '#1f4f52');
    g.addColorStop(0.5, '#2c6d6b');
    g.addColorStop(1, '#1a3f45');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    // نوارهای طلایی کناره
    ctx.fillStyle = 'rgba(214, 168, 92, .9)';
    ctx.fillRect(0, 0, S, 16); ctx.fillRect(0, S - 16, S, 16);
    ctx.fillRect(0, 0, 14, S); ctx.fillRect(S - 14, 0, 14, S);
    // خورشید بال‌دار
    ctx.save(); ctx.translate(S / 2, S * 0.44);
    ctx.strokeStyle = 'rgba(240, 200, 130, .92)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 5; i++) {
        const y = -20 + i * 14;
        ctx.beginPath();
        ctx.moveTo(s * 58, y);
        ctx.quadraticCurveTo(s * (120 - i * 6), y - 16, s * (168 - i * 12), y + 4);
        ctx.stroke();
      }
    }
    ctx.restore();
    // ردیف سربازان نقش‌برجسته
    ctx.fillStyle = 'rgba(12, 32, 34, .5)';
    for (let i = 0; i < 7; i++) {
      const x = 46 + i * 62;
      ctx.beginPath(); ctx.arc(x, S * 0.74, 12, 0, 7); ctx.fill();
      ctx.fillRect(x - 11, S * 0.76, 22, 58);
      ctx.fillRect(x - 2, S * 0.62, 4, 26);
    }
  });
}

function makeGlowTexture() {
  return canvasTexture(256, (ctx, S) => {
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,226,170,.72)');
    g.addColorStop(0.55, 'rgba(255,160,60,.24)');
    g.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  });
}

function makeFlameTexture() {
  return canvasTexture(256, (ctx, S) => {
    ctx.clearRect(0, 0, S, S);
    const g = ctx.createRadialGradient(S / 2, S * 0.66, S * 0.02, S / 2, S * 0.58, S * 0.48);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.28, 'rgba(255,214,120,.95)');
    g.addColorStop(0.6, 'rgba(255,130,40,.5)');
    g.addColorStop(1, 'rgba(190, 50, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(S / 2, S * 0.04);
    ctx.bezierCurveTo(S * 0.92, S * 0.42, S * 0.82, S * 0.92, S / 2, S * 0.97);
    ctx.bezierCurveTo(S * 0.18, S * 0.92, S * 0.08, S * 0.42, S / 2, S * 0.04);
    ctx.fill();
  });
}

/* ---------- قطعات معماری ---------- */

function makeColumn(stoneTex, fluteTex, height = 9, broken = false) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex, bumpMap: stoneTex, bumpScale: 0.12,
    color: '#cbb693', roughness: 0.9, metalness: 0.03,
  });
  const flutedMat = new THREE.MeshStandardMaterial({
    map: fluteTex, bumpMap: fluteTex, bumpScale: 0.16, color: '#cdb795', roughness: 0.86,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 2.1), stoneMat);
  base.position.y = 0.25; base.castShadow = base.receiveShadow = true; g.add(base);

  const torus = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 0.3, 24), stoneMat);
  torus.position.y = 0.6; torus.castShadow = true; g.add(torus);

  const h = broken ? height * rand(0.35, 0.7) : height;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, h, 22, 1, false), flutedMat);
  shaft.position.y = 0.75 + h / 2; shaft.castShadow = true; shaft.receiveShadow = true; g.add(shaft);

  const capY = 0.75 + h;
  if (!broken) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.68, 0.45, 22), stoneMat);
    cap.position.y = capY + 0.22; cap.castShadow = true; g.add(cap);

    // سرستون دوگانه (نمادی از گاو بال‌دار)
    const abacus = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.34, 1.5), stoneMat);
    abacus.position.y = capY + 0.6; abacus.castShadow = true; g.add(abacus);
    for (const s of [-1, 1]) {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.6, 0.95), stoneMat);
      head.position.set(s * 0.62, capY + 0.98, 0.1); head.castShadow = true; g.add(head);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 7), stoneMat);
      horn.position.set(s * 0.62, capY + 1.32, -0.02); horn.rotation.z = s * 0.45; g.add(horn);
    }
  } else {
    const jag = new THREE.Mesh(new THREE.ConeGeometry(0.72, rand(0.5, 1.3), 7), flutedMat);
    jag.position.y = capY + 0.3; jag.rotation.y = rand(0, 3); g.add(jag);
  }
  return g;
}

function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.6 * scale, 6),
    new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: 1 })
  );
  trunk.position.y = 0.8 * scale; trunk.castShadow = true; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2c4432', roughness: 1, flatShading: true });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry((1.15 - i * 0.28) * scale, (2.6 - i * 0.5) * scale, 7), leafMat);
    cone.position.y = (1.7 + i * 0.95) * scale;
    cone.castShadow = true;
    g.add(cone);
  }
  return g;
}

function makeAltar(idx) {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#9c907f', roughness: 0.86, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#c6923f', roughness: 0.34, metalness: 0.85, emissive: '#3a2205', emissiveIntensity: 0.6 });

  const step = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.15, 0.34, 8), stoneMat);
  step.position.y = 0.17; step.castShadow = step.receiveShadow = true; g.add(step);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.5, 1.62), stoneMat);
  plinth.position.y = 1.05; plinth.castShadow = plinth.receiveShadow = true; g.add(plinth);

  const band = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.7), goldMat);
  band.position.y = 1.52; g.add(band);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.58, 0.62, 20), stoneMat);
  bowl.position.y = 2.05; bowl.castShadow = true; g.add(bowl);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 8, 28), goldMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 2.36; g.add(rim);

  // شعله: چند صفحهٔ همیشه‌روبه‌ی دوربین
  const flameTex = makeFlameTexture();
  const flames = new THREE.Group();
  flames.position.y = 2.42;
  const flameMats = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: flameTex, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, opacity: 0, side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), mat);
    m.rotation.y = (i / 4) * Math.PI;
    m.position.y = 1.1;
    flames.add(m);
    flameMats.push(mat);
  }
  g.add(flames);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), color: 0xffa04a, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
  }));
  halo.scale.setScalar(7);
  halo.position.y = 3.3;
  g.add(halo);

  const light = new THREE.PointLight(0xff9a45, 0, 22, 1.8);
  light.position.y = 3.1;
  g.add(light);

  // ستون نور (پس از روشن شدن)
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffb45c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.5, 26, 12, 1, true), beamMat);
  beam.position.y = 13.5;
  g.add(beam);

  // ذغال‌های درخشان
  const coalMat = new THREE.MeshStandardMaterial({ color: '#2a1a10', emissive: '#ff6a1a', emissiveIntensity: 0, roughness: 0.9 });
  const coals = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 8), coalMat);
  coals.scale.y = 0.28; coals.position.y = 2.3; g.add(coals);

  const marker = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture(), color: 0xffd79a, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.3,
  }));
  marker.scale.setScalar(1.5);
  marker.position.y = 4.4;
  g.add(marker);

  const ringMark = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 2.72, 48),
    new THREE.MeshBasicMaterial({ color: 0xffb45c, transparent: true, opacity: 0.14, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  ringMark.rotation.x = -Math.PI / 2; ringMark.position.y = 0.03; g.add(ringMark);

  return { group: g, flames, flameMats, halo, light, beam, beamMat, coals, coalMat, ringMark, marker, flamesGroup: flames };
}


function makeBrazier(glowTex, flameTex, phase) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: '#8c8072', roughness: 0.9 });
  const bronze = new THREE.MeshStandardMaterial({ color: '#b4833f', metalness: 0.85, roughness: 0.35, emissive: '#2a1704', emissiveIntensity: 0.5 });

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.24, 10), stone);
  foot.position.y = 0.12; foot.castShadow = true; g.add(foot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 1.0, 10), stone);
  stem.position.y = 0.74; stem.castShadow = true; g.add(stem);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.26, 0.34, 14), bronze);
  bowl.position.y = 1.4; bowl.castShadow = true; g.add(bowl);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 6, 18), bronze);
  lip.rotation.x = Math.PI / 2; lip.position.y = 1.56; g.add(lip);

  const flame = new THREE.Sprite(new THREE.SpriteMaterial({
    map: flameTex, color: 0xffcf8a, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.95,
  }));
  flame.scale.set(0.95, 1.6, 1);
  flame.position.y = 2.1;
  g.add(flame);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff9a45, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.5,
  }));
  halo.scale.setScalar(3.4);
  halo.position.y = 1.9;
  g.add(halo);

  const light = new THREE.PointLight(0xff9243, 5.5, 13, 1.9);
  light.position.y = 2.0;
  g.add(light);

  return { group: g, flame, halo, light, phase };
}

/* ---------- آسمان ---------- */

function makeSky() {
  const uniforms = {
    top: { value: new THREE.Color('#060c20') },
    mid: { value: new THREE.Color('#2b2340') },
    horizon: { value: new THREE.Color('#d97a3f') },
    sunDir: { value: new THREE.Vector3(0.62, 0.1, -0.78).normalize() },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(horizon, mid, smoothstep(0.46, 0.62, h));
        col = mix(col, top, smoothstep(0.58, 0.94, h));
        float sun = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += vec3(1.0, 0.55, 0.22) * pow(sun, 24.0) * 1.6;
        col += vec3(1.0, 0.42, 0.16) * pow(sun, 4.0) * 0.13;
        // ابرهای نازک نوارِ افق
        float band = smoothstep(0.48, 0.545, h) * (1.0 - smoothstep(0.545, 0.60, h));
        col += vec3(0.5, 0.28, 0.18) * band * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 40, 24), mat);
  sky.frustumCulled = false;
  return sky;
}

/* ---------- ساخت کل دنیا ---------- */

export function buildWorld(scene) {
  const world = { altars: [], banners: [], elapsed: 0, group: new THREE.Group() };
  scene.add(world.group);
  const root = world.group;

  const stoneTex = makeStoneTexture();
  const fluteTex = makeFluteTexture();
  const glowTex = makeGlowTexture();

  // آسمان و ستاره‌ها
  const sky = makeSky();
  root.add(sky);
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * Math.PI * 2;
    const el = Math.random() * 0.75 + 0.12;
    const r = 390;
    starPos.push(Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r, Math.sin(a) * Math.cos(el) * r);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xcfe0ff, size: 1.9, sizeAttenuation: true, transparent: true, opacity: 0.62, depthWrite: false,
  }));
  root.add(stars);

  // خورشید در افق
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xffc98a, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.85,
  }));
  sunSprite.scale.setScalar(130);
  sunSprite.position.set(232, 40, -292);
  root.add(sunSprite);

  // مه
  scene.fog = new THREE.FogExp2(0x3a2b26, 0.0125);

  // ---------------- زمین ----------------
  const terrainGeo = new THREE.PlaneGeometry(420, 420, 130, 130);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = [];
  const cSand = new THREE.Color('#c8a87e');
  const cDune = new THREE.Color('#a9855c');
  const cRock = new THREE.Color('#7d6650');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.hypot(x, z);
    let h = Math.sin(x * 0.045) * Math.cos(z * 0.038) * 2.2
          + Math.sin(x * 0.13 + z * 0.07) * 0.9
          + Math.cos(z * 0.021 - 1.3) * 1.6;
    const flat = THREE.MathUtils.clamp((d - 30) / 26, 0, 1);
    h *= flat;
    h += Math.max(0, d - 95) * 0.055 * (0.6 + Math.sin(x * 0.02) * 0.4);
    pos.setY(i, h);
    const t = THREE.MathUtils.clamp((h - 0.5) / 6, 0, 1);
    const c = cSand.clone().lerp(cDune, Math.random() * 0.35 + t * 0.4).lerp(cRock, t * 0.5);
    colors.push(c.r, c.g, c.b);
  }
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.98, metalness: 0,
  }));
  terrain.receiveShadow = true;
  root.add(terrain);

  // ---------------- کف سنگی میدان ----------------
  const floorTex = makeFloorTexture();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(27, 96),
    new THREE.MeshStandardMaterial({
      map: floorTex, bumpMap: floorTex, bumpScale: 0.05,
      roughness: 0.82, metalness: 0.05, color: '#ffffff',
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  root.add(floor);

  const rimRing = new THREE.Mesh(
    new THREE.TorusGeometry(27.1, 0.45, 8, 110),
    new THREE.MeshStandardMaterial({ map: stoneTex, color: '#a89070', roughness: 0.9 })
  );
  rimRing.rotation.x = -Math.PI / 2; rimRing.position.y = 0.12;
  root.add(rimRing);

  // ---------------- ستون‌ها ----------------
  const colPositions = [];
  for (let i = 0; i < 6; i++) {
    const z = -20 + i * 8.4;
    colPositions.push([-19.5 + Math.sin(i) * 0.6, z, 0]);
    colPositions.push([19.5 - Math.sin(i * 1.7) * 0.7, z + 3.2, Math.PI]);
  }
  colPositions.push([-10.5, -26.5, 0.2], [10.5, -26.5, -0.2], [-14, 25.5, 0], [14, 25.5, 0]);
  colPositions.forEach(([x, z, ry], i) => {
    const col = makeColumn(stoneTex, fluteTex, 9 + (i % 3) * 0.8, i % 5 === 4);
    col.position.set(x, 0, z);
    col.rotation.y = ry;
    root.add(col);
  });

  // ---------------- پلکان و دروازهٔ شمالی ----------------
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex, bumpMap: stoneTex, bumpScale: 0.1, color: '#bda884', roughness: 0.9,
  });
  for (let i = 0; i < 6; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(30 - i * 1.6, 0.34, 1.3), stoneMat);
    step.position.set(0, 0.17 + i * 0.34, -31 - i * 1.25);
    step.receiveShadow = true; step.castShadow = true;
    root.add(step);
  }
  for (const s of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 10.5, 3.4), stoneMat);
    pier.position.set(s * 9.5, 5.2, -38.5);
    pier.castShadow = true; pier.receiveShadow = true;
    root.add(pier);
    const bull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 3.6), stoneMat);
    bull.position.set(s * 9.5, 10.9, -38.2);
    bull.castShadow = true;
    root.add(bull);
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 1.5), stoneMat);
    head.position.set(s * 9.5, 12.1, -39.6);
    head.castShadow = true;
    root.add(head);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(22.6, 1.5, 3.9), stoneMat);
  lintel.position.set(0, 12.5, -38.5);
  lintel.castShadow = true;
  root.add(lintel);

  // نقش خورشید بال‌دار روی دروازه
  const relief = new THREE.Mesh(
    new THREE.PlaneGeometry(9.5, 3.6),
    new THREE.MeshBasicMaterial({ map: makeGlowTexture(), color: 0xffc98a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  relief.position.set(0, 12.4, -36.5);
  root.add(relief);
  const reliefGlow = new THREE.PointLight(0xffb060, 6, 40, 2);
  reliefGlow.position.set(0, 11, -34);
  root.add(reliefGlow);

  // ---------------- آتشدان‌ها ----------------
  const altarSpots = [
    [0, -16.5], [17.5, 2.5], [-17.5, 2.5], [0, 19.5],
  ];
  altarSpots.forEach(([x, z], i) => {
    const a = makeAltar(i);
    a.group.position.set(x, 0, z);
    a.group.rotation.y = Math.atan2(-x, -z) * -0.4;
    root.add(a.group);
    world.altars.push({
      index: i,
      position: new THREE.Vector3(x, 0, z),
      lit: false,
      litAmount: 0,
      ...a,
    });
  });

  // ---------------- پرچم‌ها ----------------
  const bannerTex = makeBannerTexture();
  const bannerPositions = [
    [-24, 12], [24, 12], [-24, -12], [24, -12], [-8, 27], [8, 27],
  ];
  bannerPositions.forEach(([x, z], i) => {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 9, 8),
      new THREE.MeshStandardMaterial({ color: '#6b4c2a', roughness: 0.8, metalness: 0.3 })
    );
    pole.position.y = 4.5; pole.castShadow = true; g.add(pole);

    const spear = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.6, 6),
      new THREE.MeshStandardMaterial({ color: '#d8ac5c', metalness: 0.9, roughness: 0.25 })
    );
    spear.position.y = 9.2; g.add(spear);

    const geo = new THREE.PlaneGeometry(2.9, 5.6, 18, 10);
    const mat = new THREE.MeshStandardMaterial({
      map: bannerTex, side: THREE.DoubleSide, roughness: 0.85,
      transparent: true, alphaTest: 0.02, emissive: '#0d2a2b', emissiveIntensity: 0.5,
    });
    mat.userData.phase = i * 0.8;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      mat.userData.shader = shader;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w = (position.x + 1.45) / 2.9;
         transformed.z += sin(uTime * 2.2 + position.y * 1.1 + uTime) * 0.22 * w;
         transformed.x += sin(uTime * 1.4 + position.y * 0.7) * 0.06 * w;`
      );
    };
    const cloth = new THREE.Mesh(geo, mat);
    cloth.position.set(1.5, 6.1, 0);
    cloth.castShadow = true;
    g.add(cloth);
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(-x, -z) * 0.3;
    root.add(g);
    world.banners.push(mat);
  });

  // ---------------- مشعل‌های میدان ----------------
  const flameTex = makeFlameTexture();
  world.braziers = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.42;
    const r = 24.4;
    const br = makeBrazier(glowTex, flameTex, i * 1.37);
    br.group.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    root.add(br.group);
    world.braziers.push(br);
  }

  // ---------------- درختان سرو ----------------
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = rand(30, 62);
    const t = makeTree(rand(0.8, 1.5));
    t.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    t.rotation.y = rand(0, 6.28);
    root.add(t);
  }

  // ---------------- کوه‌های دوردست ----------------
  const mtnMat = new THREE.MeshStandardMaterial({ color: '#4b3b3c', roughness: 1, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand(-0.05, 0.05);
    const r = rand(150, 215);
    const h = rand(22, 62);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(26, 54), h, rand(4, 6), 1), mtnMat);
    m.position.set(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r);
    m.rotation.y = rand(0, 3);
    root.add(m);
  }

  // ---------------- نورها ----------------
  const hemi = new THREE.HemisphereLight(0x8a9dd6, 0x4a3120, 0.46);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffa860, 2.7);
  sun.position.set(48, 30, -58);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 170;
  sun.shadow.camera.left = -42;
  sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.035;
  scene.add(sun);
  world.sun = sun;

  const fill = new THREE.DirectionalLight(0x5f7cc4, 0.52);
  fill.position.set(-40, 18, 40);
  scene.add(fill);

  // گرد و غبار معلق
  const dustCount = 1300;
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(dustCount * 3);
  const dSeed = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.pow(Math.random(), 0.6) * 55;
    dp[i * 3] = Math.cos(a) * r;
    dp[i * 3 + 1] = Math.random() * 14 + 0.2;
    dp[i * 3 + 2] = Math.sin(a) * r;
    dSeed[i] = Math.random();
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffd9a8, size: 0.075, transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  root.add(dust);
  world.dust = dust;
  world.dustSeed = dSeed;

  // ---------------- به‌روزرسانی ----------------
  world.setLit = (index, instant = false) => {
    const a = world.altars[index];
    if (!a || a.lit) return;
    a.lit = true;
    if (instant) a.litAmount = 1;
  };

  const tmpVec = new THREE.Vector3();
  world.update = (dt, elapsed, camera) => {
    world.elapsed = elapsed;
    // آتش آتشدان‌ها
    world.altars.forEach((a) => {
      const target = a.lit ? 1 : 0;
      a.litAmount += (target - a.litAmount) * Math.min(1, dt * 2.2);
      const k = a.litAmount;
      const flick = 0.82 + Math.sin(elapsed * 13 + a.index * 2.1) * 0.1 + Math.sin(elapsed * 27 + a.index) * 0.08;
      a.flameMats.forEach((m) => { m.opacity = k * 0.95; });
      a.flames.scale.set(0.85 + k * 0.35, 0.7 + k * 0.55 + Math.sin(elapsed * 9 + a.index) * 0.04, 1);
      a.flames.rotation.y += dt * (0.6 + k);
      a.halo.material.opacity = k * 0.55 * flick;
      a.halo.scale.setScalar(5.5 + k * 4.5 + Math.sin(elapsed * 7 + a.index) * 0.4);
      a.halo.position.y = 3.1 + Math.sin(elapsed * 3 + a.index) * 0.12;
      a.light.intensity = k * (7.5 + Math.sin(elapsed * 18 + a.index) * 1.6) * flick;
      a.coalMat.emissiveIntensity = k * (1.6 + Math.sin(elapsed * 5 + a.index) * 0.35);
      a.ringMark.material.opacity = 0.1 + k * 0.3 + Math.sin(elapsed * 4 + a.index) * 0.05;
      a.ringMark.rotation.z += dt * (0.12 + k * 0.35);
      a.beamMat.opacity = k * 0.2;
      a.marker.material.opacity = (1 - k) * (0.22 + Math.sin(elapsed * 2.2 + a.index) * 0.12);
      a.marker.scale.setScalar(1.45 + Math.sin(elapsed * 2 + a.index) * 0.14);
      a.marker.position.y = 4.3 + Math.sin(elapsed * 1.5 + a.index) * 0.18;
      if (a.lit) a.beam.rotation.y += dt * 0.12;
    });

    // مشعل‌ها
    if (world.braziers) {
      world.braziers.forEach((b) => {
        const f = 0.8 + Math.sin(elapsed * 11 + b.phase) * 0.14 + Math.sin(elapsed * 23 + b.phase * 1.7) * 0.1;
        b.flame.scale.set(0.9 * f, (1.35 + Math.sin(elapsed * 7 + b.phase) * 0.18) * f, 1);
        b.flame.material.opacity = 0.8 * f;
        b.halo.material.opacity = 0.34 * f;
        b.halo.scale.setScalar(3.1 + Math.sin(elapsed * 5 + b.phase) * 0.25);
        b.light.intensity = 4.6 * f;
      });
    }

    // پرچم‌ها
    world.banners.forEach((m) => {
      const sh = m.userData.shader;
      if (sh) sh.uniforms.uTime.value = elapsed;
    });

    // گرد و غبار
    const arr = dust.geometry.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      const s = world.dustSeed[i];
      arr[i * 3] += Math.sin(elapsed * 0.3 + s * 20) * dt * 0.3;
      arr[i * 3 + 1] += (0.12 + s * 0.3) * dt;
      arr[i * 3 + 2] += Math.cos(elapsed * 0.24 + s * 14) * dt * 0.3;
      if (arr[i * 3 + 1] > 15) arr[i * 3 + 1] = 0.2;
      if (arr[i * 3] > 55) arr[i * 3] = -55;
      if (arr[i * 3] < -55) arr[i * 3] = 55;
      if (arr[i * 3 + 2] > 55) arr[i * 3 + 2] = -55;
      if (arr[i * 3 + 2] < -55) arr[i * 3 + 2] = 55;
    }
    dust.geometry.attributes.position.needsUpdate = true;

    // ستاره‌ها آرام می‌درخشند
    stars.material.opacity = 0.5 + Math.sin(elapsed * 0.7) * 0.08;
    relief.material.opacity = 0.42 + Math.sin(elapsed * 1.6) * 0.08;
    reliefGlow.intensity = 5 + Math.sin(elapsed * 2.1) * 1.2;

    // شعله‌ها را چرخانده و همیشه رو به دوربین نگه دار
    if (camera) {
      world.altars.forEach((a) => {
        if (a.litAmount < 0.02) return;
        a.flames.children.forEach((f, fi) => {
          f.quaternion.copy(camera.quaternion);
          f.rotateY((fi / a.flames.children.length) * Math.PI);
        });
      });
    }
  };

  world.colliders = colPositions.map(([x, z]) => ({ x, z, r: 1.05 }));
  world.floorRadius = 26.5;
  return world;
}