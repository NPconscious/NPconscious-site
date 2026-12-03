// @ts-nocheck
import {
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  ColorManagement,
  DirectionalLight,
  EquirectangularReflectionMapping,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  LineCurve3,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';

// Keep the exact hex colours we tuned (three r152+ would otherwise convert them to linear).
if (ColorManagement) ColorManagement.enabled = false;

export function mountLiquidOrb(root) {
  const stage = root.querySelector('.lo-stage');
  const labs = Array.from(root.querySelectorAll('.lo-label'));
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealMode = root.dataset.orbBehavior === 'reveal';
  const initialSplit = !revealMode && root.dataset.orbInitial !== 'merged';
  let revealTimeout = 0, destroyed = false, teardown = () => {};

  function revealBehindOrb() {
    const shell = root.closest('[data-orb-reveal]');
    const content = shell && shell.querySelector('[data-orb-reveal-content]');
    if (content) {
      content.removeAttribute('data-locked');
      content.removeAttribute('aria-hidden');
      content.inert = false;
      content.querySelector('[role="tab"]')?.focus({ preventScroll: true });
    }
    teardown();
    root.classList.add('lo-is-revealed');
  }

  function startReveal() {
    if (!revealMode || root.classList.contains('lo-is-bursting')) return;
    root.classList.add('lo-is-bursting');
    stage.setAttribute('aria-pressed', 'true');
    revealTimeout = window.setTimeout(revealBehindOrb, reduce ? 0 : 680);
  }

  let renderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true });
  } catch (e) {
    stage.classList.remove('lo-loading');
    stage.classList.add('lo-fallback');
    if (!revealMode) return () => {};
    const onFallbackClick = () => startReveal();
    const onFallbackKey = (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        startReveal();
      }
    };
    stage.addEventListener('click', onFallbackClick);
    stage.addEventListener('keydown', onFallbackKey);
    teardown = () => {
      if (destroyed) return;
      destroyed = true;
      window.clearTimeout(revealTimeout);
      stage.removeEventListener('click', onFallbackClick);
      stage.removeEventListener('keydown', onFallbackKey);
    };
    return teardown;
  }
  renderer.setClearColor(0x000000, 0);
  const dprCap = window.innerWidth < 700 ? 1.2 : 1.45; // keep raymarching within a mobile-friendly fill rate
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  stage.appendChild(renderer.domElement);

  const FOV = 35;
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.z = 6.4;
  const P = [[-1.2, 0.75], [1.2, 0.75], [0, -0.95]]; // droplet positions: Maths, Coding, Career

  /* ---------------- liquid: raymarched smooth-union of three spheres ---------------- */
  const NZ =
    'float hash(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}' +
    'float vn(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);' +
    'return mix(mix(mix(hash(i),hash(i+vec3(1.0,0.0,0.0)),f.x),mix(hash(i+vec3(0.0,1.0,0.0)),hash(i+vec3(1.0,1.0,0.0)),f.x),f.y),' +
    'mix(mix(hash(i+vec3(0.0,0.0,1.0)),hash(i+vec3(1.0,0.0,1.0)),f.x),mix(hash(i+vec3(0.0,1.0,1.0)),hash(i+vec3(1.0,1.0,1.0)),f.x),f.y),f.z);}';
  const lV = 'varying vec2 vUv;void main(){vUv=position.xy;gl_Position=vec4(position.xy,0.0,1.0);}';
  const lF = NZ +
    'uniform float uTime;uniform float uP;uniform float uGlass;uniform float uHover;uniform float uRipT;uniform float uRipA;uniform float uOrange;uniform float uBlue;uniform float uCareerGreen;uniform float uHeroOriginal;uniform float uTapWindow;uniform float uClickPulse;' +
    'uniform float uK;uniform float uR;uniform float uAsp;uniform float uTan;' +
    'uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uPtrW;uniform vec3 uRipW;varying vec2 vUv;' +
    'float smin(float a,float b,float k){float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);return mix(b,a,h)-k*h*(1.0-h);}' +
    'float map(vec3 p){' +
    ' float d=smin(smin(length(p-uC0)-uR,length(p-uC1)-uR,uK),length(p-uC2)-uR,uK);' +
    ' float n=(vn(p*1.1+vec3(0.0,uTime*0.10,uTime*0.06))-0.5)*0.35+(vn(p*2.0-vec3(uTime*0.08,0.0,uTime*0.05))-0.5)*0.12;' +
    ' float dd=length(p-uPtrW);n+=exp(-dd*dd*1.6)*uHover*0.16;' +
    ' vec3 rp=p-uRipW;float ra=atan(rp.y,rp.x);float rw=length(rp)-uRipT*1.65;' +
    ' float wave=sin(rw*8.0+0.22*sin(ra*3.0+uTime*0.55)+0.12*(vn(p*3.0+uTime*0.15)-0.5));' +
    ' n+=wave*exp(-rw*rw*1.25)*exp(-uRipT*0.82)*uRipA*0.42;' +
    ' n+=(vn(p*2.2+uTime*0.9)-0.5)*0.12*sin(3.14159*clamp(uP,0.0,1.0));' +
    ' return d-n*(0.4+0.6*uR/1.25)*(1.0+0.15*uClickPulse);}' +
    'void main(){' +
    ' vec3 ro=vec3(0.0,0.0,6.4);vec3 rd=normalize(vec3(vUv.x*uAsp*uTan,vUv.y*uTan,-1.0));' +
    ' float b=dot(ro,rd);float c=dot(ro,ro)-9.0;float disc=b*b-c;' +
    ' if(disc<0.0){gl_FragColor=vec4(0.0);return;}' +
    ' float t=-b-sqrt(disc);float tf=-b+sqrt(disc);float minD=1000.0;vec3 pm=ro;bool hit=false;' +
    ' for(int i=0;i<64;i++){vec3 p=ro+rd*t;float d=map(p);if(d<minD){minD=d;pm=p;}if(d<0.003){hit=true;break;}t+=d*0.75;if(t>tf)break;}' +
    ' float edge=1.0;vec3 p=ro+rd*t;' +
    ' if(!hit){if(minD>0.02){gl_FragColor=vec4(0.0);return;}p=pm;edge=1.0-minD/0.02;}' +
    ' vec2 e=vec2(0.004,-0.004);' +
    ' vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));' +
    ' vec3 v=-rd;float ndv=clamp(dot(n,v),0.0,1.0);float fr=pow(1.0-ndv,2.4);' +
    ' vec3 q=p*0.8;q+=0.6*vec3(vn(q*1.2+uTime*0.05),vn(q*1.2+7.0-uTime*0.04),vn(q*1.2+3.0));' +
    ' float g=smoothstep(0.50,0.78,vn(q*1.4+vec3(5.0,uTime*0.06,1.0)));' +
    ' float o=smoothstep(0.52,0.80,vn(q*1.3+vec3(-3.0,2.0,uTime*0.05)));' +
    ' float blueAccent=0.72+0.28*smoothstep(0.56,0.84,vn(q*1.55+vec3(-4.0,5.0,uTime*0.035)));' +
    ' vec3 col=mix(vec3(0.18,0.48,0.02),vec3(0.54,0.88,0.12),clamp(n.y*0.5+0.55+0.15*vn(q*2.0),0.0,1.0));' +
    ' col=mix(col,vec3(0.20,0.78,0.04),g*0.55);col=mix(col,vec3(1.0,0.78,0.04),o*0.45);col=mix(col,vec3(0.01,0.32,0.72),blueAccent);' +
    ' float a0=pow(max(1.0-length(p-uC0)/(uR*1.8),0.0),2.0);float a1=pow(max(1.0-length(p-uC1)/(uR*1.8),0.0),2.0);float a2=pow(max(1.0-length(p-uC2)/(uR*1.8),0.0),2.0);' +
    ' vec3 wt=vec3(a0,a1,a2)/(a0+a1+a2+0.001);' +
    ' vec3 tintGreen=wt.x*vec3(0.54,0.88,0.12)+wt.y*vec3(0.20,0.78,0.04)+wt.z*vec3(1.0,0.78,0.04);' +
    ' vec3 tint=mix(tintGreen,vec3(0.01,0.32,0.72),0.80);' +
    ' col=mix(col,tint,smoothstep(0.12,0.55,uP)*0.75);' +
    ' vec3 heroCol=mix(vec3(0.07,0.22,0.72),vec3(0.30,0.62,0.98),clamp(n.y*0.5+0.55+0.15*vn(q*2.0),0.0,1.0));' +
    ' heroCol=mix(heroCol,vec3(0.13,0.72,0.55),g*0.55);heroCol=mix(heroCol,vec3(0.98,0.74,0.28),o*0.45);heroCol=mix(heroCol,vec3(1.0,0.43,0.12),o*0.16);' +
    ' col=mix(col,heroCol,uHeroOriginal);' +
    ' col=mix(col,vec3(0.95,0.43,0.10),uOrange);' +
    ' col=mix(col,vec3(0.035,0.42,0.88),uBlue);' +
    ' col=mix(col,vec3(0.55,0.88,0.28),uCareerGreen);' +
    ' vec3 L=normalize(vec3(-0.4,0.7,0.6));vec3 h=normalize(L+v);' +
    ' float spec=pow(max(dot(n,h),0.0),70.0);float soft=pow(max(dot(n,h),0.0),8.0)*0.18;' +
    ' vec3 rimTint=mix(vec3(0.88,1.0,0.72),vec3(0.75,0.95,1.0),uHeroOriginal);' +
    ' vec3 softTint=mix(vec3(0.88,1.0,0.72),vec3(0.8,0.95,1.0),uHeroOriginal);' +
    ' col+=rimTint*fr*0.55+vec3(1.0)*spec*0.9+softTint*soft;col*=0.92+0.1*ndv;' +
    ' float a=mix(0.90,0.97,fr);' +
    ' float tapWin=uTapWindow*(1.0-smoothstep(0.05,0.42,uP))*pow(ndv,1.55);' +
    ' a=mix(a,clamp(0.36+0.52*fr+spec*0.50,0.0,0.97),tapWin);' +
    ' a=mix(a,clamp(0.14+0.62*fr+spec*0.8,0.0,0.95),uGlass);' +
    ' gl_FragColor=vec4(col,a*edge);}';

  const lm = new ShaderMaterial({
    vertexShader: lV, fragmentShader: lF, transparent: true, depthTest: false, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uP: { value: 0 }, uGlass: { value: 0 }, uHover: { value: 0 }, uRipT: { value: 9 }, uRipA: { value: 0.09 },
      uOrange: { value: root.classList.contains('lo-root--maths') ? 0.9 : 0 },
      uBlue: { value: root.classList.contains('lo-root--computer-science') ? 0.9 : 0 },
      uCareerGreen: { value: root.classList.contains('lo-root--career') ? 0.9 : 0 },
      uHeroOriginal: { value: root.classList.contains('lo-root--hero') ? 1 : 0 },
      uTapWindow: { value: revealMode ? 0 : 1 },
      uClickPulse: { value: 0 },
      uK: { value: 0.03 }, uR: { value: 1.25 }, uAsp: { value: 1 }, uTan: { value: Math.tan((FOV * Math.PI) / 360) },
      uC0: { value: new Vector3() }, uC1: { value: new Vector3() }, uC2: { value: new Vector3() },
      uPtrW: { value: new Vector3(0, 0, 1.25) }, uRipW: { value: new Vector3(0, 0, 1.25) },
    },
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), lm);
  quad.frustumCulled = false; quad.renderOrder = 3; scene.add(quad);
  const u = lm.uniforms;
  const cs = [u.uC0.value, u.uC1.value, u.uC2.value];

  /* ---------------- pillar symbols (3D glyphs inside the droplets) ---------------- */
  const sV = 'varying vec3 vN;varying vec3 vP;varying vec3 vView;void main(){vN=normalize(normalMatrix*normal);vP=position;vec4 mv=modelViewMatrix*vec4(position,1.0);vView=-mv.xyz;gl_Position=projectionMatrix*mv;}';
  const sF = 'uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform float uK;uniform float uTime;uniform float uAlpha;varying vec3 vN;varying vec3 vP;varying vec3 vView;' +
    'void main(){vec3 n=normalize(vN);vec3 v=normalize(vView);float ndv=clamp(abs(dot(n,v)),0.0,1.0);float fr=pow(1.0-ndv,2.4);' +
    ' float h=clamp(vP.y*uK+0.5+0.08*sin(vP.x*5.0+vP.z*4.0+uTime*0.6),0.0,1.0);' +
    ' vec3 col=mix(uC1,uC2,smoothstep(0.0,1.0,h));col=mix(col,uC3,smoothstep(0.55,1.0,h)*0.5);' +
    ' vec3 L=normalize(vec3(-0.4,0.7,0.6));vec3 hv=normalize(L+v);float spec=pow(max(dot(n,hv),0.0),70.0);float soft=pow(max(dot(n,hv),0.0),8.0)*0.18;' +
    ' col+=vec3(0.88,1.0,0.72)*fr*0.5+vec3(1.0)*spec*0.9+vec3(0.88,1.0,0.72)*soft;gl_FragColor=vec4(col,mix(0.92,0.98,fr)*uAlpha);}';
  const allMats = [];
  function M(c1, c2, c3, k) {
    const m = new ShaderMaterial({
      vertexShader: sV, fragmentShader: sF, transparent: true,
      uniforms: { uC1: { value: new Color(c1) }, uC2: { value: new Color(c2) }, uC3: { value: new Color(c3) }, uK: { value: k }, uTime: { value: 0 }, uAlpha: { value: 1 } },
    });
    allMats.push(m); return m;
  }
  const BD = 0x397f00, BL = 0x58cc02, GR = 0x89e219, GO = 0xffc800;
  const V = (x, y) => new Vector3(x, y, 0);
  function addBar(grp, mat, a, b, r) {
    const A = V(a[0], a[1]), B = V(b[0], b[1]);
    grp.add(new Mesh(new TubeGeometry(new LineCurve3(A, B), 1, r, 14, false), mat));
    [A, B].forEach((pt) => { const g = new SphereGeometry(r, 14, 14); g.translate(pt.x, pt.y, 0); grp.add(new Mesh(g, mat)); });
  }
  function addRing(grp, mat, x, y, R, r) { const g = new TorusGeometry(R, r, 12, 32); g.translate(x, y, 0); grp.add(new Mesh(g, mat)); }

  const maths = new Group(), mmat = M(BD, BL, GR, 1.0);           // + - % /
  addBar(maths, mmat, [-0.42, 0.28], [-0.14, 0.28], 0.035); addBar(maths, mmat, [-0.28, 0.14], [-0.28, 0.42], 0.035);
  addBar(maths, mmat, [0.14, 0.28], [0.42, 0.28], 0.035);
  addRing(maths, mmat, -0.39, -0.15, 0.055, 0.022); addRing(maths, mmat, -0.17, -0.41, 0.055, 0.022); addBar(maths, mmat, [-0.14, -0.12], [-0.42, -0.44], 0.03);
  addBar(maths, mmat, [0.18, -0.43], [0.38, -0.13], 0.035);
  maths.userData.sc = 0.9;

  const coding = new Group(), cmat = M(BD, GR, BL, 1.0);          // </>
  addBar(coding, cmat, [-0.14, 0.24], [-0.38, 0.0], 0.048); addBar(coding, cmat, [-0.38, 0.0], [-0.14, -0.24], 0.048);
  addBar(coding, cmat, [-0.07, -0.28], [0.07, 0.28], 0.042);
  addBar(coding, cmat, [0.14, 0.24], [0.38, 0.0], 0.048); addBar(coding, cmat, [0.38, 0.0], [0.14, -0.24], 0.048);
  coding.userData.sc = 1.15;

  const career = new Group(), kmat = M(BD, GO, 0xffe29a, 1.0);    // $
  const S = new CatmullRomCurve3([
    new Vector3(0.17, 0.2, 0), new Vector3(0, 0.31, 0), new Vector3(-0.17, 0.19, 0), new Vector3(-0.1, 0.06, 0),
    new Vector3(0, 0, 0), new Vector3(0.1, -0.06, 0), new Vector3(0.17, -0.19, 0), new Vector3(0, -0.31, 0), new Vector3(-0.17, -0.2, 0),
  ]);
  career.add(new Mesh(new TubeGeometry(S, 90, 0.05, 14, false), kmat));
  [[0.17, 0.2], [-0.17, -0.2]].forEach((p) => { const g = new SphereGeometry(0.05, 14, 14); g.translate(p[0], p[1], 0); career.add(new Mesh(g, kmat)); });
  addBar(career, kmat, [0, 0.43], [0, -0.43], 0.028);
  career.userData.sc = 1.1;

  const shapes = [maths, coding, career], groups = [];
  shapes.forEach((s) => {
    const g = new Group();
    s.scale.setScalar(s.userData.sc || 1);
    s.children.forEach((ch) => { ch.renderOrder = 1; });
    g.add(s); g.visible = false; scene.add(g); groups.push(g);
  });

  /* ---------------- trapped geometric click cursor inside the hero orb ---------------- */
  const isDarkMode = () => {
    const explicit = document.documentElement.getAttribute('data-theme');
    if (explicit === 'dark') return true;
    if (explicit === 'light') return false;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  };

  function makeRoundedCursorShape() {
    const pts = [
      [-0.22, 0.34],  // tip
      [-0.22, -0.22], // left wing
      [-0.07, -0.12], // inner left notch
      [0.03, -0.32],  // tail left
      [0.15, -0.26],  // tail right
      [0.05, -0.08],  // inner right notch
      [0.24, -0.06],  // right wing
    ];
    const r = 0.036;
    const shape = new Shape();
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const prev = pts[(i - 1 + n) % n];
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      const v1x = prev[0] - curr[0], v1y = prev[1] - curr[1];
      const v2x = next[0] - curr[0], v2y = next[1] - curr[1];
      const l1 = Math.hypot(v1x, v1y) || 1;
      const l2 = Math.hypot(v2x, v2y) || 1;
      const d = Math.min(r, l1 * 0.36, l2 * 0.36);
      const p1x = curr[0] + (v1x / l1) * d, p1y = curr[1] + (v1y / l1) * d;
      const p2x = curr[0] + (v2x / l2) * d, p2y = curr[1] + (v2y / l2) * d;
      if (i === 0) shape.moveTo(p1x, p1y);
      else shape.lineTo(p1x, p1y);
      shape.quadraticCurveTo(curr[0], curr[1], p2x, p2y);
    }
    shape.closePath();
    return shape;
  }

  function makeLiquidEnvTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 32;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, 32);
      g.addColorStop(0.0, '#ffffff');
      g.addColorStop(0.32, '#e2f7ff');
      g.addColorStop(0.68, '#7dd3fc');
      g.addColorStop(1.0, '#1e6ec7');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(20, 9, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new CanvasTexture(c);
    tex.mapping = EquirectangularReflectionMapping;
    return tex;
  }

  function makeCausticShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0.0, 'rgba(6, 48, 96, 0.34)');
      g.addColorStop(0.45, 'rgba(24, 132, 184, 0.14)');
      g.addColorStop(0.72, 'rgba(190, 244, 255, 0.10)');
      g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    return new CanvasTexture(c);
  }

  const tapGroup = new Group();
  const cursorPivot = new Group();
  let envTex = null, causticTex = null;
  let cursorMat = null, causticMat = null;
  let ringMats = [], tipRings = [];
  let themeObserver = null, darkQuery = null, onThemeSync = () => {};

  if (!revealMode) {
    const hemi = new HemisphereLight(0xf6fcff, 0x6dd3ff, 1.85);
    const keyLight = new DirectionalLight(0xffffff, 2.7);
    keyLight.position.set(-2.5, 4.0, 4.5);
    const rimLight = new DirectionalLight(0xa5f3fc, 1.45);
    rimLight.position.set(3.0, -2.0, 2.5);
    scene.add(hemi, keyLight, rimLight);

    envTex = makeLiquidEnvTexture();
    causticTex = makeCausticShadowTexture();

    const cursorGeo = new ExtrudeGeometry(makeRoundedCursorShape(), {
      depth: 0.085,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.038,
      bevelThickness: 0.042,
      curveSegments: 16,
    });
    cursorGeo.center();
    cursorGeo.computeBoundingBox();
    const bb = cursorGeo.boundingBox;
    const tipLocal = new Vector3((bb ? bb.min.x : -0.22) + 0.045, (bb ? bb.max.y : 0.34) - 0.045, 0.02);

    cursorMat = new MeshPhysicalMaterial({
      color: new Color(0xe4f8ff),
      transmission: 0.9,
      thickness: 1.0,
      ior: 1.3,
      roughness: 0.15,
      metalness: 0.0,
      iridescence: 0.45,
      iridescenceIOR: 1.33,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      envMap: envTex,
      envMapIntensity: 1.45,
      attenuationColor: new Color(0xbef0ff),
      attenuationDistance: 1.15,
      emissive: new Color(0x9ceaff),
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.96,
    });

    const cursorMesh = new Mesh(cursorGeo, cursorMat);
    cursorMesh.renderOrder = 1;
    cursorPivot.add(cursorMesh);

    // Two concentric tap-ripple rings sharing ONE geometry, emanating from the cursor tip
    const tipRingGeo = new RingGeometry(0.16, 0.184, 48);
    ringMats = [0, 1].map(
      () =>
        new MeshBasicMaterial({
          color: new Color(0xe0f7ff),
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
    );
    tipRings = ringMats.map((rm) => {
      const m = new Mesh(tipRingGeo, rm);
      m.position.copy(tipLocal);
      m.renderOrder = 1;
      m.visible = false;
      cursorPivot.add(m);
      return m;
    });

    // Faint soft shadow/caustic on the inside wall of the orb beneath the cursor
    causticMat = new MeshBasicMaterial({
      map: causticTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const causticMesh = new Mesh(new PlaneGeometry(0.92, 0.92), causticMat);
    causticMesh.position.set(0.02, -0.10, -0.26);
    causticMesh.renderOrder = 1;
    tapGroup.add(causticMesh);

    cursorPivot.rotation.set(0.16, -0.14, 0.04);
    cursorPivot.scale.setScalar(0.84);
    tapGroup.add(cursorPivot);

    onThemeSync = () => {
      const dark = isDarkMode();
      if (cursorMat) {
        cursorMat.color.setHex(dark ? 0xf5fcff : 0xe4f8ff);
        cursorMat.emissive.setHex(dark ? 0xc8f4ff : 0x9ceaff);
        cursorMat.emissiveIntensity = dark ? 0.88 : 0.72;
        cursorMat.attenuationColor.setHex(dark ? 0xe6f9ff : 0xbef0ff);
      }
      ringMats.forEach((rm) => rm.color.setHex(dark ? 0xffffff : 0xf2fbff));
      if (causticMat) causticMat.opacity = dark ? 0.24 : 0.34;
    };
    onThemeSync();
    themeObserver = new MutationObserver(onThemeSync);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    darkQuery = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
    darkQuery?.addEventListener?.('change', onThemeSync);
  }

  tapGroup.visible = !revealMode && !initialSplit;
  scene.add(tapGroup);

  /* ---------------- sizing ---------------- */
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); u.uAsp.value = w / h;
  }
  resize();
  const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(stage); else window.addEventListener('resize', resize);

  /* ---------------- interaction ---------------- */
  const ptr = new Vector3(0, 0, 1), tgtPtr = new Vector3(0, 0, 1);
  let tgtHover = 0, T = initialSplit ? 1 : 0, q = T, ripT = 9, settled = true;
  function onMove(ev) {
    const r = stage.getBoundingClientRect();
    const nx = ((ev.clientX - r.left) / r.width - 0.5) * 2, ny = -((ev.clientY - r.top) / r.height - 0.5) * 2;
    const x = nx / 0.62, y = ny / 0.62, m = Math.hypot(x, y);
    const nextHover = m < 1.35 ? 1 : 0;
    let cx = x, cy = y; if (m > 1) { cx /= m; cy /= m; }
    tgtPtr.set(cx, cy, Math.sqrt(Math.max(0, 1 - cx * cx - cy * cy))).normalize();
    if (nextHover && !tgtHover && settled && !revealMode && !reduce) {
      u.uRipW.value.copy(tgtPtr).normalize().multiplyScalar(1.25);
      u.uRipA.value = 0.045;
      ripT = 0;
    }
    tgtHover = nextHover;
  }
  function onLeave() { tgtHover = 0; }
  function toggle() {
    if (revealMode) {
      u.uRipW.value.copy(ptr).normalize().multiplyScalar(1.25);
      u.uRipA.value = 0.34;
      ripT = 0;
      startReveal();
      return;
    }
    if (!settled) return;
    settled = false;
    stage.dataset.transitioning = 'true';
    if (!T) {
      // Trigger click press -> staggered tip ripples + fluid pulse, then unfold into 3 pillars
      userClickPending = true;
      userClickClock = 0;
      userClickPressFired = false;
    } else {
      T = 0; ripT = 0;
      u.uRipW.value.copy(ptr).normalize().multiplyScalar(1.25); u.uRipA.value = 0.06;
      stage.dataset.split = 'false';
      stage.setAttribute('aria-pressed', String(initialSplit ? true : false));
    }
  }
  function onStageClick(event) { if (!event.target.closest('.lo-label')) toggle(); }
  function onKey(e) {
    if (e.target.closest('.lo-label')) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
  }
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerdown', onMove);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('click', onStageClick);
  stage.addEventListener('keydown', onKey);

  /* ---------------- loop (paused when off-screen / tab hidden) ---------------- */
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let lastTime = performance.now();
  const getDelta = () => {
    const now = performance.now();
    const dt = (now - lastTime) / 1000;
    lastTime = now;
    return dt;
  };
  const tmp = new Vector3(), sp = reduce ? 0.25 : 2.5;
  let t = 0, floatClock = 0, cycleClock = 0, lastCycleNum = -1, pulseAge = 9;
  let springScale = 1.0, springVel = 0;
  let ringAges = [9, 9];
  let userClickPending = false, userClickClock = 0, userClickPressFired = false;
  let raf = 0, onScreen = !('IntersectionObserver' in window), firstFrame = true;

  function triggerPressBeat() {
    pulseAge = 0;
    ringAges[0] = 0;
    ringAges[1] = -0.15; // 150ms stagger
    springScale = 0.88;
    springVel = 0;
    ripT = 0;
    u.uRipW.value.set(-0.18, 0.26, 1.22).normalize().multiplyScalar(1.25);
    u.uRipA.value = 0.052;
  }

  function frame() {
    raf = 0;
    const dt = Math.min(getDelta(), 0.05); t += dt * sp; ripT += dt;
    floatClock += dt;
    pulseAge += dt;
    ringAges[0] += dt;
    ringAges[1] += dt;

    if (userClickPending) {
      userClickClock += dt;
      if (!userClickPressFired && userClickClock >= (reduce ? 0 : 0.12)) {
        userClickPressFired = true;
        if (!reduce) triggerPressBeat();
      }
      if (userClickClock >= (reduce ? 0.01 : 0.28)) {
        userClickPending = false;
        T = 1; ripT = 0;
        u.uRipW.value.copy(ptr).normalize().multiplyScalar(1.25);
        u.uRipA.value = 0.10;
        stage.dataset.split = 'true';
        stage.setAttribute('aria-pressed', String(initialSplit ? false : true));
      }
    }

    const dur = reduce ? 0.01 : 2, dq = dt / dur;
    if (q < T) q = Math.min(T, q + dq); else if (q > T) q = Math.max(T, q - dq);
    if (q === T && !settled && !userClickPending) {
      settled = true;
      delete stage.dataset.transitioning;
      if (!T) { ripT = 0; u.uRipW.value.set(0, 0, 1.25); u.uRipA.value = 0.07; }
    }
    const p = ease(q), k = 1 - Math.pow(0.001, dt), s = sm(0.05, 0.9, p);
    const pulseU = !reduce && pulseAge < 0.4 ? pulseAge / 0.4 : 1;
    u.uClickPulse.value = pulseU < 1 ? Math.sin(Math.PI * pulseU) : 0;
    u.uTime.value = t; u.uP.value = p; u.uRipT.value = ripT;
    u.uR.value = 1.25 - 0.55 * sm(0.25, 0.9, p);                      // mass splits: each droplet smaller than the whole
    u.uK.value = 0.03 + 0.6 * Math.sin(Math.PI * s) * (1 - s * 0.3);  // blend widens (necks) then tightens (pinch-off)
    u.uGlass.value = sm(0.62, 1.0, p);                                // droplets turn glassy so the symbols show
    u.uHover.value += ((p < 0.05 || p > 0.95 ? tgtHover : 0) - u.uHover.value) * k * 0.6;
    ptr.lerp(tgtPtr, k * 0.8); u.uPtrW.value.copy(ptr).normalize().multiplyScalar(1.25);
    allMats.forEach((m) => { m.uniforms.uTime.value = t; });
    shapes.forEach((sh, i) => sh.rotation.set(Math.sin(t * 0.37 + i) * 0.18, Math.sin(t * 0.5 + i * 2.0) * 0.55, 0));
    if (!revealMode) {
      const tapVis = sm(0.35, 0.0, p);
      tapGroup.visible = tapVis > 0.01;
      if (tapGroup.visible) {
        let curScale = 1.0;
        let pressOffX = 0, pressOffY = 0;

        if (reduce) {
          // Static cursor + single static ripple ring, no bob and no pulse
          curScale = 1.0;
          tipRings.forEach((rm, idx) => {
            if (idx === 0) {
              rm.visible = true;
              rm.scale.setScalar(0.9);
              ringMats[idx].opacity = 0.42;
            } else {
              rm.visible = false;
            }
          });
        } else {
          // Idle ~2.4s loop pauses when hovered or during user click
          const idleLoopActive = settled && !T && !tgtHover && !userClickPending;
          if (idleLoopActive) {
            cycleClock += dt;
            const loopT = cycleClock % 2.4;
            const cycleNum = Math.floor(cycleClock / 2.4);
            if (loopT < 1.2) {
              curScale = 1.0;
            } else if (loopT < 1.32) {
              // 120ms ease-in press: scale -> 0.88, move ~4px down-left
              const uIn = (loopT - 1.2) / 0.12;
              const eIn = uIn * uIn;
              curScale = 1.0 - 0.12 * eIn;
              pressOffX = -0.032 * eIn;
              pressOffY = -0.032 * eIn;
            } else {
              if (lastCycleNum !== cycleNum) {
                lastCycleNum = cycleNum;
                triggerPressBeat();
              }
              const force = 180 * (1.0 - springScale) - 14 * springVel;
              springVel += force * dt;
              springScale += springVel * dt;
              curScale = springScale;
              const pressFrac = Math.max(0, (1.0 - curScale) / 0.12);
              pressOffX = -0.032 * pressFrac;
              pressOffY = -0.032 * pressFrac;
            }
          } else if (userClickPending) {
            if (userClickClock < 0.12) {
              const uIn = userClickClock / 0.12;
              const eIn = uIn * uIn;
              curScale = 1.0 - 0.12 * eIn;
              pressOffX = -0.032 * eIn;
              pressOffY = -0.032 * eIn;
            } else {
              const force = 180 * (1.0 - springScale) - 14 * springVel;
              springVel += force * dt;
              springScale += springVel * dt;
              curScale = springScale;
              const pressFrac = Math.max(0, (1.0 - curScale) / 0.12);
              pressOffX = -0.032 * pressFrac;
              pressOffY = -0.032 * pressFrac;
            }
          } else {
            cycleClock = 0;
            lastCycleNum = -1;
            springScale += (1.0 - springScale) * k * 0.7;
            springVel *= 0.8;
            curScale = springScale;
          }

          // Animate the two staggered 700ms ease-out tip ripple rings
          tipRings.forEach((rm, idx) => {
            const age = ringAges[idx];
            if (age >= 0 && age < 0.7) {
              const ru = age / 0.7;
              const re = 1 - Math.pow(1 - ru, 3);
              rm.visible = true;
              rm.scale.setScalar(0.2 + 1.4 * re);
              ringMats[idx].opacity = 0.7 * (1 - ru);
            } else {
              rm.visible = false;
              ringMats[idx].opacity = 0;
            }
          });
        }

        // Trapped in bubble: slightly off-center + 3s bob (±4px) + slow wobble (±6°) + liquid parallax (~2-3px)
        const baseX = 0.085;
        const baseY = -0.075;
        const bobY = reduce ? 0 : Math.sin((floatClock / 3.0) * Math.PI * 2) * 0.034;
        const wobbleZ = reduce ? 0 : Math.sin((floatClock / 3.0) * Math.PI * 2 * 0.72) * 0.1047;
        const ripImpulse = !reduce && ripT < 1.2 ? Math.sin(ripT * 8.0) * Math.exp(-ripT * 2.4) * 0.018 : 0;
        const parallaxX = reduce ? 0 : Math.sin(t * 0.85) * 0.016 + u.uHover.value * ptr.x * 0.022 + ripImpulse;
        const parallaxY = reduce ? 0 : Math.cos(t * 0.72) * 0.016 + u.uHover.value * ptr.y * 0.022 + ripImpulse * 0.8;

        const tiltX = tgtHover && !T ? 0.16 - ptr.y * 0.26 : 0.16;
        const tiltY = tgtHover && !T ? -0.14 + ptr.x * 0.28 : -0.14;

        tapGroup.scale.setScalar(Math.max(tapVis, 0.001));
        tapGroup.position.set(baseX + parallaxX, baseY + bobY + parallaxY, 0);
        cursorPivot.position.set(pressOffX, pressOffY, 0);
        cursorPivot.rotation.set(tiltX, tiltY, 0.04 + wobbleZ);
        cursorPivot.scale.setScalar(0.84 * curScale);
      }
    }
    for (let i = 0; i < 3; i++) {
      const e = sm(0.10 + i * 0.05, 0.82, p), eo = e + 0.07 * Math.sin(Math.PI * e);
      cs[i].set(P[i][0] * eo, P[i][1] * eo + Math.sin(t * 0.6 + i * 2.1) * 0.04 * e, 0);
      const g = groups[i], sc = sm(0.74, 1.0, p);
      g.visible = sc > 0.01; g.position.copy(cs[i]); g.scale.setScalar(Math.max(sc, 0.001));
      if (labs[i]) {
        tmp.set(P[i][0], P[i][1] - 0.95, 0).project(camera);
        labs[i].style.left = (tmp.x * 0.5 + 0.5) * 100 + '%';
        labs[i].style.top = (-tmp.y * 0.5 + 0.5) * 100 + '%';
        labs[i].style.opacity = sm(0.72, 0.98, p);
      }
    }
    renderer.render(scene, camera);
    if (firstFrame) {
      firstFrame = false;
      const gl = renderer.getContext();
      if (gl.getError() === gl.NO_ERROR) {
        stage.classList.remove('lo-loading', 'lo-fallback');
        stage.classList.add('lo-webgl-ready');
      }
      else {
        stage.classList.remove('lo-loading');
        stage.classList.add('lo-fallback');
      }
    }
    schedule();
  }
  function schedule() { if (!destroyed && !raf && onScreen && !document.hidden) { getDelta(); raf = requestAnimationFrame(frame); } }
  const io = window.IntersectionObserver
    ? new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; if (onScreen) schedule(); else if (raf) { cancelAnimationFrame(raf); raf = 0; } })
    : null;
  if (io) io.observe(stage);
  const onVis = () => { if (!document.hidden) schedule(); };
  document.addEventListener('visibilitychange', onVis);
  schedule();

  /* ---------------- teardown (route changes / view transitions) ---------------- */
  teardown = function destroy() {
    if (destroyed) return;
    destroyed = true;
    window.clearTimeout(revealTimeout);
    if (raf) cancelAnimationFrame(raf);
    if (io) io.disconnect(); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerdown', onMove);
    stage.removeEventListener('pointerleave', onLeave); stage.removeEventListener('click', onStageClick); stage.removeEventListener('keydown', onKey);
    themeObserver?.disconnect();
    darkQuery?.removeEventListener?.('change', onThemeSync);
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    lm.dispose(); allMats.forEach((m) => m.dispose());
    cursorMat?.dispose(); causticMat?.dispose();
    ringMats.forEach((m) => m.dispose());
    envTex?.dispose(); causticTex?.dispose();
    renderer.dispose(); renderer.domElement.remove();
    delete root.dataset.loReady;
  };
  return teardown;
}
