// @ts-nocheck
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const PI = Math.PI;

const CFG = {
  motherboard: { rot: [PI / 2, 0, 0], fit: [0, 1],    size: 1.32, pos: [0.10,  0.16, 0],    snap: ['z', -0.88] },
  cpu:         { rot: [PI / 2, 0, 0], fit: [0, 1],    size: 0.24, pos: [0.06,  0.40, 0],    snap: ['z', -0.56] },
  cooler:      { rot: [PI / 2, 0, 0], fit: [0, 1],    size: 0.44, pos: [0.06,  0.40, 0],    snap: ['z', -0.54] },
  gpu:         { rot: [0, 0, 0],      fit: [0],       size: 1.24, pos: [0.08, -0.06, 0],    snap: ['z', -0.54] },
  psu:         { rot: [0, 0, 0],      fit: [0, 1, 2], size: 0.62, pos: [0.46,  0,   -0.26], snap: ['y', -0.92] },
  hdd:         { rot: [0, PI / 2, 0], fit: [0, 1, 2], size: 0.58, pos: [-0.36, 0,    0.20], snap: ['y', -0.92] },
  ssd:         { rot: [0, PI / 2, 0], fit: [0, 1, 2], size: 0.44, pos: [0.30,  0,    0.24], snap: ['y', -0.92] },
};

const KEYS = ['motherboard', 'cpu', 'cooler', 'gpu', 'psu', 'hdd', 'ssd'];

const OFF = {
  psu:         [ 0.85, -0.45,  0.45],
  motherboard: [ 0.00,  0.00, -0.25],
  cpu:         [ 0.00,  0.58,  0.35],
  cooler:      [-0.18,  0.58,  0.95],
  ram:         [ 0.68,  0.35,  0.55],
  ssd:         [ 0.78,  0.45,  0.60],
  hdd:         [-0.78,  0.45,  0.60],
  gpu:         [-0.08, -0.32,  0.80],
  intakeFans:  [-0.78,  0.00,  0.00],
  exhaust:     [ 0.00,  0.38, -0.18],
};

const CAB = [
  { a: 'psu', b: 'motherboard', c: 0xe0b83e, pts: [[0.46, -0.52, -0.26], [0.68, -0.30, -0.38], [0.74, 0.12, -0.50], [0.64, 0.18, -0.60]] },
  { a: 'psu', b: 'gpu',         c: 0xe0b83e, pts: [[0.34, -0.52, -0.12], [0.24, -0.36, -0.14], [0.22, -0.16, -0.22]] },
  { a: 'ssd', b: 'motherboard', c: 0x4a8cff, pts: [[0.32, -0.88,  0.24], [0.64, -0.76,  0.06], [0.74, -0.58, -0.22], [0.56, -0.42, -0.58]] },
  { a: 'hdd', b: 'motherboard', c: 0x4a8cff, pts: [[-0.36, -0.82, 0.20], [-0.52, -0.68,  0.04], [-0.24, -0.56, -0.34], [-0.08, -0.42, -0.58]] },
];

const STEPS = [
  {
    id: 'case',
    pill: 'Whole PC',
    title: 'Inside a computer',
    desc: 'A desktop computer looks like one solid box. Let\u2019s open it up and inspect the parts inside.',
    open: false,
    focus: null,
    yaw: 0.72,
    pitch: 0.30,
    radius: 1.52,
    color: '#1cb0f6',
  },
  {
    id: 'split',
    pill: 'Split',
    title: 'Pulled apart',
    desc: 'Eleven parts work together inside. Tap any part chip or Next to look closely at each one.',
    open: true,
    focus: null,
    yaw: 0.72,
    pitch: 0.34,
    radius: 2.55,
    color: '#18a999',
  },
  {
    id: 'psu',
    pill: 'PSU',
    title: 'Power supply',
    desc: 'Turns high-voltage power from the wall socket into the steady, low voltages every part needs.',
    open: true,
    focus: ['psu'],
    yaw: 0.80,
    pitch: 0.35,
    radius: 1.65,
    color: '#d48000',
  },
  {
    id: 'motherboard',
    pill: 'Board',
    title: 'Motherboard',
    desc: 'The main circuit board. Every part plugs into it, and copper traces carry signals between them.',
    open: true,
    focus: ['motherboard'],
    yaw: 0.30,
    pitch: 0.25,
    radius: 1.95,
    color: '#1f7edc',
  },
  {
    id: 'cpu',
    pill: 'CPU',
    title: 'CPU',
    desc: 'The processor. It follows instructions and performs calculations billions of times a second.',
    open: true,
    focus: ['cpu'],
    yaw: 0.30,
    pitch: 0.25,
    radius: 1.62,
    color: '#e5484d',
  },
  {
    id: 'cooler',
    pill: 'Cooler',
    title: 'CPU cooler',
    desc: 'Pulls heat away from the CPU through a metal heatsink and fan so it never slows down.',
    open: true,
    focus: ['cooler'],
    yaw: 0.35,
    pitch: 0.30,
    radius: 1.72,
    color: '#18a999',
  },
  {
    id: 'ram',
    pill: 'RAM',
    title: 'RAM',
    desc: 'Fast short-term memory holding whatever you are using right now. It clears when power turns off.',
    open: true,
    focus: ['ram'],
    yaw: 0.60,
    pitch: 0.30,
    radius: 1.55,
    color: '#1cb0f6',
  },
  {
    id: 'ssd',
    pill: 'SSD',
    title: 'SSD',
    desc: 'Fast flash storage for the operating system, apps and files, with zero moving parts.',
    open: true,
    focus: ['ssd'],
    yaw: 0.65,
    pitch: 0.45,
    radius: 1.52,
    color: '#58a700',
  },
  {
    id: 'hdd',
    pill: 'HDD',
    title: 'Hard drive',
    desc: 'High-capacity magnetic storage. A spinning platter stores vast libraries of data reliably.',
    open: true,
    focus: ['hdd'],
    yaw: -0.60,
    pitch: 0.45,
    radius: 1.55,
    color: '#7c5cff',
  },
  {
    id: 'gpu',
    pill: 'GPU',
    title: 'Graphics card (GPU)',
    desc: 'A parallel processor built to draw graphics and run thousands of small math tasks at once.',
    open: true,
    focus: ['gpu'],
    yaw: 0.40,
    pitch: 0.20,
    radius: 1.75,
    color: '#f28c28',
  },
  {
    id: 'fans',
    pill: 'Fans',
    title: 'Case fans',
    desc: 'Front intake fans pull cool air in while the top exhaust fan pushes warm air out.',
    open: true,
    focus: ['intakeFans', 'exhaust'],
    yaw: -0.70,
    pitch: 0.35,
    radius: 2.05,
    color: '#18a999',
  },
  {
    id: 'io',
    pill: 'I/O',
    title: 'I/O ports',
    desc: 'Sockets along the board\u2019s rear edge \u2014 USB, HDMI, audio and Ethernet \u2014 linking outside devices.',
    open: true,
    focus: ['motherboard'],
    pt: [-0.45, 0.04, -0.52],
    yaw: -1.10,
    pitch: 0.25,
    radius: 1.75,
    color: '#1f7edc',
  },
  {
    id: 'cables',
    pill: 'Cables',
    title: 'Cables',
    desc: 'Carry power (yellow) and data (blue) between components so the whole machine acts as one.',
    open: true,
    focus: ['cables'],
    cab: true,
    yaw: 0.60,
    pitch: 0.35,
    radius: 2.35,
    color: '#e0b83e',
  },
  {
    id: 'rebuilt',
    pill: 'Assembled',
    title: 'Back together',
    desc: 'Slide every part back inside \u2014 power, storage, cooling, memory and logic working together.',
    open: false,
    focus: null,
    yaw: 0.72,
    pitch: 0.30,
    radius: 1.54,
    color: '#58cc02',
  },
];

const LAST_STEP = STEPS.length - 1;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function isDark() {
  const d = document.documentElement;
  if (d.classList.contains('dark') || d.dataset.theme === 'dark') return true;
  if (d.classList.contains('light') || d.dataset.theme === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

function softShadowTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0.0, 'rgba(15, 25, 40, 0.38)');
  gr.addColorStop(0.48, 'rgba(15, 25, 40, 0.14)');
  gr.addColorStop(1.0, 'rgba(15, 25, 40, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function prepModel(sc, cfg) {
  const g = new THREE.Group();
  g.add(sc);
  sc.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
  sc.updateMatrixWorld(true);

  const b0 = new THREE.Box3().setFromObject(sc);
  const sz = new THREE.Vector3();
  b0.getSize(sz);
  let maxAxis = 0;
  for (const ax of cfg.fit) {
    maxAxis = Math.max(maxAxis, sz.getComponent(ax));
  }
  const s = cfg.size / (maxAxis || 1);
  sc.scale.multiplyScalar(s);
  sc.updateMatrixWorld(true);

  const b1 = new THREE.Box3().setFromObject(sc);
  const ct = new THREE.Vector3();
  b1.getCenter(ct);
  sc.position.sub(ct);
  g.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
  g.updateMatrixWorld(true);

  const b2 = new THREE.Box3().setFromObject(g);
  const axis = cfg.snap[0];
  g.position[axis] += cfg.snap[1] - b2.min[axis];
  g.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(g);
  return {
    grp: g,
    b: finalBox,
    basePos: g.position.clone(),
    baseRot: g.rotation.clone(),
  };
}

function buildCase(matsToDispose) {
  const g = new THREE.Group();
  const X0 = -0.95, X1 = 0.95;
  const Y0 = -0.95, Y1 = 0.95;
  const Z0 = -0.92, Z1 = 0.62;
  const CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2;
  const W = X1 - X0, D = Z1 - Z0, H = Y1 - Y0;
  const F = 0.036;

  const fr = new THREE.MeshStandardMaterial({ color: 0x262932, metalness: 0.72, roughness: 0.34 });
  const dv = new THREE.MeshStandardMaterial({ color: 0x2e313a, metalness: 0.62, roughness: 0.42 });
  const gl = new THREE.MeshPhysicalMaterial({
    color: 0xb9d6ee,
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bl = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  matsToDispose.push(fr, dv, gl, bl);

  const box = (w, h, d, m, x, y, z) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z);
    o.userData.base = o.position.clone();
    g.add(o);
    return o;
  };

  // Perimeter rails & vertical posts
  for (const x of [X0, X1]) for (const z of [Z0, Z1]) box(F, H, F, fr, x, 0, z);
  for (const y of [Y0, Y1]) {
    for (const z of [Z0, Z1]) box(W, F, F, fr, CX, y, z);
    for (const x of [X0, X1]) box(F, F, D, fr, x, y, CZ);
  }

  // Foot pads
  const foot = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.7 });
  matsToDispose.push(foot);
  for (const x of [X0 + 0.14, X1 - 0.14]) {
    for (const z of [Z0 + 0.14, Z1 - 0.14]) {
      box(0.18, 0.06, 0.18, foot, x, Y0 - 0.03, z);
    }
  }

  // Bottom + top (with cutout for top exhaust fan)
  box(W, 0.025, D, dv, CX, Y0, CZ);
  const hx0 = -0.22, hx1 = 0.22, hz0 = -0.34, hz1 = 0.10;
  box(hx0 - X0, 0.025, D, dv, (X0 + hx0) / 2, Y1, CZ);
  box(X1 - hx1, 0.025, D, dv, (hx1 + X1) / 2, Y1, CZ);
  box(hx1 - hx0, 0.025, hz0 - Z0, dv, (hx0 + hx1) / 2, Y1, (Z0 + hz0) / 2);
  box(hx1 - hx0, 0.025, Z1 - hz1, dv, (hx0 + hx1) / 2, Y1, (hz1 + Z1) / 2);

  // Rear backplate spine & compact PSU shroud
  box(0.028, H, D, dv, X0, 0, CZ);
  box(W, 0.028, 0.03, dv, CX, 0.15, Z0 + 0.015);
  box(W, 0.02, D, dv, CX, -0.40, CZ);
  box(0.02, 0.53, D, dv, 0.14, -0.675, CZ);

  // Glass panels
  const glassFront = box(W, H, 0.02, gl, CX, 0, Z1);
  glassFront.userData.isGlass = true;
  const glassSide = box(0.02, H, D, gl, X1, 0, CZ);
  glassSide.userData.isGlass = true;

  // Front LED accent bar & button
  box(0.015, H - 0.20, 0.025, bl, X0 + 0.02, 0, Z1);
  box(0.05, 0.01, 0.05, bl, X0 + 0.20, Y1 + 0.015, Z1 - 0.10);

  return g;
}

function makeFan(radius, rotX, rotY, rotZ, x, y, z, matsToDispose) {
  const g = new THREE.Group();
  const frMat = new THREE.MeshStandardMaterial({ color: 0x20222a, roughness: 0.42, metalness: 0.35 });
  const blMat = new THREE.MeshStandardMaterial({
    color: 0x1cb0f6,
    emissive: 0x1488bf,
    emissiveIntensity: 0.42,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  matsToDispose.push(frMat, blMat);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.03, 10, 28), frMat);
  g.add(ring);

  const spin = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, 0.04, 16), frMat);
  hub.rotation.x = PI / 2;
  spin.add(hub);

  const bGeo = new THREE.BoxGeometry(radius * 0.65, radius * 0.20, 0.01);
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(bGeo, blMat);
    const a = (i / 7) * PI * 2;
    b.position.set(Math.cos(a) * radius * 0.48, Math.sin(a) * radius * 0.48, 0);
    b.rotation.set(0.32, 0, a);
    spin.add(b);
  }
  g.add(spin);
  g.userData.spin = spin;
  g.rotation.set(rotX, rotY, rotZ);
  g.position.set(x, y, z);
  return g;
}

function buildRAM(cpuPos, matsToDispose) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, metalness: 0.65, roughness: 0.28 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xefb93c, metalness: 0.85, roughness: 0.2 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.85,
  });
  matsToDispose.push(darkMat, goldMat, glowMat);

  for (const dx of [-0.14, -0.23]) {
    const s = new THREE.Group();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.52, 0.18), darkMat));

    const pins = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.50, 0.024), goldMat);
    pins.position.set(0, 0, -0.095);
    s.add(pins);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.50, 0.028), glowMat);
    bar.position.set(0, 0, 0.092);
    s.add(bar);

    s.position.set(cpuPos.x + 0.40 + dx, cpuPos.y, -0.74);
    g.add(s);
  }
  return g;
}

export function mountInsideComputer(root) {
  const host = root.querySelector('[data-canvas]');
  const captionEl = root.querySelector('[data-caption]');
  const stepTitleEl = root.querySelector('[data-step-title]');
  const progressEl = root.querySelector('[data-ic-progress]');
  const hintEl = root.querySelector('[data-hint]');
  const backBtn = root.querySelector('[data-back]');
  const nextBtn = root.querySelector('[data-next]');
  const partBtns = [...root.querySelectorAll('[data-go-step]')];
  const leadSvg = root.querySelector('[data-lead]');
  const leadPath = root.querySelector('[data-lead-path]');
  const leadDot = root.querySelector('[data-lead-dot]');
  const calloutEl = root.querySelector('[data-callout]');
  const calloutKicker = root.querySelector('[data-callout-kicker]');
  const calloutTitle = root.querySelector('[data-callout-title]');
  const calloutBody = root.querySelector('[data-callout-body]');
  if (!host || !captionEl || !backBtn || !nextBtn) return () => {};

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const canvas = renderer.domElement;
  canvas.className = 'ic__gl';
  canvas.style.touchAction = 'pan-y';
  host.appendChild(canvas);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'ic__labels';
  host.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

  // Studio-quality lighting suited to dark metallic hardware on both light & dark themes
  const hemi = new THREE.HemisphereLight(0xf6faff, 0x3b4254, 0.85);
  const key = new THREE.DirectionalLight(0xfffcf5, 1.35);
  key.position.set(5, 8, 7);
  const rim = new THREE.DirectionalLight(0xbbe1ff, 0.65);
  rim.position.set(-5, 3, -5);
  const fill = new THREE.DirectionalLight(0xeef4ff, 0.45);
  fill.position.set(0, -4, 4);
  scene.add(hemi, key, rim, fill);

  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  const matsToDispose = [];
  const geosToDispose = [];

  // Ground soft contact shadow beneath chassis
  const shadowTex = softShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.72, depthWrite: false });
  const shadowGeo = new THREE.PlaneGeometry(3.6, 3.6);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -PI / 2;
  shadow.position.set(0, -1.04, -0.15);
  scene.add(shadow);

  // Floating 3D pill label
  const pillEl = document.createElement('div');
  pillEl.className = 'ic-label';
  const pillObj = new CSS2DObject(pillEl);
  pillObj.visible = false;
  scene.add(pillObj);

  // Build procedural chassis, fans, RAM, and dynamic cables
  const pcCase = buildCase(matsToDispose);
  rootGroup.add(pcCase);

  const intakeFans = new THREE.Group();
  for (const y of [-0.52, 0.0, 0.52]) {
    intakeFans.add(makeFan(0.24, 0, PI / 2, 0, -0.92, y, 0.05, matsToDispose));
  }
  rootGroup.add(intakeFans);

  const exhaust = makeFan(0.22, PI / 2, 0, 0, 0, 0.94, -0.12, matsToDispose);
  rootGroup.add(exhaust);

  const cables = new THREE.Group();
  rootGroup.add(cables);

  const parts = {
    intakeFans: { grp: intakeFans, basePos: intakeFans.position.clone() },
    exhaust:    { grp: exhaust,    basePos: exhaust.position.clone() },
  };
  let ramAdded = false;

  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = mqReduce.matches;

  function applyTheme() {
    const dark = isDark();
    hemi.intensity = dark ? 0.95 : 0.85;
    key.intensity = dark ? 1.45 : 1.32;
    shadowMat.opacity = dark ? 0.42 : 0.72;
  }

  /* ───────────── state & interaction ───────────── */
  let step = 0;
  let modelsLoaded = false;
  let openAmt = 0;
  let glassAmt = 0;
  let yaw = 0.72;
  let pitch = 0.32;
  let yawGoal = 0.72;
  let pitchGoal = 0.32;
  let camDist = 6.2;
  let camDistGoal = 6.2;
  let viewOffX = 0;
  let viewOffY = 0;
  const tgt = new THREE.Vector3(0, -0.05, 0);
  const tgtGoal = new THREE.Vector3(0, -0.05, 0);
  let lastInteract = performance.now();
  let dragging = false;
  let downPos = { x: 0, y: 0, lastX: 0, lastY: 0 };
  let activePointerId = null;
  let hintDone = false;
  let cablesKey = '';
  let calloutLeft = false;
  let lastLeadSig = '';

  const _v = new THREE.Vector3();
  const _box = new THREE.Box3();

  function fitDist(radius) {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    const aspect = w / h;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const fov = Math.min(vFov, hFov);
    const pad = STEPS[step]?.focus ? 1.12 : 1.04;
    return (radius / Math.sin(fov / 2)) * pad;
  }

  function partTargetPos(k) {
    const p = parts[k];
    if (!p) return null;
    const o = OFF[k];
    const ex = o && step > 0 && step < LAST_STEP ? openAmt : 0;
    return new THREE.Vector3(
      p.basePos.x + (o ? o[0] * ex : 0),
      p.basePos.y + (o ? o[1] * ex : 0),
      p.basePos.z + (o ? o[2] * ex : 0)
    );
  }

  function setDim(dimOn, focusList) {
    const dimMap = (rootObj, dim) => {
      rootObj.traverse((c) => {
        if (!c.isMesh || !c.material) return;
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        mats.forEach((m) => {
          if (m.userData._o === undefined) {
            m.userData._o = m.opacity;
            m.userData._t = m.transparent;
            m.userData._dw = m.depthWrite;
          }
          if (dim) {
            m.transparent = true;
            m.opacity = 0.11;
            m.depthWrite = false;
          } else {
            m.opacity = m.userData._o;
            m.transparent = m.userData._t;
            m.depthWrite = m.userData._dw;
          }
          m.needsUpdate = true;
        });
      });
    };

    const focus = focusList || [];
    for (const k of Object.keys(parts)) {
      dimMap(parts[k].grp, dimOn && !focus.includes(k));
    }
    dimMap(pcCase, dimOn);
    if (!dimOn) {
      pcCase.traverse((c) => {
        if (c.isMesh && c.userData.isGlass) {
          c.material.opacity = 0.18 * (1 - clamp(glassAmt, 0, 1));
          c.visible = glassAmt < 0.98;
        }
      });
    }
  }

  function buildCables() {
    const sig = KEYS.map((k) => {
      const p = parts[k];
      return p ? `${p.grp.position.x.toFixed(3)},${p.grp.position.y.toFixed(3)},${p.grp.position.z.toFixed(3)}` : '';
    }).join('|');
    if (sig === cablesKey && cables.children.length > 0) return;
    cablesKey = sig;

    while (cables.children.length) {
      const m = cables.children[0];
      cables.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }

    const posOf = (k) => {
      const p = parts[k];
      return p ? p.grp.position.clone().sub(p.basePos) : new THREE.Vector3();
    };

    for (const d of CAB) {
      const A = posOf(d.a);
      const B = posOf(d.b);
      const pts = d.pts.map((pt, i) => {
        const w = i / (d.pts.length - 1);
        return new THREE.Vector3(pt[0], pt[1], pt[2]).addScaledVector(A, 1 - w).addScaledVector(B, w);
      });
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, 22, 0.024, 8, false);
      const mat = new THREE.MeshStandardMaterial({
        color: d.c,
        emissive: d.c,
        emissiveIntensity: 0.34,
        roughness: 0.36,
      });
      cables.add(new THREE.Mesh(geo, mat));
    }
  }

  function updateFocusGoal() {
    const s = STEPS[step];
    camDistGoal = fitDist(s.radius || 2.5);
    if (s.pt) {
      const p = partTargetPos('motherboard') || new THREE.Vector3();
      tgtGoal.set(p.x + s.pt[0], p.y + s.pt[1], p.z + s.pt[2]);
      return;
    }
    if (s.focus && s.focus.length === 1 && parts[s.focus[0]]) {
      const k = s.focus[0];
      const delta = partTargetPos(k).sub(parts[k].basePos);
      tgtGoal.copy(parts[k].basePos).add(delta);
      return;
    }
    if (s.focus && s.focus.includes('intakeFans')) {
      tgtGoal.set(-0.95, 0, -0.10);
      return;
    }
    tgtGoal.set(0, -0.02, -0.08);
  }

  function updatePillAnchor() {
    const s = STEPS[step];
    if (!modelsLoaded || !s.focus || s.focus.length === 0) {
      pillObj.visible = false;
      pillEl.classList.remove('is-on');
      return;
    }

    pillEl.textContent = s.pill || s.title;
    pillEl.style.setProperty('--pill', s.color || '#1cb0f6');

    if (s.cab) {
      pillObj.position.set(0.35, 0.42, -0.35);
    } else if (s.pt && parts.motherboard) {
      const off = parts.motherboard.grp.position.clone().sub(parts.motherboard.basePos);
      pillObj.position.set(s.pt[0] + off.x, s.pt[1] + off.y + 0.42, s.pt[2] + off.z);
    } else if (s.focus[0] && parts[s.focus[0]]) {
      _box.setFromObject(parts[s.focus[0]].grp);
      _box.getCenter(_v);
      pillObj.position.set(_v.x, _box.max.y + 0.28, _v.z);
    } else {
      pillObj.position.set(0, 1.35, 0);
    }

    pillObj.visible = true;
    pillEl.classList.add('is-on');
  }

  function updateCalloutLeader() {
    if (!leadSvg || !leadPath || !leadDot || !calloutEl) return;
    const s = STEPS[step];
    const show = modelsLoaded && !!(s.focus && s.focus.length > 0 && pillObj.visible);
    if (!show) {
      if (!leadSvg.hasAttribute('hidden')) leadSvg.setAttribute('hidden', '');
      if (!calloutEl.hidden) calloutEl.hidden = true;
      lastLeadSig = '';
      return;
    }

    if (calloutEl.hidden) calloutEl.hidden = false;
    const hostRect = host.getBoundingClientRect();
    const pillRect = pillEl.getBoundingClientRect();
    if (hostRect.width <= 0 || pillRect.width <= 0) return;

    const px = pillRect.left - hostRect.left + pillRect.width / 2;
    const pyTop = pillRect.top - hostRect.top;
    const pyMid = pyTop + pillRect.height / 2;
    const pxLeft = pillRect.left - hostRect.left;
    const pxRight = pillRect.right - hostRect.left;

    // Flip callout card to opposite corner cleanly with hysteresis so it never overlaps the pill
    if (!calloutLeft && px > hostRect.width * 0.58) {
      calloutLeft = true;
    } else if (calloutLeft && px < hostRect.width * 0.42) {
      calloutLeft = false;
    }
    calloutEl.classList.toggle('is-left', calloutLeft);

    const cardRect = calloutEl.getBoundingClientRect();
    const cardLeft = cardRect.left - hostRect.left;
    const cardRight = cardRect.right - hostRect.left;
    const cardBottom = cardRect.bottom - hostRect.top;
    const cardMidY = cardRect.top - hostRect.top + Math.min(34, cardRect.height * 0.45);
    const tx = calloutLeft ? cardRight : cardLeft;
    const ty = clamp(cardMidY, 12, hostRect.height - 12);

    let sx = px;
    let sy = pyTop - 2;
    let d = '';

    if (sx >= cardLeft - 6 && sx <= cardRight + 6 && pyTop > cardBottom + 6) {
      // Pill sits cleanly beneath the card: connect vertically to the bottom border
      d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${sx.toFixed(1)} ${cardBottom.toFixed(1)}`;
    } else if (pyTop > ty + 14) {
      // Classic L-elbow: straight up from top of pill, rounded 90deg bend toward the card
      const dir = tx >= sx ? 1 : -1;
      const dx = Math.abs(tx - sx);
      const dy = sy - ty;
      const r = Math.min(10, dx * 0.45, dy * 0.45);
      d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${sx.toFixed(1)} ${(ty + r).toFixed(1)} Q ${sx.toFixed(1)} ${ty.toFixed(1)} ${(sx + dir * r).toFixed(1)} ${ty.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    } else {
      // Pill is near card height: exit horizontally from facing edge of pill
      sx = calloutLeft ? pxLeft - 3 : pxRight + 3;
      sy = pyMid;
      const midX = (sx + tx) / 2;
      d = `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${midX.toFixed(1)} ${sy.toFixed(1)} L ${midX.toFixed(1)} ${ty.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`;
    }

    if (leadSvg.hasAttribute('hidden')) leadSvg.removeAttribute('hidden');
    const sig = `${d}|${sx.toFixed(1)},${sy.toFixed(1)}`;
    if (sig !== lastLeadSig) {
      lastLeadSig = sig;
      leadPath.setAttribute('d', d);
      leadDot.setAttribute('cx', sx.toFixed(1));
      leadDot.setAttribute('cy', sy.toFixed(1));
    }
  }

  function syncUI() {
    const s = STEPS[step];
    const hasPartCallout = !!(s.focus && s.focus.length > 0);
    if (stepTitleEl) stepTitleEl.textContent = s.title;

    captionEl.textContent = s.desc;
    captionEl.hidden = hasPartCallout;

    if (calloutEl && calloutTitle && calloutBody && calloutKicker) {
      const partIdx = Math.max(1, step - 1);
      calloutKicker.textContent = `Part ${partIdx} of ${STEPS.length - 3}`;
      calloutTitle.textContent = s.title;
      calloutBody.textContent = s.desc;
      calloutEl.style.setProperty('--callout-c', s.color || '#1cb0f6');
      if (leadSvg) leadSvg.style.setProperty('--callout-c', s.color || '#1cb0f6');
      calloutEl.hidden = !(modelsLoaded && hasPartCallout);
    }

    backBtn.disabled = step === 0;
    nextBtn.textContent = step === LAST_STEP ? 'Start over' : 'Next';

    partBtns.forEach((btn) => {
      const targetStep = Number(btn.dataset.goStep);
      const isActive = targetStep === step;
      if (step === 0 || step === 1 || step === LAST_STEP) {
        btn.dataset.state = isActive ? 'active' : 'on';
      } else {
        btn.dataset.state = isActive ? 'active' : 'dim';
      }
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    if (hintEl && hintDone) hintEl.classList.add('is-gone');
  }

  function goTo(n, fromUser = true) {
    step = ((n % STEPS.length) + STEPS.length) % STEPS.length;
    const s = STEPS[step];
    if (fromUser && !hintDone) {
      hintDone = true;
    }
    if (fromUser) lastInteract = performance.now();

    yawGoal = s.yaw;
    pitchGoal = s.pitch;
    setDim(!!(s.focus && !s.cab), s.focus);
    updateFocusGoal();
    syncUI();
  }

  const onBack = () => {
    if (step > 0) goTo(step - 1, true);
  };
  const onNext = () => {
    goTo(step === LAST_STEP ? 0 : step + 1, true);
  };
  backBtn.addEventListener('click', onBack);
  nextBtn.addEventListener('click', onNext);

  const partHandlers = partBtns.map((btn) => {
    const fn = () => goTo(Number(btn.dataset.goStep), true);
    btn.addEventListener('click', fn);
    return fn;
  });

  // Pointer drag to orbit, quick tap without dragging advances the tour
  const onDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    activePointerId = e.pointerId;
    dragging = true;
    downPos = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY };
    lastInteract = performance.now();
    if (!hintDone) {
      hintDone = true;
      hintEl?.classList.add('is-gone');
    }
  };
  const onMove = (e) => {
    if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    const dx = e.clientX - downPos.lastX;
    const dy = e.clientY - downPos.lastY;
    downPos.lastX = e.clientX;
    downPos.lastY = e.clientY;
    yawGoal -= dx * 0.008;
    pitchGoal = clamp(pitchGoal + dy * 0.007, -0.45, 1.15);
    lastInteract = performance.now();
  };
  const onUp = (e) => {
    if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    dragging = false;
    activePointerId = null;
    const distSq = (e.clientX - downPos.x) ** 2 + (e.clientY - downPos.y) ** 2;
    if (distSq < 36) {
      onNext();
    }
  };
  const onCancel = () => {
    dragging = false;
    activePointerId = null;
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  /* ───────────── render loop ───────────── */
  let lastT = performance.now();
  let spinA = 0;
  let floatT = 0;
  let firstFrame = false;
  let lastCaseOpen = -1;
  let lastCaseGlass = -1;

  function frame(t) {
    const dt = Math.min((t - lastT) / 1000, 0.05);
    lastT = t;

    const s = STEPS[step];
    const animRate = reduced ? 24 : 5.5;
    const f = 1 - Math.exp(-dt * animRate);

    // Explode / assemble parts & glass panels
    openAmt += ((s.open ? 1 : 0) - openAmt) * f;
    glassAmt += (((s.open || step >= 1 && step <= 12) ? 1 : 0) - glassAmt) * f;

    const partsMoving = Math.abs(openAmt - lastCaseOpen) > 0.0005;
    const glassMoving = Math.abs(glassAmt - lastCaseGlass) > 0.0005;

    if (partsMoving) {
      for (const k of Object.keys(parts)) {
        const p = parts[k];
        const o = OFF[k];
        const ex = o && step > 0 ? openAmt : 0;
        p.grp.position.set(
          p.basePos.x + (o ? o[0] * ex : 0),
          p.basePos.y + (o ? o[1] * ex : 0),
          p.basePos.z + (o ? o[2] * ex : 0)
        );
      }
    }

    // Subtle open-shelf spread on case panels when inspecting inside (skip traversal when settled)
    if (partsMoving || glassMoving) {
      lastCaseOpen = openAmt;
      lastCaseGlass = glassAmt;
      pcCase.traverse((c) => {
        if (!c.isMesh) return;
        if (c.userData.isGlass) {
          c.position.z = c.userData.base.z + 1.15 * glassAmt;
          c.material.opacity = 0.18 * (1 - clamp(glassAmt, 0, 1));
          c.visible = glassAmt < 0.98;
        } else if (c.userData.base) {
          const b = c.userData.base;
          const spread = s.open ? openAmt : 0;
          c.position.set(
            b.x * (1 + spread * 0.28),
            b.y * (1 + spread * 0.18),
            b.z * (1 + spread * 0.25)
          );
        }
      });
    }

    // Cables visibility & geometry follow
    const showCables = s.open || step === LAST_STEP ? (step === 12 || step === 1 || step === LAST_STEP) : false;
    cables.visible = showCables && openAmt > 0.04;
    if (cables.visible) buildCables();

    // Spin cooling fans gently
    if (!reduced) {
      spinA += dt * 4.5;
      intakeFans.children.forEach((fn) => { if (fn.userData.spin) fn.userData.spin.rotation.z = spinA; });
      if (exhaust.userData.spin) exhaust.userData.spin.rotation.z = spinA;
    }

    // Gentle idle auto-rotation on overview steps
    if (!reduced && !dragging && (step === 0 || step === LAST_STEP) && t - lastInteract > 1500) {
      yawGoal += dt * 0.28;
    }

    // Gentle levitation when whole PC is closed
    if (reduced || s.open) {
      rootGroup.position.y += (0 - rootGroup.position.y) * f;
    } else {
      floatT += dt;
      rootGroup.position.y = Math.sin(floatT * 1.3) * 0.045;
    }

    // Camera orbit + target + smooth frustum offset (pushes focused part left & down away from top-right callout)
    const hasPartCallout = !!(s.focus && s.focus.length > 0 && modelsLoaded);
    viewOffX += ((hasPartCallout ? 0.14 : 0) - viewOffX) * f;
    viewOffY += ((hasPartCallout ? -0.20 : 0) - viewOffY) * f;
    const vw = host.clientWidth || 1;
    const vh = host.clientHeight || 1;
    if (Math.abs(viewOffX) > 0.001 || Math.abs(viewOffY) > 0.001) {
      camera.setViewOffset(vw, vh, vw * viewOffX, vh * viewOffY, vw, vh);
    } else {
      camera.clearViewOffset();
    }

    yaw += (yawGoal - yaw) * f;
    pitch += (pitchGoal - pitch) * f;
    camDist += (camDistGoal - camDist) * f;
    tgt.lerp(tgtGoal, f);

    const cp = Math.cos(pitch);
    camera.position.set(
      tgt.x + camDist * cp * Math.sin(yaw),
      tgt.y + camDist * Math.sin(pitch),
      tgt.z + camDist * cp * Math.cos(yaw)
    );
    camera.lookAt(tgt);

    // Shadow responds cleanly to vertical hover
    const shadowScale = 1 + openAmt * 0.18 - rootGroup.position.y * 0.25;
    shadow.scale.setScalar(shadowScale);

    updatePillAnchor();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
    updateCalloutLeader();

    if (!firstFrame && modelsLoaded) {
      firstFrame = true;
      root.dataset.icState = 'ready';
    }
  }

  function resize() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    labelRenderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camDistGoal = fitDist(STEPS[step].radius || 2.5);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);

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

  /* ───────────── lazy load 7 .glb models from /models/computer/ ───────────── */
  let disposed = false;
  (async () => {
    try {
      await MeshoptDecoder.ready;
      if (disposed) return;

      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);

      let doneCount = 0;
      await Promise.all(
        KEYS.map(
          (k) =>
            new Promise((resolve, reject) => {
              loader.load(
                `/models/computer/${k}.glb`,
                (gltf) => {
                  if (disposed) { resolve(null); return; }
                  const p = prepModel(gltf.scene, CFG[k]);
                  parts[k] = p;
                  rootGroup.add(p.grp);
                  if (k === 'cpu' && !ramAdded) {
                    ramAdded = true;
                    const ramGrp = buildRAM(p.basePos, matsToDispose);
                    parts.ram = { grp: ramGrp, basePos: ramGrp.position.clone() };
                    rootGroup.add(ramGrp);
                  }
                  doneCount++;
                  if (progressEl) {
                    progressEl.textContent = `Loading 3D hardware (${doneCount}/${KEYS.length})\u2026`;
                  }
                  resolve(p);
                },
                undefined,
                (err) => reject(err)
              );
            })
        )
      );

      if (disposed) return;
      modelsLoaded = true;
      lastCaseOpen = -1;
      lastCaseGlass = -1;
      setDim(!!(STEPS[step].focus && !STEPS[step].cab), STEPS[step].focus);
      updateFocusGoal();
      syncUI();
      syncLoop();
    } catch (err) {
      if (!disposed) {
        root.dataset.icState = 'fallback';
        if (progressEl) progressEl.textContent = '3D preview unavailable in this browser.';
        console.warn('[InsideComputer] Failed to initialize 3D hardware:', err);
      }
    }
  })();

  function dispose() {
    disposed = true;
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
    partBtns.forEach((btn, i) => btn.removeEventListener('click', partHandlers[i]));

    while (cables.children.length) {
      const m = cables.children[0];
      cables.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m?.dispose?.());
      }
    });
    matsToDispose.forEach((m) => m?.dispose?.());
    geosToDispose.forEach((g) => g?.dispose?.());
    shadowTex.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    envTex.dispose();

    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    labelRenderer.domElement.remove();
    root.__ic = null;
  }

  root.__ic = { goTo, dispose };
  return dispose;
}
