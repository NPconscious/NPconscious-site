// @ts-nocheck
import * as THREE from 'three';

const STEPS = [
  {
    t: '<p class="gm-lead">Two seeds, one start: <mark class="gm-hl gm-hl--amber">a question</mark>.<span class="gm-sub">What happens next makes all the difference.</span></p>',
  },
  {
    t: '<div class="gm-compare"><span class="gm-row"><strong class="gm-tag gm-tag--thinker">Thinker</strong><span>Deep, wide roots from <mark class="gm-hl gm-hl--green">real understanding</mark>.</span></span><span class="gm-row"><strong class="gm-tag gm-tag--taker">Test-Taker</strong><span>Shallow roots from <mark class="gm-hl gm-hl--stone">memorising steps</mark>.</span></span></div>',
  },
  {
    t: '<div class="gm-compare"><span class="gm-row"><strong class="gm-tag gm-tag--thinker">Thinker</strong><span>Reasoning builds a <mark class="gm-hl gm-hl--green">strong, upright stem</mark>.</span></span><span class="gm-row"><strong class="gm-tag gm-tag--taker">Test-Taker</strong><span>Memorised steps leave a <mark class="gm-hl gm-hl--stone">thin, leaning one</mark>.</span></span></div>',
  },
  {
    t: '<div class="gm-compare"><span class="gm-row"><strong class="gm-tag gm-tag--thinker">Thinker</strong><span>Branches freely across <mark class="gm-hl gm-hl--green">connected ideas</mark>.</span></span><span class="gm-row"><strong class="gm-tag gm-tag--taker">Test-Taker</strong><span>Grows only a few <mark class="gm-hl gm-hl--stone">weak, isolated limbs</mark>.</span></span></div>',
  },
  {
    t: '<div class="gm-compare"><span class="gm-row"><strong class="gm-tag gm-tag--thinker">Thinker</strong><span>Canopy merges and <mark class="gm-hl gm-hl--green">bears real fruit</mark>.</span></span><span class="gm-row"><strong class="gm-tag gm-tag--taker">Test-Taker</strong><span>Grows taller, yet <mark class="gm-hl gm-hl--stone">never truly blooms</mark>.</span></span></div>',
  },
];

const RD = 2.5;
const DEP = 1.9;
const UP = new THREE.Vector3(0, 1, 0);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (p) => p * p * (3 - 2 * p);

function isDark() {
  const d = document.documentElement;
  if (d.classList.contains('dark') || d.dataset.theme === 'dark') return true;
  if (d.classList.contains('light') || d.dataset.theme === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

function rotDir(d, tilt, az) {
  const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP;
  const a = new THREE.Vector3().crossVectors(d, u).normalize();
  const b = new THREE.Vector3().crossVectors(d, a);
  return d
    .clone()
    .multiplyScalar(Math.cos(tilt))
    .addScaledVector(a, Math.sin(tilt) * Math.cos(az))
    .addScaledVector(b, Math.sin(tilt) * Math.sin(az))
    .normalize();
}

function createSoilTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  ['#3b2a1f', '#4a3526', '#2f2219', '#54402d', '#3a281c'].forEach((b, i) => {
    x.fillStyle = b;
    x.fillRect(0, i * 51, 512, 52);
  });
  for (let i = 0; i < 4500; i++) {
    x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '200,170,130'},${Math.random() * 0.25})`;
    x.fillRect(Math.random() * 512, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}

export function mountGrowingMind(root) {
  const host = root.querySelector('[data-canvas]');
  const capEl = root.querySelector('[data-caption]');
  const hintEl = root.querySelector('[data-hint]');
  const backBtn = root.querySelector('[data-back]');
  const nextBtn = root.querySelector('[data-next]');
  const lblEls = [3, 4].map((i) => root.querySelector(`[data-lbl="${i}"]`));
  if (!host || !capEl || !backBtn || !nextBtn) return () => {};

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const canvas = renderer.domElement;
  canvas.className = 'gm__gl';
  canvas.style.touchAction = 'pan-y';
  host.appendChild(canvas);

  const scene = new THREE.Scene();

  // Warm-cool gradient environment map via PMREM
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSphGeo = new THREE.SphereGeometry(50, 32, 16);
  const posAttr = envSphGeo.attributes.position;
  const cols = [];
  const hi = new THREE.Color(0xbcd8ff);
  const mid = new THREE.Color(0xfff0da);
  const lo = new THREE.Color(0x3a322b);
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i) / 50;
    const c = y > 0 ? mid.clone().lerp(hi, Math.pow(y, 0.6)) : mid.clone().lerp(lo, Math.min(1, -y * 1.5));
    cols.push(c.r, c.g, c.b);
  }
  envSphGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const envSphMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(envSphGeo, envSphMat));
  const envPlaneGeo = new THREE.PlaneGeometry(30, 18);
  const envPlaneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 5.5), side: THREE.DoubleSide });
  const envPlane = new THREE.Mesh(envPlaneGeo, envPlaneMat);
  envPlane.position.set(20, 25, 18);
  envPlane.lookAt(0, 0, 0);
  envScene.add(envPlane);
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  scene.environment = envTex;
  envSphGeo.dispose();
  envSphMat.dispose();
  envPlaneGeo.dispose();
  envPlaneMat.dispose();
  pmrem.dispose();

  const cam = new THREE.PerspectiveCamera(38, 1.2, 0.1, 100);
  cam.position.set(0, 3.0, 16.5);
  cam.lookAt(0, 0.6, 0);

  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x5a4a3a, 0.42);
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.65);
  sun.position.set(5, 9, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 512);
  const shc = sun.shadow.camera;
  shc.left = -9;
  shc.right = 9;
  shc.top = 6;
  shc.bottom = -6;
  shc.near = 1;
  shc.far = 30;
  sun.shadow.bias = -0.0006;
  scene.add(hemi, sun);

  const world = new THREE.Group();
  scene.add(world);

  // Shared geometries & materials tracked for disposal
  const soilTex = createSoilTexture();
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.11,
    roughness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const brass = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xb08d57), metalness: 0.9, roughness: 0.3 });

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.5, 0.25, 0.45, 0.75, 0, 1);
  leafShape.bezierCurveTo(-0.45, 0.75, -0.5, 0.25, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape);
  const cylGeo = new THREE.CylinderGeometry(0.8, 1, 1, 7, 1);
  cylGeo.translate(0, 0.5, 0);

  const _E = new THREE.Euler();
  const _Q = new THREE.Quaternion();
  const _Q2 = new THREE.Quaternion();
  const _S = new THREE.Vector3();
  const _MX = new THREE.Matrix4();
  const _CC = new THREE.Color();
  const _vv = new THREE.Vector3();

  let step = 0;
  let dt = 0.016;
  let hintDone = false;

  const glowLights = [];

  function makePlant(cfg) {
    const G = new THREE.Group();
    G.position.x = cfg.cx;
    world.add(G);

    const mkMat = (hex, opts = {}) =>
      new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(hex), roughness: 0.8 }, opts));

    // Terrarium dome, wall, soil, moss & rim
    const dome = new THREE.Mesh(new THREE.SphereGeometry(RD, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2), glass);
    dome.scale.y = 1.45;
    dome.renderOrder = 10;
    G.add(dome);

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(RD, RD, DEP, 48, 1, true), glass);
    wall.position.y = -DEP / 2;
    wall.renderOrder = 10;
    G.add(wall);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(RD - 0.03, RD - 0.03, DEP, 48),
      new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1, transparent: true, opacity: 0.34, depthWrite: false })
    );
    soil.position.y = -DEP / 2;
    soil.renderOrder = 1;
    G.add(soil);

    const moss = new THREE.Mesh(new THREE.CircleGeometry(RD - 0.03, 48), mkMat(cfg.moss, { roughness: 1 }));
    moss.rotation.x = -Math.PI / 2;
    moss.position.y = 0.01;
    moss.receiveShadow = true;
    G.add(moss);

    // Grass blades instanced mesh
    {
      const n = cfg.grass;
      const gm = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.025, 0.3, 4),
        new THREE.MeshStandardMaterial({ roughness: 0.8 }),
        n
      );
      const dummy = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283;
        const r = 0.4 + Math.sqrt(Math.random()) * (RD - 0.7);
        dummy.position.set(Math.cos(a) * r, 0.12, Math.sin(a) * r);
        dummy.rotation.set((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5);
        dummy.scale.setScalar(0.6 + Math.random() * 0.8);
        dummy.updateMatrix();
        gm.setMatrixAt(i, dummy.matrix);
        gm.setColorAt(i, new THREE.Color(cfg.grassC[i % 3]));
      }
      gm.instanceMatrix.needsUpdate = true;
      if (gm.instanceColor) gm.instanceColor.needsUpdate = true;
      gm.frustumCulled = false;
      gm.receiveShadow = true;
      G.add(gm);
    }

    const r1 = new THREE.Mesh(new THREE.TorusGeometry(RD, 0.07, 14, 72), brass);
    r1.rotation.x = Math.PI / 2;
    G.add(r1);
    const r2 = r1.clone();
    r2.position.y = -DEP + 0.02;
    G.add(r2);

    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(RD + 0.2, RD + 0.3, 0.3, 48),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0x24211f), metalness: 0.5, roughness: 0.45 })
    );
    plate.position.y = -DEP - 0.12;
    G.add(plate);

    const seedM = mkMat(0xd69a3a, {
      emissive: new THREE.Color(0xff9a1a),
      emissiveIntensity: 0.5,
      roughness: 0.5,
    });
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), seedM);
    seed.position.y = -0.12;
    seed.scale.y = 1.35;
    G.add(seed);

    // Deterministic procedural roots, trunk, limbs, leaves & fruits
    let sd = cfg.seed;
    const rnd = () => {
      sd |= 0;
      sd = (sd + 0x6d2b79f5) | 0;
      let t = Math.imul(sd ^ (sd >>> 15), 1 | sd);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const segs = [];
    const leaves = [];
    const fruitPts = [];
    const tipPts = [];

    function limb(a, d, len, r, depth, grp, isRoot) {
      let p = a.clone();
      let dir = d.clone();
      let rr = r;
      const n = isRoot ? 2 : 3;
      const l = len / n;
      for (let i = 0; i < n; i++) {
        dir = rotDir(dir, 0.1 + rnd() * cfg.wob, rnd() * 6.283);
        if (isRoot) {
          dir.y = Math.min(dir.y, -0.15);
          if (p.y + dir.y * l < -DEP + 0.18) dir.y = 0.04;
        } else {
          dir.y += cfg.trop;
        }
        dir.normalize();
        const r1 = rr * (depth === 0 ? 0.88 : 0.8);
        segs.push({ a: p.clone(), dir: dir.clone(), len: l, r0: rr, depth, root: isRoot, grp, i });
        p = p.clone().addScaledVector(dir, l);
        rr = r1;
      }
      return { p, dir, r: rr };
    }

    function rootGen(a, d, len, r, depth) {
      const e = limb(a, d, len, r, depth, 0, true);
      if (depth < cfg.rootD && e.p.y > -DEP + 0.4) {
        for (let i = 0; i < 2; i++) {
          rootGen(e.p, rotDir(e.dir, 0.6 + rnd() * 0.4, rnd() * 6.283), len * 0.72, e.r * 0.8, depth + 1);
        }
      }
    }

    for (let i = 0; i < cfg.nRoot; i++) {
      rootGen(
        new THREE.Vector3(0, -0.1, 0),
        rotDir(new THREE.Vector3(0, -1, 0), cfg.rootTilt + rnd() * 0.3, (i * 6.283) / cfg.nRoot + rnd() * 0.5),
        cfg.rootLen,
        cfg.rootR,
        0
      );
    }

    const te = limb(
      new THREE.Vector3(0, 0, 0),
      rotDir(UP, cfg.lean, 0.8),
      cfg.trunkLen,
      cfg.trunkR,
      0,
      0,
      false
    );

    let fc = 0;
    function tree(a, d, len, r, depth, grp) {
      const e = limb(a, d, len, r, depth, grp, false);
      const term = depth === cfg.maxD;
      if (depth === 1) tipPts[grp] = e.p.clone();
      const nl = Math.round((depth === 2 && !term ? 10 : term ? 30 : depth === 3 ? 12 : 0) * cfg.leafMul);
      const rad = depth === 2 ? 0.3 : 0.4;
      for (let i = 0; i < nl; i++) {
        leaves.push({
          p: e.p.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.4, rnd() - 0.5).multiplyScalar(rad * 2)),
          at: depth <= 2 ? 3 : 4,
          grp,
          dl: rnd(),
          sz: (0.3 + rnd() * 0.14) * cfg.leafSz,
          q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)),
          ph: rnd() * 6.28,
          nat: new THREE.Color(cfg.nat[Math.floor(rnd() * cfg.nat.length)]),
        });
      }
      if (term) {
        if (cfg.fruit && fc++ % 4 === 0) fruitPts.push(e.p.clone());
        return;
      }
      for (let i = 0; i < 2; i++) {
        tree(e.p, rotDir(e.dir, 0.5 + rnd() * 0.35, i * 3.14 + rnd() * 1.2), len * cfg.ratio, e.r * 0.78, depth + 1, grp);
      }
    }

    for (let g = 0; g < cfg.limbs; g++) {
      tree(
        te.p,
        rotDir(UP, cfg.limbTilt + rnd() * 0.1, (g * 6.283) / cfg.limbs + 0.4 + rnd() * 0.3),
        cfg.limbLen,
        cfg.limbR,
        1,
        g
      );
    }

    let Rm = 0;
    const nd = (p) => Math.hypot(p.x, p.z, p.y / 1.45);
    segs.forEach((s) => { if (!s.root) Rm = Math.max(Rm, nd(s.a)); });
    leaves.forEach((l) => { Rm = Math.max(Rm, nd(l.p) + 0.2); });
    const fit = cfg.fit || Math.min(2.2, (RD - 0.4) / Rm);

    const treeG = new THREE.Group();
    const rootG = new THREE.Group();
    treeG.scale.setScalar(fit);
    G.add(treeG, rootG);

    const barkM = mkMat(cfg.bark, { roughness: 0.95 });
    const rootM = mkMat(cfg.rootC, { roughness: 0.9 });

    segs.forEach((s) => {
      const m = new THREE.Mesh(cylGeo, s.root ? rootM : barkM);
      m.position.copy(s.a);
      m.quaternion.setFromUnitVectors(UP, s.dir);
      m.castShadow = !s.root;
      s.m = m;
      s.at = s.root ? 1 : s.depth === 0 ? 2 : s.depth <= 2 ? 3 : 4;
      s.dly = (s.root ? s.depth * 0.18 : [0, 0, 0.3, 0, 0.3][s.depth]) + s.i * 0.07;
      (s.root ? rootG : treeG).add(m);
    });

    const leafMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, envMapIntensity: 0.7 });
    const lm = new THREE.InstancedMesh(leafGeo, leafMat, leaves.length);
    lm.castShadow = true;
    lm.frustumCulled = false;
    lm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    lm.setColorAt(0, _CC.set(0xffffff));
    treeG.add(lm);

    const tints = cfg.tints.map((c) => new THREE.Color(c));
    const fruitM = mkMat(0xffc34a, {
      emissive: new THREE.Color(0xffa800),
      emissiveIntensity: 1.2,
      roughness: 0.3,
    });
    const fruitGeo = new THREE.SphereGeometry(0.075, 14, 10);
    const fruits = fruitPts.map((p) => {
      const m = new THREE.Mesh(fruitGeo, fruitM);
      m.position.copy(p);
      treeG.add(m);
      return m;
    });

    const glow = new THREE.PointLight(0xffc766, 0, 7);
    glow.position.set(cfg.cx, 1.8, 0);
    if (cfg.fruit) {
      scene.add(glow);
      glowLights.push(glow);
    }

    const L = { 1: 0, 2: 0, 3: 0, 4: 0 };
    let Lf = 0;
    let mixV = 0;
    let lastMixV = -1;

    return {
      G,
      fit,
      tips: tipPts.map((p) => p.clone().multiplyScalar(fit).add(new THREE.Vector3(0, 0.5, 0))),
      update(t, rot) {
        G.rotation.y = rot;
        const rate = reduced ? 0.35 : cfg.rate;
        const k = 1 - Math.pow(1 - rate, dt * 60);
        const k2 = 1 - Math.pow(0.95, dt * 60);
        for (const q in L) {
          const tg = step >= +q ? cfg.cap[q - 1] : 0;
          L[q] += (tg - L[q]) * k;
        }
        Lf += ((step >= 4 && cfg.fruit ? 1 : 0) - Lf) * k;
        mixV += ((step >= 4 ? 1 : 0) - mixV) * k2 * 1.2;
        seedM.emissiveIntensity = 0.5 + 0.3 * Math.sin(t * 3);

        segs.forEach((s) => {
          const p = smooth(clamp((L[s.at] - s.dly) / 0.5, 0, 1));
          const r = s.r0 * (0.35 + 0.65 * p);
          s.m.scale.set(r, s.len * p + 1e-4, r);
          s.m.visible = p > 0.02;
        });

        const leavesActive = L[3] > 0.002 || L[4] > 0.002;
        lm.visible = leavesActive;
        if (leavesActive) {
          const colorDirty = Math.abs(mixV - lastMixV) > 0.001;
          for (let i = 0; i < leaves.length; i++) {
            const l = leaves[i];
            const p = smooth(clamp((L[l.at] - l.dl * 0.5) / 0.5, 0, 1));
            const sw = reduced ? 0 : Math.sin(t * 1.3 + l.ph) * 0.12;
            _E.set(sw, 0, sw * 0.7);
            _Q2.setFromEuler(_E);
            _Q.copy(l.q).multiply(_Q2);
            _S.setScalar(l.sz * p + 1e-4);
            _MX.compose(l.p, _Q, _S);
            lm.setMatrixAt(i, _MX);
            if (colorDirty) {
              lm.setColorAt(i, _CC.copy(tints[l.grp % tints.length]).lerp(l.nat, mixV));
            }
          }
          lm.instanceMatrix.needsUpdate = true;
          if (colorDirty) {
            lastMixV = mixV;
            if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
          }
        }
        fruits.forEach((f) => {
          f.scale.setScalar(Lf + 1e-4);
          f.visible = Lf > 0.02;
        });
        glow.intensity = Lf > 0.5 ? 1.2 + 0.4 * Math.sin(t * 2) : 0;
      },
    };
  }

  const thinker = makePlant({
    cx: -3.05,
    seed: 7,
    moss: 0x3a5a28,
    grass: 180,
    grassC: [0x5a8f34, 0x4a7a2b, 0x6aa03e],
    nRoot: 6,
    rootD: 3,
    rootLen: 0.8,
    rootR: 0.075,
    rootTilt: 0.75,
    wob: 0.12,
    trop: 0.07,
    lean: 0,
    trunkLen: 1,
    trunkR: 0.17,
    limbs: 3,
    limbTilt: 0.7,
    limbLen: 0.8,
    limbR: 0.1,
    ratio: 0.72,
    maxD: 4,
    leafMul: 1,
    leafSz: 1,
    fruit: true,
    bark: 0x5a4332,
    rootC: 0xb99a72,
    nat: [0x3e7d2a, 0x4f9234, 0x2f6b2a, 0x6aa83c, 0x568c2f],
    tints: [0x7ccc3a, 0x2fb4a8, 0xe3a62c],
    cap: [1, 1, 1, 1],
    rate: 0.045,
  });

  const taker = makePlant({
    cx: 3.05,
    seed: 23,
    moss: 0x6a7040,
    grass: 90,
    grassC: [0x9a9a52, 0x8a8a48, 0xa8a35a],
    nRoot: 3,
    rootD: 1,
    rootLen: 0.4,
    rootR: 0.035,
    rootTilt: 0.3,
    wob: 0.3,
    trop: -0.03,
    lean: 0.3,
    trunkLen: 0.8,
    trunkR: 0.1,
    limbs: 2,
    limbTilt: 0.9,
    limbLen: 0.5,
    limbR: 0.055,
    ratio: 0.66,
    maxD: 3,
    leafMul: 0.4,
    leafSz: 0.7,
    fruit: false,
    bark: 0x6e6154,
    rootC: 0xa8977c,
    nat: [0x9aa84a, 0x8a9a45, 0xb0a24a, 0xa38b3f, 0x7c8a40],
    tints: [0xb5b86a],
    cap: [1, 0.9, 0.85, 0.6],
    rate: 0.03,
    fit: thinker.fit,
  });

  const plants = [thinker, taker];

  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = mqReduce.matches;

  function applyTheme() {
    const dark = isDark();
    hemi.intensity = dark ? 0.52 : 0.42;
    sun.intensity = dark ? 1.72 : 1.65;
  }

  function syncUI() {
    const s = STEPS[step];
    capEl.innerHTML = s.t;
    backBtn.disabled = step === 0;
    nextBtn.textContent = step === STEPS.length - 1 ? 'Start over' : 'Next';

    if (hintEl && hintDone) hintEl.classList.add('is-gone');
  }

  function goTo(n, fromUser = true) {
    step = ((n % STEPS.length) + STEPS.length) % STEPS.length;
    if (fromUser && !hintDone) {
      hintDone = true;
    }
    syncUI();
  }

  const onBack = () => {
    if (step > 0) goTo(step - 1, true);
  };
  const onNext = () => {
    goTo(step === STEPS.length - 1 ? 0 : step + 1, true);
  };
  backBtn.addEventListener('click', onBack);
  nextBtn.addEventListener('click', onNext);

  let rotY = 0;
  let drag = false;
  let moved = 0;
  let lastX = 0;
  let activePointerId = null;

  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    activePointerId = e.pointerId;
    drag = true;
    moved = 0;
    lastX = e.clientX;
    if (!hintDone) {
      hintDone = true;
      hintEl?.classList.add('is-gone');
    }
  };
  const onMove = (e) => {
    if (!drag || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    moved += Math.abs(dx);
    rotY += dx * 0.01;
  };
  const onUp = (e) => {
    if (!drag || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    drag = false;
    activePointerId = null;
    if (moved < 6) {
      onNext();
    }
  };
  const onCancel = () => {
    drag = false;
    activePointerId = null;
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    cam.aspect = aspect;
    // Dynamically ensure twin terrariums (11.1 units wide) never clip horizontally on narrow canvases
    const zDist = Math.max(15.6, 11.4 / Math.max(0.75, aspect) + 3.4);
    cam.position.set(0, 2.8, zDist);
    cam.lookAt(0, 0.55, 0);
    cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let lastT = performance.now();
  let firstFrame = false;

  function frame(now) {
    dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    const t = now / 1000;

    if (!drag && !reduced) rotY += 0.0028 * dt * 60;
    plants.forEach((p) => p.update(t, rotY));

    const W = host.clientWidth || 1;
    const H = host.clientHeight || 1;

    [
      [0, thinker.G.position.x],
      [1, taker.G.position.x],
    ].forEach(([idx, x]) => {
      const el = lblEls[idx];
      if (!el) return;
      _vv.set(x, -DEP - 0.55, 0).project(cam);
      el.style.left = `${(_vv.x * 0.5 + 0.5) * W}px`;
      el.style.top = `${(-_vv.y * 0.5 + 0.5) * H}px`;
      el.classList.add('is-on');
    });

    renderer.render(scene, cam);
    if (!firstFrame) {
      firstFrame = true;
      root.dataset.gmState = 'ready';
    }
  }

  let inView = true;
  let running = false;
  function syncLoop() {
    const run = inView && !document.hidden;
    if (run && !running) {
      running = true;
      lastT = performance.now();
      renderer.setAnimationLoop(frame);
    } else if (!run && running) {
      running = false;
      renderer.setAnimationLoop(null);
    }
  }
  const io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; syncLoop(); }, { threshold: 0 });
  io.observe(host);
  document.addEventListener('visibilitychange', syncLoop);

  const mo = new MutationObserver(applyTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  mqDark.addEventListener('change', applyTheme);
  const onReduce = (e) => { reduced = e.matches; };
  mqReduce.addEventListener('change', onReduce);

  applyTheme();
  resize();
  syncUI();
  syncLoop();

  function dispose() {
    renderer.setAnimationLoop(null);
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener('visibilitychange', syncLoop);
    mqDark.removeEventListener('change', applyTheme);
    mqReduce.removeEventListener('change', onReduce);
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    backBtn.removeEventListener('click', onBack);
    nextBtn.removeEventListener('click', onNext);

    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    glowLights.forEach((l) => scene.remove(l));
    soilTex.dispose();
    glass.dispose();
    brass.dispose();
    leafGeo.dispose();
    cylGeo.dispose();
    envTex.dispose();

    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    root.__gm = null;
  }

  root.__gm = { goTo, dispose };
  return dispose;
}
