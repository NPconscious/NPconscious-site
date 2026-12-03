// @ts-nocheck
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* ───────────── constants ───────────── */
const A = 2, B = 1, TOTAL = A + B, HALF = TOTAL / 2;
const GAP = 0.01;        // seam between pieces when assembled
const RADIUS = 0.12;     // chunky toy-block corners
const SPLIT = 0.35;      // how far each piece moves outward along each axis
const BASE_GLOW = 0.09;  // colored glass subtle inner glow
const GLASS_OPACITY = 0.66;
const FOCUS_OPACITY = 0.90;

const KINDS = ['a3', 'a2b', 'ab2', 'b3'];             // index = number of "b" sides
const FOCUS = [null, null, 'a3', 'a2b', 'ab2', 'b3', null];
const VIEW  = [null, 'front', 'front', 'slabs', 'rods', 'back', null]; // camera preset per step
const FIT_R = [2.4, 3.0, 3.0, 3.1, 3.1, 3.55, 2.65];  // bounding radius to frame, per step
const FOCUS_FX = {
  a3:  { scale: 1.05, lift: 0.28, glow: 0.30 },
  a2b: { scale: 1.04, lift: 0.48, glow: 0.30 },
  ab2: { scale: 1.04, lift: 0.48, glow: 0.34 },
  b3:  { scale: 1.12, lift: 0.72, glow: 0.32 },
};
const DIM = { opacity: 0.14, glow: 0.0, shine: 0.0 };

// Wired to NPconscious brand tokens (blue, teal, maths amber/ochre, feather green)
const TOKENS = {
  a3:  ['--bc-token-blue',  '#1f7edc'],
  a2b: ['--bc-token-teal',  '#18a999'],
  ab2: ['--bc-token-amber', '#f28c28'],
  b3:  ['--brand-feather',  '#58cc02'],
};

/* ───────────── helpers ───────────── */
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = THREE.MathUtils.lerp;
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const spring = (t) => (t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(9 * t)); // soft, ~12% overshoot

function isDark() {
  const d = document.documentElement;
  if (d.classList.contains('dark') || d.dataset.theme === 'dark') return true;
  if (d.classList.contains('light') || d.dataset.theme === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

// Any CSS colour (hex, rgb, oklch…) → '#rrggbb', via a 1px canvas.
function toHex(css) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
  return '#' + [r, gg, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function shade(hex, fn) {
  const c = new THREE.Color(hex);
  const o = { h: 0, s: 0, l: 0 };
  c.getHSL(o, THREE.SRGBColorSpace);
  fn(o);
  return c.setHSL(o.h, clamp01(o.s), clamp01(o.l), THREE.SRGBColorSpace);
}

// piece = jewel-toned colored glass; pill = deep enough for white text; ui = formula text colour
function buildPalette(root, dark) {
  const cs = getComputedStyle(root);
  const out = {};
  for (const k of KINDS) {
    const [prop, fallback] = TOKENS[k];
    const base = toHex(cs.getPropertyValue(prop).trim() || fallback);
    out[k] = {
      piece: shade(base, (o) => { o.s = clamp01(Math.max(o.s, 0.78)); o.l = dark ? 0.56 : 0.48; }),
      pill:  shade(base, (o) => { o.s = Math.min(o.s * 0.92, 0.78); o.l = 0.34; }),
      ui:    shade(base, (o) => { o.s = Math.min(o.s * 0.92, 0.78); o.l = dark ? 0.74 : 0.34; }),
    };
  }
  return out;
}

function radialTexture(stops, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Aligned with LiquidOrb's cool sky/cyan studio environment + multi-angle specular lights for colored glass
function buildLights(scene, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.85;
  scene.add(new THREE.HemisphereLight(0xf6fcff, 0x6dd3ff, 1.05));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-2.5, 4.0, 4.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa5f3fc, 1.35);
  rim.position.set(3.0, -2.0, 2.5);
  scene.add(rim);
  const backRim = new THREE.DirectionalLight(0xffffff, 1.3);
  backRim.position.set(-3.0, 2.5, -4.0);
  scene.add(backRim);
  return env;
}

function makePill(text, small) {
  const wrap = document.createElement('div');   // CSS2DRenderer owns this element's transform
  wrap.className = 'bc-label-wrap';
  const span = document.createElement('span');  // we animate this one
  span.className = 'bc-label' + (small ? ' bc-label--tick' : '');
  span.textContent = text;
  wrap.appendChild(span);
  return { obj: new CSS2DObject(wrap), span };
}

/* ───────────── one cube ───────────── */
export function mountBinomialCube(root) {
  const host = root.querySelector('[data-canvas]');
  const hint = root.querySelector('[data-hint]');
  const captionEl = root.querySelector('[data-caption]');
  const backBtn = root.querySelector('[data-back]');
  const nextBtn = root.querySelector('[data-next]');
  const terms = [...root.querySelectorAll('[data-term]')];
  const termBtns = [...root.querySelectorAll('[data-go-step]')];
  const captions = JSON.parse(root.dataset.captions);
  const labels = JSON.parse(root.dataset.labels);

  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  let reduced = mqReduce.matches;
  let dark = isDark();
  let palette = buildPalette(root, dark);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    root.dataset.bcState = 'fallback';
    throw err;
  }

  /* renderer + scene */
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.classList.add('bc__gl');
  host.appendChild(canvas);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.classList.add('bc__labels');
  host.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const env = buildLights(scene, renderer);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const target = new THREE.Vector3();
  const home = new THREE.Spherical().setFromVector3(new THREE.Vector3(1, 0.9, 1.15).normalize());
  const DEF_THETA = home.theta, DEF_PHI = home.phi;
  camera.position.setFromSpherical(new THREE.Spherical(10, DEF_PHI, DEF_THETA));

  const group = new THREE.Group();
  scene.add(group);

  /* 8 pieces. The "a" side of every axis is the positive side, so a³ sits in the
     front corner nearest the default camera and b³ in the hidden back corner. */
  const pieces = [];
  const kindCount = {};
  for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) for (let iz = 0; iz < 2; iz++) {
    const kind = KINDS[ix + iy + iz];
    const seg = [ix, iy, iz].map((i) => (i === 0
      ? { size: A, c: HALF - A / 2, s: 1 }
      : { size: B, c: -HALF + B / 2, s: -1 }));
    const geo = new RoundedBoxGeometry(seg[0].size - GAP, seg[1].size - GAP, seg[2].size - GAP, 4, RADIUS);
    const mat = new THREE.MeshPhysicalMaterial({
      roughness: 0.08, metalness: 0.02,
      clearcoat: 1.0, clearcoatRoughness: 0.05,
      ior: 1.52, reflectivity: 1.0,
      specularIntensity: 1.0, specularColor: new THREE.Color(0xffffff),
      iridescence: 0.35, iridescenceIOR: 1.32,
      sheen: 0.15, sheenRoughness: 0.35,
      envMapIntensity: 1.35,
      transparent: true, opacity: GLASS_OPACITY, depthWrite: false,
      emissiveIntensity: BASE_GLOW,
    });
    const mesh = new THREE.Mesh(geo, mat);
    const base = new THREE.Vector3(seg[0].c, seg[1].c, seg[2].c);
    mesh.position.copy(base);
    group.add(mesh);
    kindCount[kind] = (kindCount[kind] || 0);
    pieces.push({
      mesh, mat, geo, kind, base,
      size: seg.map((s) => s.size),
      dir: new THREE.Vector3(seg[0].s, seg[1].s, seg[2].s),
      order: pieces.length,
      kIdx: kindCount[kind]++,
      cur: { x: 0, y: 0, z: 0, s: 1, o: GLASS_OPACITY, g: BASE_GLOW, sh: 0.55 },
      tw: null,
    });
  }

  /* soft contact shadow */
  const shadowMat = new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(20,28,48,1)'], [0.45, 'rgba(20,28,48,0.55)'], [1, 'rgba(20,28,48,0)']]),
    transparent: true, depthWrite: false, toneMapped: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.5;
  shadow.renderOrder = -1;
  scene.add(shadow);
  let shadowBase = 0.28, spread = 1;

  /* edge marker: "a" and "b" segments along the top-front edge (step 0 only) */
  const marker = new THREE.Group();
  marker.position.set(0, HALF + 0.24, HALF + 0.24);
  group.add(marker);
  const mkSeg = (len, cx) => {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, len, 14),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, toneMapped: false }),
    );
    m.rotation.z = Math.PI / 2;
    m.position.x = cx;
    m.renderOrder = 4;
    marker.add(m);
    return m;
  };
  const segA = mkSeg(A - 0.08, HALF - A / 2);
  const segB = mkSeg(B - 0.08, -HALF + B / 2);
  const lblA = makePill('a', true); lblA.obj.position.set(HALF - A / 2, 0.32, 0); marker.add(lblA.obj);
  const lblB = makePill('b', true); lblB.obj.position.set(-HALF + B / 2, 0.32, 0); marker.add(lblB.obj);
  let markerO = 1;

  /* step label (one pill, re-anchored to the focused pieces) + final assembled labels */
  const lblMain = makePill('');
  group.add(lblMain.obj);
  const FINAL_TEXT = { a3: 'a³', a2b: '3a²b', ab2: '3ab²', b3: 'b³' };
  const FINAL_POS = {
    a3:  new THREE.Vector3(0.55,  1.88,  0.55),
    a2b: new THREE.Vector3(-1.10, 1.42,  0.62),
    ab2: new THREE.Vector3(0.62,  0.28, -1.18),
    b3:  new THREE.Vector3(-1.18, -0.32, -1.18),
  };
  const finalLabels = Object.fromEntries(KINDS.map((k) => {
    const lbl = makePill(FINAL_TEXT[k]);
    lbl.obj.position.copy(FINAL_POS[k]);
    group.add(lbl.obj);
    return [k, lbl];
  }));
  let labelTimer = 0;

  /* sparkle ring for the rebuild */
  const SN = 56;
  const sPos = new Float32Array(SN * 3), sCol = new Float32Array(SN * 3);
  const sMeta = Array.from({ length: SN }, (_, i) => ({
    ang: (i / SN) * Math.PI * 2 + (Math.random() - 0.5) * 0.15,
    r: 0.85 + Math.random() * 0.3,
    y: (Math.random() - 0.5) * 1.0,
    k: KINDS[i % 4],
  }));
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
  const sMat = new THREE.PointsMaterial({
    size: 0.26, map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,0.7)'], [1, 'rgba(255,255,255,0)']], 64),
    vertexColors: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false,
  });
  const sparkles = new THREE.Points(sGeo, sMat);
  sparkles.visible = false;
  sparkles.frustumCulled = false;
  group.add(sparkles);
  let spark = null;

  /* theme / palette → materials + CSS variables */
  function applyTheme() {
    dark = isDark();
    palette = buildPalette(root, dark);
    const white = new THREE.Color(1, 1, 1);
    for (const p of pieces) {
      const c = palette[p.kind].piece;
      p.mat.color.copy(c);
      p.mat.emissive.copy(c);
      p.mat.sheenColor.copy(c).lerp(white, 0.55);
    }
    for (const k of KINDS) for (const v of ['piece', 'pill', 'ui']) {
      root.style.setProperty(`--bc-${k}-${v}`, palette[k][v].getStyle());
    }
    segA.material.color.copy(palette.a3.pill);
    segB.material.color.copy(palette.b3.pill);
    lblA.span.style.setProperty('--pill', palette.a3.pill.getStyle());
    lblB.span.style.setProperty('--pill', palette.b3.pill.getStyle());
    sMeta.forEach((m, i) => {
      const c = dark ? palette[m.k].piece : palette[m.k].pill;
      sCol[i * 3] = c.r; sCol[i * 3 + 1] = c.g; sCol[i * 3 + 2] = c.b;
    });
    sGeo.attributes.color.needsUpdate = true;
    sMat.blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending;
    sMat.needsUpdate = true;
    shadowBase = dark ? 0.14 : 0.28;
    for (const k of KINDS) {
      finalLabels[k].span.style.setProperty('--pill', palette[k].pill.getStyle());
    }
    if (FOCUS[step]) lblMain.span.style.setProperty('--pill', palette[FOCUS[step]].pill.getStyle());
  }

  /* step targets */
  const _v = new THREE.Vector3();
  function targetFor(s, p) {
    const f = FOCUS[s];
    let x = 0, y = 0, z = 0, sc = 1, o = GLASS_OPACITY, g = BASE_GLOW, sh = 0.55;
    if (s >= 1 && s <= 5) { x = p.dir.x * SPLIT; y = p.dir.y * SPLIT; z = p.dir.z * SPLIT; }
    if (f) {
      if (p.kind === f) {
        const fx = FOCUS_FX[f];
        sc = fx.scale; g = fx.glow; o = FOCUS_OPACITY; sh = 1.0;
        _v.copy(p.dir).normalize().multiplyScalar(fx.lift);   // pop outward, away from the cube
        x += _v.x; y += _v.y; z += _v.z;
      } else { o = DIM.opacity; g = DIM.glow; sh = DIM.shine; }
    }
    return { x, y, z, s: sc, o, g, sh };
  }

  /* camera */
  const VIEWS = {
    front: { th: DEF_THETA, ph: DEF_PHI },
    slabs: { th: DEF_THETA - 0.75, ph: DEF_PHI - 0.16 },
    rods:  { th: DEF_THETA + Math.PI * 0.85, ph: DEF_PHI + 0.16 },
    back:  { th: DEF_THETA + Math.PI, ph: DEF_PHI + 0.18 },
  };
  let camDist = 10, camTw = null;
  const _sph = new THREE.Spherical();
  function fitDist(R) {
    const v = THREE.MathUtils.degToRad(camera.fov);
    const h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    return (R / Math.sin(Math.min(v, h) / 2)) * 1.02;
  }
  function viewTargets(next) {
    const preset = VIEWS[VIEW[next]];
    const cur = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    if (!preset) return { th0: cur.theta, ph0: cur.phi, th1: null, ph1: null };
    return { th0: cur.theta, ph0: cur.phi, th1: cur.theta + wrapAngle(preset.th - cur.theta), ph1: preset.ph };
  }

  /* state */
  let step = 0, fadeMul = 1, fadeTw = null, anyBusy = false;
  let dragging = false, lastInteract = -1e9, floatT = 0;

  function updateFormula(s) {
    root.dataset.step = s;
    const f = FOCUS[s];
    for (const el of terms) {
      const k = el.dataset.term;
      let st;
      if (s <= 1 || s === 6) st = 'on';
      else if (k === 'lhs' || k === 'op') st = 'dim';
      else st = k === f ? 'active' : 'dim';
      el.dataset.state = st;
    }
    for (const btn of termBtns) {
      btn.setAttribute('aria-pressed', Number(btn.dataset.goStep) === s ? 'true' : 'false');
    }
  }

  function updateLabel(s) {
    clearTimeout(labelTimer);
    lblMain.span.classList.remove('is-on');
    for (const k of KINDS) finalLabels[k].span.classList.remove('is-on');
    const text = labels[s];
    if (text) {
      labelTimer = setTimeout(() => {
        lblMain.span.textContent = text;
        lblMain.span.style.setProperty('--pill', palette[FOCUS[s]].pill.getStyle());
        lblMain.span.classList.add('is-on');
      }, reduced ? 200 : 260);
    } else if (s === 6) {
      labelTimer = setTimeout(() => {
        for (const k of KINDS) finalLabels[k].span.classList.add('is-on');
      }, reduced ? 200 : 380);
    }
    lblA.span.classList.toggle('is-on', s === 0);
    lblB.span.classList.toggle('is-on', s === 0);
  }

  function syncUI() {
    captionEl.textContent = captions[step];
    backBtn.disabled = step === 0;
    nextBtn.textContent = step === 6 ? 'Start over' : 'Next';
    updateFormula(step);
    updateLabel(step);
  }

  function goTo(next) {
    next = Math.max(0, Math.min(6, next));
    if (next === step) return;
    const prev = step;
    step = next;
    const t = performance.now();

    if (reduced) {
      fadeTw = { t0: t, from: fadeMul, snapped: false };
    } else {
      for (const p of pieces) {
        let delay = 0, ease = easeInOut, dur = 700;
        if (next === 1 && prev === 0) { delay = p.order * 60; ease = easeOutBack; }
        else if (next === 0 && prev === 1) { delay = (7 - p.order) * 30; }
        else if (next === 6) { delay = p.order * 25; ease = spring; dur = 900; }
        else if ((next === 3 || next === 4) && p.kind === FOCUS[next]) { delay = p.kIdx * 150; }
        p.tw = { from: { ...p.cur }, to: targetFor(next, p), t0: t + delay, dur, ease };
      }
      const v = viewTargets(next);
      camTw = { t0: t, dur: 800, d0: camDist, d1: fitDist(FIT_R[next]), angle: v.th1 !== null, ...v };
      spark = next === 6 ? { t0: t + 450 } : null;
    }
    syncUI();
  }
  const advance = () => goTo(step === 6 ? 0 : step + 1);

  function markInteracted() {
    if (!hint || hint.classList.contains('is-gone')) return;
    hint.classList.add('is-gone');
    hint.setAttribute('aria-hidden', 'true');
  }

  /* controls */
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.45;
  controls.autoRotateSpeed = 1.0;
  controls.touches = { ONE: THREE.TOUCH.ROTATE };
  canvas.style.touchAction = 'pan-y'; // one-finger vertical swipes still scroll the page
  controls.addEventListener('start', () => { dragging = true; if (camTw) camTw.angle = false; markInteracted(); });
  controls.addEventListener('end', () => { dragging = false; lastInteract = performance.now(); });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const meshes = pieces.map((p) => p.mesh);
  let down = null;
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const dt = performance.now() - down.t;
    down = null;
    if (moved > 8 || dt > 500) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObjects(meshes, false).length) {
      markInteracted();
      advance();
    }
  };
  const onCancel = () => { down = null; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);

  const onBack = () => { markInteracted(); goTo(step - 1); };
  const onNext = () => { markInteracted(); advance(); };
  backBtn.addEventListener('click', onBack);
  nextBtn.addEventListener('click', onNext);
  const termHandlers = termBtns.map((btn) => {
    const h = () => { markInteracted(); goTo(Number(btn.dataset.goStep)); };
    btn.addEventListener('click', h);
    return h;
  });

  /* per-frame updates */
  function stepFade(t) {
    if (!fadeTw) return;
    const e = t - fadeTw.t0;
    if (e < 140) { fadeMul = fadeTw.from * (1 - e / 140); return; }
    if (!fadeTw.snapped) {
      fadeTw.snapped = true;
      for (const p of pieces) { p.cur = targetFor(step, p); p.tw = null; }
      camTw = null;
      camDist = fitDist(FIT_R[step]);
      const v = viewTargets(step);
      if (v.th1 !== null) camera.position.setFromSpherical(_sph.set(camDist, v.ph1, v.th1));
    }
    fadeMul = clamp01((e - 140) / 180);
    if (e >= 320) { fadeMul = 1; fadeTw = null; }
  }

  function stepCamera(t) {
    if (!camTw) return;
    const k = clamp01((t - camTw.t0) / camTw.dur), e = easeInOut(k);
    camDist = lerp(camTw.d0, camTw.d1, e);
    if (camTw.angle) camera.position.setFromSpherical(_sph.set(camDist, lerp(camTw.ph0, camTw.ph1, e), lerp(camTw.th0, camTw.th1, e)));
    if (k >= 1) camTw = null;
  }

  function stepPieces(t) {
    let busy = false;
    for (const p of pieces) {
      const tw = p.tw, c = p.cur;
      if (tw) {
        const raw = (t - tw.t0) / tw.dur;
        if (raw >= 0) {
          const k = clamp01(raw), e = tw.ease(k), f = easeInOut(k), a = tw.from, b = tw.to;
          c.x = lerp(a.x, b.x, e); c.y = lerp(a.y, b.y, e); c.z = lerp(a.z, b.z, e); c.s = lerp(a.s, b.s, e);
          c.o = lerp(a.o, b.o, f); c.g = lerp(a.g, b.g, f); c.sh = lerp(a.sh, b.sh, f);
          if (raw >= 1) { Object.assign(c, b); p.tw = null; }
        }
        if (p.tw) busy = true;
      }
      p.mesh.position.set(p.base.x + c.x, p.base.y + c.y, p.base.z + c.z);
      p.mesh.scale.setScalar(c.s);
      const o = c.o * fadeMul;
      const sh = c.sh ?? 0.55;
      const lo = clamp01(sh / 0.55), hi = clamp01((sh - 0.55) / 0.45);
      p.mat.opacity = o;
      p.mat.roughness = sh < 0.55 ? lerp(0.55, 0.08, lo) : lerp(0.08, 0.03, hi);
      p.mat.clearcoat = lerp(0.08, 1.0, lo);
      p.mat.clearcoatRoughness = sh < 0.55 ? lerp(0.5, 0.05, lo) : lerp(0.05, 0.015, hi);
      p.mat.envMapIntensity = sh < 0.55 ? lerp(0.25, 1.35, lo) : lerp(1.35, 1.85, hi);
      p.mat.iridescence = sh < 0.55 ? lerp(0, 0.35, lo) : lerp(0.35, 0.48, hi);
      p.mat.emissiveIntensity = c.g;
      p.mesh.visible = o > 0.01;
    }
    anyBusy = busy;
  }

  function updateLabelAnchor() {
    const f = FOCUS[step];
    if (!f) return;
    let n = 0, top = -Infinity;
    _v.set(0, 0, 0);
    for (const p of pieces) {
      if (p.kind !== f) continue;
      _v.add(p.mesh.position);
      top = Math.max(top, p.mesh.position.y + (p.size[1] / 2) * p.mesh.scale.y);
      n++;
    }
    _v.divideScalar(n);
    lblMain.obj.position.set(_v.x, top + 0.5, _v.z);
  }

  function updateSparkles(t) {
    if (!spark || reduced) { sparkles.visible = false; return; }
    const k = (t - spark.t0) / 1100;
    if (k < 0) return;
    if (k >= 1) { spark = null; sparkles.visible = false; sMat.opacity = 0; return; }
    sparkles.visible = true;
    const e = easeOut(k), rad = 2.35 + 1.5 * e;
    for (let i = 0; i < SN; i++) {
      const m = sMeta[i], r = rad * m.r;
      sPos[i * 3] = Math.cos(m.ang) * r;
      sPos[i * 3 + 1] = m.y * (0.6 + e * 0.6);
      sPos[i * 3 + 2] = Math.sin(m.ang) * r;
    }
    sGeo.attributes.position.needsUpdate = true;
    sMat.opacity = Math.sin(Math.PI * k);
    sMat.size = 0.26 * (1 - 0.35 * k);
  }

  let lastT = 0, firstFrame = true;
  function frame(t) {
    const dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;
    stepFade(t); stepCamera(t); stepPieces(t);

    if (reduced) group.position.y = 0;
    else { floatT += dt; group.position.y = Math.sin(floatT * 1.2) * 0.07; }

    controls.autoRotate = !reduced && (step === 0 || step === 6) && !dragging && !camTw && !anyBusy && t - lastInteract > 1500;
    controls.update(dt);
    camera.position.setLength(camDist);

    markerO += ((step === 0 ? 1 : 0) - markerO) * (1 - Math.exp(-dt * (reduced ? 20 : 8)));
    marker.visible = markerO > 0.01;
    segA.material.opacity = segB.material.opacity = markerO * 0.9;

    spread += ((step >= 1 && step <= 5 ? 1.18 : 1) - spread) * (1 - Math.exp(-dt * 5));
    shadow.scale.setScalar(spread * (1 - group.position.y * 0.35));
    shadowMat.opacity = shadowBase * (1 - (spread - 1) * 1.2);

    updateLabelAnchor();
    updateSparkles(t);
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
    if (firstFrame) {
      firstFrame = false;
      root.dataset.bcState = 'ready';
    }
  }

  /* sizing + pause when hidden */
  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const d = fitDist(FIT_R[step]);
    if (camTw) camTw.d1 = d; else camDist = d;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  let inView = true, running = false;
  function syncLoop() {
    const run = inView && !document.hidden;
    if (run && !running) { running = true; lastT = performance.now(); renderer.setAnimationLoop(frame); }
    else if (!run && running) { running = false; renderer.setAnimationLoop(null); }
  }
  const io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; syncLoop(); }, { threshold: 0 });
  io.observe(host);
  document.addEventListener('visibilitychange', syncLoop);

  const mo = new MutationObserver(applyTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  mqDark.addEventListener('change', applyTheme);
  const onReduce = (e) => { reduced = e.matches; if (reduced) { spark = null; sparkles.visible = false; } };
  mqReduce.addEventListener('change', onReduce);

  /* init */
  applyTheme();
  resize();
  syncUI();

  function dispose() {
    renderer.setAnimationLoop(null);
    clearTimeout(labelTimer);
    ro.disconnect(); io.disconnect(); mo.disconnect();
    document.removeEventListener('visibilitychange', syncLoop);
    mqDark.removeEventListener('change', applyTheme);
    mqReduce.removeEventListener('change', onReduce);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    backBtn.removeEventListener('click', onBack);
    nextBtn.removeEventListener('click', onNext);
    termBtns.forEach((btn, i) => btn.removeEventListener('click', termHandlers[i]));
    controls.dispose();
    pieces.forEach((p) => { p.geo.dispose(); p.mat.dispose(); });
    [segA, segB].forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
    shadow.geometry.dispose(); shadowMat.map.dispose(); shadowMat.dispose();
    sGeo.dispose(); sMat.map.dispose(); sMat.dispose();
    env.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    labelRenderer.domElement.remove();
    root.__bc = null;
  }

  root.__bc = { goTo, dispose };
  if (import.meta.env.DEV) {
    root.__bcDebug = () => ({
      step,
      pieces: pieces.map((p) => ({
        kind: p.kind,
        color: '#' + p.mat.color.getHexString(),
        opacity: +p.mat.opacity.toFixed(2),
        pos: p.mesh.position.toArray().map((v) => +v.toFixed(2)),
        size: p.size,
      })),
    });
  }
  return dispose;
}
