// @ts-nocheck
import Globe from 'globe.gl';

const INFO = {
  'India': ['India', 'Strong foundation in STEM, premier public institutes (IITs, IISc, NITs), competitive tuition and growing research ecosystems.', ['IITs (Bombay, Delhi, Madras)', 'IISc Bengaluru', 'NITs & IIITs', 'AIIMS & Delhi University'], 'Computer Science, Engineering, Medicine, Data Science, Pure Sciences'],
  'United States of America': ['USA', 'Largest choice of programs, strong research funding, OPT work options after graduation.', ['MIT', 'Stanford', 'Harvard', 'Caltech', 'UC Berkeley'], 'Computer Science, Engineering, Business, Data Science'],
  'United Kingdom': ['UK', "Shorter degrees (1-year Master's), globally ranked universities, Graduate Route post-study visa.", ['Oxford', 'Cambridge', 'Imperial College', 'UCL', 'Edinburgh'], 'Law, Finance, Engineering, Medicine'],
  'Germany': ['Germany', 'Little or no tuition at public universities, strong engineering and industry links.', ['TU Munich', 'LMU Munich', 'Heidelberg', 'RWTH Aachen', 'TU Berlin'], 'Mechanical & Automotive Engineering, Physics, Computer Science'],
  'France': ['France', 'Affordable public tuition, top business schools, rich culture and research.', ['PSL Paris', 'Sorbonne', 'École Polytechnique', 'INSEAD', 'Sciences Po'], 'Business, Fashion & Design, Mathematics, Culinary Arts'],
  'Netherlands': ['Netherlands', 'Hundreds of English-taught programs and a practical, international learning style.', ['Delft (TU Delft)', 'Wageningen', 'Amsterdam', 'Leiden', 'Utrecht'], 'Engineering, Agriculture, Water Management, Business'],
  'Ireland': ['Ireland', "English-speaking, home to EU tech hubs, 2-year stay-back for Master's graduates.", ['Trinity College Dublin', 'UCD', 'University of Galway', 'UCC'], 'Data Analytics, Pharma, Software, Finance'],
  'Italy': ['Italy', 'Low tuition, scholarships by region, world-leading design and architecture.', ['Politecnico di Milano', 'Bologna', 'Sapienza Rome', 'Politecnico di Torino'], 'Architecture, Design, Engineering, Arts'],
  'Spain': ['Spain', "Affordable living, top business schools, many English-taught Master's.", ['Barcelona', 'Autonomous Madrid', 'IE University', 'IESE'], 'Business, Tourism, Architecture, Languages'],
  'Sweden': ['Sweden', 'Innovation-driven, strong research culture and sustainability focus.', ['KTH', 'Lund', 'Uppsala', 'Chalmers', 'Stockholm'], 'Engineering, Sustainability, IT, Design'],
  'Switzerland': ['Switzerland', 'Elite research institutions and a high-paying job market.', ['ETH Zurich', 'EPFL', 'Zurich', 'Geneva', 'Basel'], 'Engineering, Hospitality, Finance, Life Sciences'],
  'Denmark': ['Denmark', 'Collaborative teaching, strong in green energy and design.', ['Copenhagen', 'DTU', 'Aarhus', 'Aalborg'], 'Renewable Energy, Design, Biotech'],
  'Finland': ['Finland', 'Free-thinking education system and a strong startup scene.', ['Helsinki', 'Aalto', 'Tampere', 'Turku'], 'Technology, Education, Gaming, Design'],
  'Norway': ['Norway', 'Public universities with no tuition fees, high quality of life.', ['Oslo', 'NTNU', 'Bergen', 'Tromsø'], 'Marine Science, Energy, Engineering'],
  'Austria': ['Austria', 'Low tuition, central European location, strong music and science tradition.', ['Vienna', 'TU Wien', 'Graz', 'Innsbruck'], 'Music, Engineering, Natural Sciences'],
  'Belgium': ['Belgium', 'Highly ranked, multilingual, and close to EU institutions.', ['KU Leuven', 'Ghent', 'ULB', 'UCLouvain'], 'Biomedical Sciences, Engineering, International Relations'],
  'Poland': ['Poland', 'Low cost of study and living, growing English-taught offering.', ['Warsaw', 'Jagiellonian', 'AGH Kraków', 'Warsaw Univ. of Tech.'], 'Medicine, IT, Engineering'],
  'Czechia': ['Czechia', 'Affordable, historic universities in a central location.', ['Charles University', 'CTU Prague', 'Masaryk', 'Brno Tech'], 'Medicine, Engineering, IT'],
  'Portugal': ['Portugal', 'Low living costs, friendly to international students.', ['Lisbon', 'Porto', 'Coimbra', 'Nova Lisbon'], 'Tourism, Engineering, Business'],
  'Hungary': ['Hungary', 'Well-known for medical and dental programs in English.', ['Semmelweis', 'Budapest Univ. of Tech.', 'Eötvös Loránd', 'Szeged'], 'Medicine, Dentistry, Engineering'],
};

const EU_ONLY = new Set([
  'Albania', 'Austria', 'Belarus', 'Belgium', 'Bosnia and Herz.', 'Bulgaria', 'Croatia', 'Cyprus',
  'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Iceland',
  'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Lithuania', 'Luxembourg', 'Macedonia', 'Moldova',
  'Montenegro', 'Netherlands', 'Norway', 'Poland', 'Portugal', 'Romania', 'Serbia', 'Slovakia',
  'Slovenia', 'Spain', 'Sweden', 'Switzerland', 'Ukraine', 'United Kingdom',
]);
const USA = 'United States of America';
const INDIA = 'India';
const ACTIVE_REGIONS = new Set([...EU_ONLY, USA, INDIA]);

const EUROPE_OVERVIEW = {
  tag: 'Europe',
  name: 'Europe (39 Countries)',
  why: 'Affordable or tuition-free public universities, strong research, and thousands of English-taught degrees. Tap any green country on Earth to inspect it.',
  uni: ['ETH Zurich & EPFL', 'Oxford & Cambridge', 'TU Munich & LMU', 'Sorbonne & TU Delft'],
  fields: 'Engineering, Computer Science, Business, Design & Pure Sciences',
};

const TOUR = [
  { id: 'overview', label: 'Globe',  target: null },
  { id: 'india',    label: 'India',  target: INDIA },
  { id: 'usa',      label: 'USA',    target: USA },
  { id: 'europe',   label: 'Europe', target: '__EU__' },
];

const C = {
  land: 'rgba(255,255,255,0.01)',
  on: 'rgba(88, 204, 2, 0.80)',
  hov: 'rgba(106, 221, 18, 0.94)',
  sel: 'rgba(187, 247, 208, 0.96)',
  side: 'rgba(34, 139, 34, 0.88)',
  off: 'rgba(0,0,0,0)',
};

const isEligible = (d) => ACTIVE_REGIONS.has(d?.properties?.name);
const displayName = (d) => (d?.properties?.name === USA ? 'United States' : d?.properties?.name || '');

function isDark() {
  const d = document.documentElement;
  if (d.classList.contains('dark') || d.dataset.theme === 'dark') return true;
  if (d.classList.contains('light') || d.dataset.theme === 'light') return false;
  return matchMedia('(prefers-color-scheme: dark)').matches;
}

export function mountStudyGlobe(root) {
  const host = root.querySelector('[data-canvas]');
  const hintEl = root.querySelector('[data-hint]');
  const panelEl = root.querySelector('[data-panel]');
  const tagEl = root.querySelector('[data-tag]');
  const nameEl = root.querySelector('[data-name]');
  const whyEl = root.querySelector('[data-why]');
  const uniEl = root.querySelector('[data-uni]');
  const fieldsEl = root.querySelector('[data-fields]');
  const closeBtn = root.querySelector('[data-close]');
  const zoomInBtn = root.querySelector('[data-zoom-in]');
  const zoomOutBtn = root.querySelector('[data-zoom-out]');
  const backBtn = root.querySelector('[data-back]');
  const nextBtn = root.querySelector('[data-next]');
  const chipBtns = [...root.querySelectorAll('[data-go-step]')];
  const progressEl = root.querySelector('[data-sg-progress]');
  const base = root.dataset.base || '';

  if (!host || !backBtn || !nextBtn) return () => {};

  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = mqReduce.matches;

  let sel = null;
  let europeMode = false;
  let hov = null;
  let stepIdx = 0;
  let countries = [];
  let featureByName = new Map();
  let ready = false;
  let disposed = false;

  const isSelectedPolygon = (d) => {
    if (!d) return false;
    if (europeMode) return EU_ONLY.has(d.properties.name);
    return d === sel;
  };

  const g = Globe()(host)
    .backgroundColor('rgba(0,0,0,0)')
    .globeImageUrl(`${base}/globe/earth-blue-marble.webp`)
    .bumpImageUrl(`${base}/globe/earth-topology.webp`)
    .showAtmosphere(true)
    .atmosphereColor('#74b9ff')
    .atmosphereAltitude(0.18)
    .polygonsTransitionDuration(reduced ? 0 : 750)
    .polygonCapColor((d) => (!isEligible(d) ? C.land : isSelectedPolygon(d) ? C.sel : d === hov ? C.hov : C.on))
    .polygonSideColor((d) => (isEligible(d) ? C.side : C.off))
    .polygonStrokeColor((d) => (isEligible(d) ? '#14532d' : 'rgba(255,255,255,0.12)'))
    .polygonAltitude((d) => (!isEligible(d) ? 0.005 : isSelectedPolygon(d) ? 0.11 : d === hov ? 0.085 : 0.06))
    .polygonLabel((d) =>
      isEligible(d)
        ? `<div style="padding:4px 9px;background:#0f2942;color:#fff;border-radius:8px;font:600 12px/1.2 var(--font-sans,system-ui);box-shadow:0 4px 12px rgba(0,0,0,.25)">${displayName(d)}</div>`
        : ''
    );

  // Enable smooth zoom (wheel, pinch, and +/- controls) with safe min/max bounds
  const controls = g.controls();
  controls.enableZoom = true;
  controls.zoomSpeed = 0.75;
  controls.minDistance = 155;
  controls.maxDistance = 420;
  controls.enablePan = false;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.45;

  const glCanvas = host.querySelector('canvas');
  if (glCanvas) {
    glCanvas.classList.add('sg__gl');
  }

  const mat = g.globeMaterial();
  if (mat) {
    mat.bumpScale = 5;
    mat.shininess = 14;
  }

  const glRenderer = g.renderer?.();
  glRenderer?.setPixelRatio?.(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2));

  // Start facing Europe, India & North America edge cleanly at zoomed larger globe scale
  g.pointOfView({ lat: 30, lng: 35, altitude: 1.78 });

  function applyTheme() {
    const dark = isDark();
    g.atmosphereColor(dark ? '#38bdf8' : '#74b9ff');
  }

  function applyCameraOffset() {
    const cam = g.camera?.();
    if (!cam) return;
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    if (sel || europeMode) {
      cam.setViewOffset(w, h, w * 0.19, 0, w, h);
    } else {
      cam.clearViewOffset();
    }
  }

  function refreshPolygons() {
    g.polygonCapColor(g.polygonCapColor())
      .polygonSideColor(g.polygonSideColor())
      .polygonStrokeColor(g.polygonStrokeColor())
      .polygonAltitude(g.polygonAltitude());
  }

  function renderPanel(d) {
    if (!panelEl) return;
    applyCameraOffset();

    if (europeMode && !d) {
      if (tagEl) tagEl.textContent = EUROPE_OVERVIEW.tag;
      if (nameEl) nameEl.textContent = EUROPE_OVERVIEW.name;
      if (whyEl) whyEl.textContent = EUROPE_OVERVIEW.why;
      if (uniEl) uniEl.innerHTML = EUROPE_OVERVIEW.uni.map((u) => `<li>${u}</li>`).join('');
      if (fieldsEl) fieldsEl.textContent = EUROPE_OVERVIEW.fields;
      panelEl.hidden = false;
      return;
    }

    if (!d) {
      panelEl.hidden = true;
      return;
    }

    const rawName = d.properties.name;
    const info = INFO[rawName];
    if (tagEl) {
      tagEl.textContent = rawName === USA ? 'North America' : rawName === INDIA ? 'India' : 'Europe';
    }
    if (nameEl) nameEl.textContent = displayName(d);
    if (whyEl) {
      whyEl.textContent = info
        ? info[1]
        : 'Study destination with English-taught programs and internationally recognised degrees.';
    }
    if (uniEl) {
      uniEl.innerHTML = info
        ? info[2].map((u) => `<li>${u}</li>`).join('')
        : '<li>Check national university rankings</li>';
    }
    if (fieldsEl) fieldsEl.textContent = info ? info[3] : 'Varies by university';
    panelEl.hidden = false;
  }

  function syncUI() {
    const hasCard = !!(sel || europeMode);

    if (hintEl) {
      if (!hasCard) {
        hintEl.innerHTML = 'Tap any <b>green country</b> or pick a region';
        hintEl.classList.remove('is-gone');
      } else {
        hintEl.classList.add('is-gone');
      }
    }

    let activeStep = 0;
    if (europeMode || (sel && EU_ONLY.has(sel.properties.name))) activeStep = 3;
    else if (sel?.properties?.name === INDIA) activeStep = 1;
    else if (sel?.properties?.name === USA) activeStep = 2;

    chipBtns.forEach((btn) => {
      const idx = Number(btn.dataset.goStep);
      const isActive = idx === activeStep;
      if (activeStep === 0) {
        btn.dataset.state = isActive ? 'active' : 'on';
      } else {
        btn.dataset.state = isActive ? 'active' : 'dim';
      }
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    backBtn.disabled = stepIdx === 0 && !hasCard;
    nextBtn.textContent = stepIdx >= TOUR.length - 1 ? 'Start over' : 'Next';
  }

  function goToStep(idx) {
    stepIdx = ((idx % TOUR.length) + TOUR.length) % TOUR.length;
    const spec = TOUR[stepIdx];

    if (spec.target === null) {
      sel = null;
      europeMode = false;
      controls.autoRotate = !reduced;
      refreshPolygons();
      renderPanel(null);
      g.pointOfView({ lat: 30, lng: 35, altitude: 1.78 }, reduced ? 0 : 900);
      syncUI();
      return;
    }

    if (spec.target === '__EU__') {
      sel = null;
      europeMode = true;
      controls.autoRotate = false;
      refreshPolygons();
      renderPanel(null);
      g.pointOfView({ lat: 49.5, lng: 12.0, altitude: 1.86 }, reduced ? 0 : 950);
      syncUI();
      return;
    }

    const feat = featureByName.get(spec.target);
    if (!feat) return;
    europeMode = false;
    sel = feat;
    controls.autoRotate = false;
    refreshPolygons();
    renderPanel(feat);
    g.pointOfView(
      {
        lat: feat.properties.lat,
        lng: feat.properties.lng,
        altitude: spec.target === USA ? 2.05 : 1.85,
      },
      reduced ? 0 : 950
    );
    syncUI();
  }

  g.onPolygonHover((d) => {
    hov = d;
    host.style.cursor = isEligible(d) ? 'pointer' : 'grab';
    refreshPolygons();
  });

  g.onPolygonClick((d) => {
    controls.autoRotate = false;
    if (isEligible(d)) {
      europeMode = false;
      sel = d;
      const nm = d.properties.name;
      if (nm === INDIA) stepIdx = 1;
      else if (nm === USA) stepIdx = 2;
      else if (EU_ONLY.has(nm)) stepIdx = 3;

      refreshPolygons();
      renderPanel(d);
      g.pointOfView(
        {
          lat: d.properties.lat,
          lng: d.properties.lng,
          altitude: nm === USA ? 2.05 : 1.85,
        },
        reduced ? 0 : 950
      );
      syncUI();
    }
  });

  g.onGlobeClick(() => {
    controls.autoRotate = false;
  });

  const onBack = () => {
    if (stepIdx > 0) goToStep(stepIdx - 1);
    else if (sel || europeMode) goToStep(0);
  };
  const onNext = () => {
    goToStep(stepIdx >= TOUR.length - 1 ? 0 : stepIdx + 1);
  };
  const onClose = () => {
    goToStep(0);
  };

  const zoomBy = (delta) => {
    controls.autoRotate = false;
    const pov = g.pointOfView();
    const nextAlt = Math.max(0.55, Math.min(3.2, (pov.altitude ?? 1.78) + delta));
    g.pointOfView({ altitude: nextAlt }, reduced ? 0 : 280);
  };
  const onZoomIn = () => zoomBy(-0.42);
  const onZoomOut = () => zoomBy(0.42);

  backBtn.addEventListener('click', onBack);
  nextBtn.addEventListener('click', onNext);
  closeBtn?.addEventListener('click', onClose);
  zoomInBtn?.addEventListener('click', onZoomIn);
  zoomOutBtn?.addEventListener('click', onZoomOut);

  const chipHandlers = chipBtns.map((btn) => {
    const fn = () => goToStep(Number(btn.dataset.goStep));
    btn.addEventListener('click', fn);
    return fn;
  });

  function fit() {
    if (disposed) return;
    g.width(host.clientWidth || 1).height(host.clientHeight || 1);
    applyCameraOffset();
  }
  const ro = new ResizeObserver(fit);
  ro.observe(host);

  let inView = true;
  function syncVisibility() {
    const active = inView && !document.hidden;
    if (!active) {
      controls.autoRotate = false;
      g.pauseAnimation?.();
    } else {
      g.resumeAnimation?.();
      if (!sel && !europeMode && !reduced) controls.autoRotate = true;
    }
  }
  const io = new IntersectionObserver(([en]) => { inView = en.isIntersecting; syncVisibility(); }, { threshold: 0 });
  io.observe(host);
  document.addEventListener('visibilitychange', syncVisibility);

  const mo = new MutationObserver(applyTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
  mqDark.addEventListener('change', applyTheme);
  const onReduce = (e) => {
    reduced = e.matches;
    if (reduced) controls.autoRotate = false;
  };
  mqReduce.addEventListener('change', onReduce);

  applyTheme();
  fit();
  syncUI();

  // Load country polygons cleanly and mark ready once globe textures + polygons settle
  (async () => {
    try {
      if (progressEl) progressEl.textContent = 'Loading globe data…';
      const resp = await fetch(`${base}/globe/countries.json`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      countries = await resp.json();
      if (disposed) return;

      countries.forEach((f) => {
        if (f?.properties?.name) featureByName.set(f.properties.name, f);
      });
      g.polygonsData(countries);

      const markReady = () => {
        if (disposed || ready) return;
        ready = true;
        root.dataset.sgState = 'ready';
      };
      g.onGlobeReady(markReady);
      setTimeout(markReady, 450);
    } catch (err) {
      if (!disposed) {
        root.dataset.sgState = 'fallback';
        if (progressEl) progressEl.textContent = '3D globe preview unavailable.';
        console.warn('[StudyGlobe] Failed to initialize 3D globe:', err);
      }
    }
  })();

  function dispose() {
    disposed = true;
    ro.disconnect();
    io.disconnect();
    mo.disconnect();
    document.removeEventListener('visibilitychange', syncVisibility);
    mqDark.removeEventListener('change', applyTheme);
    mqReduce.removeEventListener('change', onReduce);
    backBtn.removeEventListener('click', onBack);
    nextBtn.removeEventListener('click', onNext);
    closeBtn?.removeEventListener('click', onClose);
    zoomInBtn?.removeEventListener('click', onZoomIn);
    zoomOutBtn?.removeEventListener('click', onZoomOut);
    chipBtns.forEach((btn, i) => btn.removeEventListener('click', chipHandlers[i]));

    controls.autoRotate = false;
    g.pauseAnimation?.();
    g._destructor?.();
    const renderer = g.renderer?.();
    if (renderer) {
      renderer.dispose?.();
      renderer.forceContextLoss?.();
    }
    host.querySelectorAll('canvas').forEach((c) => c.remove());
    root.__sg = null;
  }

  root.__sg = { goToStep, dispose };
  return dispose;
}
