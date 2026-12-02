// @ts-nocheck
import {
  CatmullRomCurve3,
  Color,
  ColorManagement,
  Group,
  LineCurve3,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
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
  const hint = root.querySelector('.lo-hint');
  const labs = Array.from(root.querySelectorAll('.lo-label'));
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealMode = root.dataset.orbBehavior === 'reveal';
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
    if (hint) hint.textContent = hint.dataset.open;
    revealTimeout = window.setTimeout(revealBehindOrb, reduce ? 0 : 680);
  }

  let renderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true });
  } catch (e) {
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
    'uniform float uTime;uniform float uP;uniform float uGlass;uniform float uHover;uniform float uRipT;uniform float uRipA;uniform float uOrange;uniform float uBlue;uniform float uCareerGreen;uniform float uHeroOriginal;' +
    'uniform float uK;uniform float uR;uniform float uAsp;uniform float uTan;' +
    'uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uPtrW;uniform vec3 uRipW;varying vec2 vUv;' +
    'float smin(float a,float b,float k){float h=clamp(0.5+0.5*(b-a)/k,0.0,1.0);return mix(b,a,h)-k*h*(1.0-h);}' +
    'float map(vec3 p){' +
    ' float d=smin(smin(length(p-uC0)-uR,length(p-uC1)-uR,uK),length(p-uC2)-uR,uK);' +
    ' float n=(vn(p*1.1+vec3(0.0,uTime*0.10,uTime*0.06))-0.5)*0.35+(vn(p*2.0-vec3(uTime*0.08,0.0,uTime*0.05))-0.5)*0.12;' +
    ' float dd=length(p-uPtrW);n+=exp(-dd*dd*1.6)*uHover*0.16;' +
    ' float w=length(p-uRipW)-uRipT*2.4;n+=sin(w*7.0)*exp(-w*w*2.0)*uRipA*exp(-uRipT*0.7);' +
    ' n+=(vn(p*2.2+uTime*0.9)-0.5)*0.12*sin(3.14159*clamp(uP,0.0,1.0));' +
    ' return d-n*(0.4+0.6*uR/1.25);}' +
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
    ' float a=mix(0.90,0.97,fr);a=mix(a,clamp(0.14+0.62*fr+spec*0.8,0.0,0.95),uGlass);' +
    ' gl_FragColor=vec4(col,a*edge);}';

  const lm = new ShaderMaterial({
    vertexShader: lV, fragmentShader: lF, transparent: true, depthTest: false, depthWrite: false,
    uniforms: {
      uTime: { value: 0 }, uP: { value: 0 }, uGlass: { value: 0 }, uHover: { value: 0 }, uRipT: { value: 9 }, uRipA: { value: 0.09 },
      uOrange: { value: root.classList.contains('lo-root--maths') ? 0.9 : 0 },
      uBlue: { value: root.classList.contains('lo-root--computer-science') ? 0.9 : 0 },
      uCareerGreen: { value: root.classList.contains('lo-root--career') ? 0.9 : 0 },
      uHeroOriginal: { value: root.classList.contains('lo-root--hero') ? 1 : 0 },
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
  const sF = 'uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform float uK;uniform float uTime;varying vec3 vN;varying vec3 vP;varying vec3 vView;' +
    'void main(){vec3 n=normalize(vN);vec3 v=normalize(vView);float ndv=clamp(abs(dot(n,v)),0.0,1.0);float fr=pow(1.0-ndv,2.4);' +
    ' float h=clamp(vP.y*uK+0.5+0.08*sin(vP.x*5.0+vP.z*4.0+uTime*0.6),0.0,1.0);' +
    ' vec3 col=mix(uC1,uC2,smoothstep(0.0,1.0,h));col=mix(col,uC3,smoothstep(0.55,1.0,h)*0.5);' +
    ' vec3 L=normalize(vec3(-0.4,0.7,0.6));vec3 hv=normalize(L+v);float spec=pow(max(dot(n,hv),0.0),70.0);float soft=pow(max(dot(n,hv),0.0),8.0)*0.18;' +
    ' col+=vec3(0.88,1.0,0.72)*fr*0.5+vec3(1.0)*spec*0.9+vec3(0.88,1.0,0.72)*soft;gl_FragColor=vec4(col,mix(0.92,0.98,fr));}';
  const allMats = [];
  function M(c1, c2, c3, k) {
    const m = new ShaderMaterial({
      vertexShader: sV, fragmentShader: sF, transparent: true,
      uniforms: { uC1: { value: new Color(c1) }, uC2: { value: new Color(c2) }, uC3: { value: new Color(c3) }, uK: { value: k }, uTime: { value: 0 } },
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
  let tgtHover = 0, T = 0, q = 0, ripT = 9, settled = true;
  function onMove(ev) {
    const r = stage.getBoundingClientRect();
    const nx = ((ev.clientX - r.left) / r.width - 0.5) * 2, ny = -((ev.clientY - r.top) / r.height - 0.5) * 2;
    const x = nx / 0.62, y = ny / 0.62, m = Math.hypot(x, y);
    tgtHover = m < 1.35 ? 1 : 0;
    let cx = x, cy = y; if (m > 1) { cx /= m; cy /= m; }
    tgtPtr.set(cx, cy, Math.sqrt(Math.max(0, 1 - cx * cx - cy * cy))).normalize();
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
    T = T ? 0 : 1; ripT = 0;
    u.uRipW.value.copy(ptr).normalize().multiplyScalar(1.25); u.uRipA.value = T ? 0.10 : 0.06; settled = false;
    stage.setAttribute('aria-pressed', String(!!T));
    if (hint) hint.textContent = T ? hint.dataset.open : hint.dataset.closed;
  }
  function onKey(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerdown', onMove);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('click', toggle);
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
  let t = 0, raf = 0, onScreen = !('IntersectionObserver' in window), firstFrame = true;

  function frame() {
    raf = 0;
    const dt = Math.min(getDelta(), 0.05); t += dt * sp; ripT += dt;
    const dur = reduce ? 0.8 : (T ? 3.2 : 2.8), dq = dt / dur;
    if (q < T) q = Math.min(T, q + dq); else if (q > T) q = Math.max(T, q - dq);
    if (q === T && !settled) { settled = true; if (!T) { ripT = 0; u.uRipW.value.set(0, 0, 1.25); u.uRipA.value = 0.07; } } // surface-tension settle on re-form
    const p = ease(q), k = 1 - Math.pow(0.001, dt), s = sm(0.05, 0.9, p);
    u.uTime.value = t; u.uP.value = p; u.uRipT.value = ripT;
    u.uR.value = 1.25 - 0.55 * sm(0.25, 0.9, p);                      // mass splits: each droplet smaller than the whole
    u.uK.value = 0.03 + 0.6 * Math.sin(Math.PI * s) * (1 - s * 0.3);  // blend widens (necks) then tightens (pinch-off)
    u.uGlass.value = sm(0.62, 1.0, p);                                // droplets turn glassy so the symbols show
    u.uHover.value += ((p < 0.05 ? tgtHover : 0) - u.uHover.value) * k * 0.6;
    ptr.lerp(tgtPtr, k * 0.8); u.uPtrW.value.copy(ptr).normalize().multiplyScalar(1.25);
    allMats.forEach((m) => { m.uniforms.uTime.value = t; });
    shapes.forEach((sh, i) => sh.rotation.set(Math.sin(t * 0.37 + i) * 0.18, Math.sin(t * 0.5 + i * 2.0) * 0.55, 0));
    for (let i = 0; i < 3; i++) {
      const e = sm(0.10 + i * 0.05, 0.82, p), eo = e + 0.07 * Math.sin(Math.PI * e);
      cs[i].set(P[i][0] * eo, P[i][1] * eo + Math.sin(t * 0.6 + i * 2.1) * 0.04 * e, 0);
      const g = groups[i], sc = sm(0.74, 1.0, p);
      g.visible = sc > 0.01; g.position.copy(cs[i]); g.scale.setScalar(Math.max(sc, 0.001));
      if (labs[i]) {
        tmp.set(P[i][0], P[i][1] - 0.95, 0).project(camera);
        labs[i].style.left = (tmp.x * 0.5 + 0.5) * 100 + '%';
        labs[i].style.top = (-tmp.y * 0.5 + 0.5) * 100 + '%';
        labs[i].style.opacity = sm(0.9, 1, p);
      }
    }
    renderer.render(scene, camera);
    if (firstFrame) {
      firstFrame = false;
      const gl = renderer.getContext();
      if (gl.getError() === gl.NO_ERROR) {
        stage.classList.remove('lo-fallback');
        stage.classList.add('lo-webgl-ready');
      }
      else stage.classList.add('lo-fallback');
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
    stage.removeEventListener('pointerleave', onLeave); stage.removeEventListener('click', toggle); stage.removeEventListener('keydown', onKey);
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    lm.dispose(); allMats.forEach((m) => m.dispose());
    renderer.dispose(); renderer.domElement.remove();
    delete root.dataset.loReady;
  };
  return teardown;
}
