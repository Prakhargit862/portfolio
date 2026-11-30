// Prakhar Chauhan · portfolio
// A career drawn as a metro map. The black line is the journey; coloured lines
// are skills crossing it. Scrolling drives the train. No dependencies.
(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const d = pts => 'M' + pts.map(p => p.join(',')).join(' L');

  /* =========================================================
     Network data
     ========================================================= */
  const LINES = [
    { id: 'edu', name: 'Education', color: '#2D5BD7', pts: [[140, 190], [140, 450], [140, 700]],
      stops: [{ at: [140, 190], label: 'IIT Madras', sub: 'B.Sc, in progress' }, { at: [140, 700], label: 'AI-900 certified' }],
      guide: 'VIT Vellore, IIT Madras, Microsoft Azure AI Fundamentals' },
    { id: 'ml', name: 'Machine learning', color: '#00A19A', pts: [[380, 230], [380, 450], [380, 690]],
      stops: [{ at: [380, 230], label: 'Scikit-learn' }, { at: [380, 690], label: 'Pandas' }],
      guide: 'Scikit-learn, Pandas, cross-validation, model tuning' },
    { id: 'writing', name: 'Analysis & writing', color: '#D6457E', pts: [[650, 250], [650, 450], [830, 630], [830, 790]],
      stops: [{ at: [650, 250], label: 'KPI reports' }, { at: [830, 790], label: 'Technical docs' }],
      guide: 'Multi-source reports, KPI tracking, technical documentation' },
    { id: 'integrations', name: 'Integrations', color: '#E8A200', pts: [[820, 230], [1040, 450], [1260, 670]],
      stops: [{ at: [820, 230], label: 'Zoho CRM API' }, { at: [930, 340], label: 'Canvas LMS' }, { at: [1150, 560], label: 'Vapi' }, { at: [1260, 670], label: 'n8n' }],
      guide: 'Zoho CRM API, Canvas LMS, Vapi, n8n, webhooks, email and SMS' },
    { id: 'backend', name: 'Backend', color: '#E2412C', pts: [[1040, 170], [1040, 450], [1040, 740]],
      stops: [{ at: [1040, 170], label: 'Python' }, { at: [1040, 300], label: 'FastAPI' }, { at: [1040, 600], label: 'REST · OAuth 2.0' }, { at: [1040, 740], label: 'APScheduler' }],
      guide: 'Python, FastAPI, REST APIs, OAuth 2.0, background jobs, JavaScript, Java, C' },
    { id: 'ai', name: 'AI agents', color: '#7A4FD8', pts: [[1280, 150], [1280, 300], [1280, 620]],
      stops: [{ at: [1280, 150], label: 'LangChain' }, { at: [1280, 470], label: 'LangGraph' }, { at: [1280, 620], label: 'LLM workflows' }],
      guide: 'LangChain, LangGraph, LLM workflows, stateful agents' },
    { id: 'data', name: 'Data & SQL', color: '#3D9A3F', pts: [[1460, 230], [1460, 450], [1460, 680]],
      stops: [{ at: [1460, 230], label: 'SQL · CTEs' }, { at: [1460, 680], label: 'Window functions' }],
      guide: 'SQL, SQLite, CTEs, window functions, schema design' },
    { id: 'tools', name: 'Toolkit', color: '#8A8F96', pts: [[1700, 250], [1700, 450], [1700, 660]],
      stops: [{ at: [1700, 250], label: 'Git' }, { at: [1700, 340], label: 'Postman' }, { at: [1700, 560], label: 'Linux' }, { at: [1700, 660], label: 'Testing' }],
      guide: 'Git, Linux, Postman, testing and debugging, SDLC' },
  ];
  const LID = Object.fromEntries(LINES.map(l => [l.id, l]));

  // The journey (career line), with corner points for 45° routing
  const CPTS = [[50, 450], [140, 450], [380, 450], [620, 450], [800, 630], [860, 630], [1040, 450], [1130, 450], [1280, 300], [1310, 300], [1460, 450], [1700, 450]];
  const STATIONS = [
    { id: 'vit', pi: 1, name: 'VIT Vellore', sub: 'B.Tech CSE', lab: [160, 496, 'start'], panel: 's-vit', ichange: ['edu'] },
    { id: 'krutanic', pi: 2, name: 'Krutanic', sub: '2024', lab: [400, 496, 'start'], panel: 's-krutanic', ichange: ['ml'] },
    { id: 'allrounder', pi: 3, name: 'Allrounder.ai', sub: '2025', lab: [604, 404, 'end'], panel: 's-allrounder', ichange: ['writing'], twin: [650, 450] },
    { id: 'maticlane', pi: 4, name: 'Maticlane', sub: '2026', lab: [782, 676, 'end'], panel: 's-maticlane', ichange: ['writing'], twin: [830, 630] },
    { id: 'edmo', pi: 6, name: 'Edmo', sub: '2026 → now', lab: [1058, 392, 'start'], panel: 's-edmo', ichange: ['backend', 'integrations'], big: true },
    { id: 'agent', pi: 8, name: 'AI PM agent', sub: 'project', lab: [1262, 252, 'end'], panel: 's-agent', ichange: ['ai'] },
    { id: 'etl', pi: 10, name: 'ETL pipeline', sub: 'project', lab: [1480, 496, 'start'], panel: 's-etl', ichange: ['data'] },
    { id: 'term', pi: 11, name: 'Your team', sub: 'next stop', lab: [1722, 440, 'start'], panel: 'contact', ichange: ['tools'], terminus: true },
  ];
  const WORLD = { w: 1880, h: 720, cx: 930, cy: 470 };

  /* =========================================================
     Build the map
     ========================================================= */
  const svg = document.getElementById('map');
  const gLines = svg.querySelector('#lines');
  const gCareer = svg.querySelector('#career');
  const gTrains = svg.querySelector('#trains');
  const gStops = svg.querySelector('#stops');
  const gLabels = svg.querySelector('#labels');
  const train = svg.querySelector('#train');

  function polyLen(pts) {
    const segs = []; let L = 0;
    for (let i = 1; i < pts.length; i++) {
      const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(s); L += s;
    }
    return { segs, L };
  }
  function pointAt(pts, meta, dist) {
    let r = clamp(dist, 0, meta.L);
    for (let i = 0; i < meta.segs.length; i++) {
      if (r <= meta.segs[i] || i === meta.segs.length - 1) {
        const k = meta.segs[i] ? r / meta.segs[i] : 0;
        const a = pts[i], b = pts[i + 1];
        return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
      }
      r -= meta.segs[i];
    }
  }

  // skill lines
  const lineEls = {};
  LINES.forEach((l, i) => {
    l.meta = polyLen(l.pts);
    const g = el('g', { class: 'lgroup', 'data-line': l.id }, gLines);
    const p = el('path', { d: d(l.pts), class: 'sline draw', stroke: l.color, style: `--len:${l.meta.L.toFixed(0)};transition-delay:${(0.5 + i * 0.12).toFixed(2)}s` }, g);
    const hit = el('path', { d: d(l.pts), fill: 'none', stroke: 'transparent', 'stroke-width': 30, style: 'cursor:pointer' }, g);
    hit.addEventListener('mouseenter', () => highlight(l.id));
    hit.addEventListener('mouseleave', () => highlight(null));
    lineEls[l.id] = p;
    // stops: ticks + labels
    const sg = el('g', { class: 'sgroup', 'data-line': l.id }, gLabels);
    l.stops.forEach(s => {
      const isEnd = (s.at[0] === l.pts[0][0] && s.at[1] === l.pts[0][1]) || (s.at[0] === l.pts[l.pts.length - 1][0] && s.at[1] === l.pts[l.pts.length - 1][1]);
      const diag = l.id === 'integrations';
      const [x, y] = s.at;
      if (diag) el('line', { x1: x, y1: y, x2: x + 10, y2: y - 10, class: 'tick', stroke: l.color }, sg);
      else if (isEnd) el('line', { x1: x - 11, y1: y, x2: x + 11, y2: y, class: 'tick', stroke: l.color, 'stroke-width': 6 }, sg);
      else el('line', { x1: x, y1: y, x2: x + 13, y2: y, class: 'tick', stroke: l.color }, sg);
      const t = el('text', { x: x + (diag ? 16 : 20), y: y + (diag ? -6 : 5), class: 'slab' }, sg); t.textContent = s.label;
      if (s.sub) { const st = el('text', { x: x + 20, y: y + 24, class: 'lab-sub' }, sg); st.textContent = s.sub; }
    });
  });

  // career line + travelled trail
  const cMeta = polyLen(CPTS);
  el('path', { d: d(CPTS), class: 'cline draw', style: `--len:${cMeta.L.toFixed(0)}` }, gCareer);
  const trail = el('path', { d: d(CPTS), class: 'ctrail', 'stroke-dasharray': `0 ${cMeta.L + 10}` }, gCareer);

  // distance along the career line to each corner point
  const cum = [0];
  for (let i = 0; i < cMeta.segs.length; i++) cum.push(cum[i] + cMeta.segs[i]);

  // stations
  const stEls = {};
  STATIONS.forEach(s => {
    const [x, y] = CPTS[s.pi];
    const g = el('g', { class: 'st', 'data-id': s.id }, gStops);
    if (s.twin) {
      const [tx, ty] = s.twin;
      el('rect', { class: 'ibar', x: Math.min(x, tx) - 6, y: y - 8, width: Math.abs(tx - x) + 12, height: 16, rx: 8 }, g);
      el('circle', { class: 'ichange', cx: tx, cy: ty, r: 12 }, g);
    }
    if (s.terminus) el('rect', { class: 'terminus', x: x - 5, y: y - 22, width: 10, height: 44, rx: 3 }, g);
    const c = el('circle', { class: 'station', cx: x, cy: y, r: s.big ? 17 : 13 }, g);
    const [lx, ly, anchor] = s.lab;
    const t = el('text', { x: lx, y: ly, class: 'lab' + (s.big ? ' big' : ''), 'text-anchor': anchor }, gLabels); t.textContent = s.name;
    const st = el('text', { x: lx, y: ly + 22, class: 'lab-sub', 'text-anchor': anchor }, gLabels); st.textContent = s.sub;
    const hit = el('circle', { class: 'hit', cx: x, cy: y, r: 30 }, g);
    hit.addEventListener('click', () => { const p = document.getElementById(s.panel); if (p) p.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); });
    hit.addEventListener('mouseenter', () => highlight(s.ichange[0]));
    hit.addEventListener('mouseleave', () => highlight(null));
    stEls[s.id] = c;
  });

  // ambient trains on every skill line
  const ambient = LINES.map((l, i) => {
    const g = el('g', { class: 'atrain' }, gTrains);
    el('rect', { x: -15, y: -7, width: 30, height: 14, rx: 7, fill: l.color }, g);
    el('rect', { class: 'w', x: -8, y: -3, width: 5, height: 6, rx: 1 }, g);
    el('rect', { class: 'w', x: 2, y: -3, width: 5, height: 6, rx: 1 }, g);
    return { l, g, off: i * 0.37, speed: 38 + (i % 3) * 8 };
  });

  // legend + line guide
  const legend = document.getElementById('legend');
  legend.innerHTML = '<span><i style="background:#16181D"></i>Career</span>' + LINES.map(l => `<span><i style="background:${l.color}"></i>${l.name}</span>`).join('');
  const guide = document.getElementById('guide');
  LINES.forEach(l => {
    const li = document.createElement('li');
    li.tabIndex = 0; li.dataset.line = l.id;
    li.innerHTML = `<span class="bar" style="background:${l.color}"></span><div><b>${l.name.replace('&', '&amp;')}</b><span>${l.guide}</span></div>`;
    ['mouseenter', 'focus'].forEach(ev => li.addEventListener(ev, () => highlight(l.id)));
    ['mouseleave', 'blur'].forEach(ev => li.addEventListener(ev, () => highlight(null)));
    guide.appendChild(li);
  });
  // badges on each station panel
  document.querySelectorAll('.badges').forEach(b => {
    const ids = (b.dataset.lines || '').split(' ').filter(Boolean);
    b.innerHTML = '<span class="badge career"><i></i>Career line</span>' + ids.map(id => `<span class="badge"><i style="background:${LID[id].color}"></i>${LID[id].name.replace('&', '&amp;')}</span>`).join('');
  });

  let hl = null;
  function highlight(id) {
    hl = id;
    LINES.forEach(l => {
      lineEls[l.id].classList.toggle('dim', !!id && l.id !== id);
      lineEls[l.id].classList.toggle('hi', l.id === id);
    });
    gLabels.querySelectorAll('.sgroup').forEach(g => g.classList.toggle('dimmed', !!id && g.dataset.line !== id));
    guide.querySelectorAll('li').forEach(li => li.classList.toggle('on', li.dataset.line === id));
  }

  /* =========================================================
     Journey: stages, camera, board
     ========================================================= */
  // stage -> distance along the career line
  const stageStops = [null, null, 'vit', 'krutanic', 'allrounder', 'maticlane', 'edmo', 'agent', 'etl', 'term'];
  const SIDX = Object.fromEntries(STATIONS.map(s => [s.id, s]));
  const stageLen = stageStops.map(id => (id ? cum[SIDX[id].pi] : 0));
  const names = ['Depot', 'Depot', 'VIT Vellore', 'Krutanic', 'Allrounder.ai', 'Maticlane', 'Edmo', 'AI PM agent', 'ETL pipeline', 'Your team'];
  const camAt = (id, ox, oy, z) => { const [x, y] = CPTS[SIDX[id].pi]; return { x: x + ox, y: y + oy, z }; };
  // stage 0 draws the whole network, then the camera dives in and drifts along it;
  // on the line guide it glides to whichever line you point at
  const t0 = performance.now();
  function drift(now) {
    const t = (now - t0) / 1000;
    const k = reduced ? 0 : smooth(clamp((t - 2.2) / 1.8, 0, 1));
    const px = WORLD.cx + 470 * Math.sin(Math.max(0, t - 2.2) * 0.11);
    return { x: lerp(WORLD.cx, px, k), y: WORLD.cy, z: lerp(1, 1.6, k) };
  }
  function lineCam(id) {
    const xs = LID[id].pts.map(p => p[0]), ys = LID[id].pts.map(p => p[1]);
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2 + 60, y: (Math.min(...ys) + Math.max(...ys)) / 2, z: 1.75 };
  }
  const cams = [
    null,
    null,
    camAt('vit', 120, -10, 2.1),
    camAt('krutanic', 60, 0, 2.1),
    camAt('allrounder', 40, 20, 2.1),
    camAt('maticlane', 0, -20, 2.1),
    camAt('edmo', 30, -10, 1.8),
    camAt('agent', -10, 20, 2.0),
    camAt('etl', 60, 0, 2.1),
    { x: WORLD.cx, y: WORLD.cy, z: 1 },
  ];
  const cam = { x: WORLD.cx, y: WORLD.cy, z: 1 };
  const panels = [...document.querySelectorAll('.panel')];
  const viz = document.querySelector('.viz');
  const bNow = document.getElementById('bNow');
  const bNext = document.getElementById('bNext');
  let stackedCache = null;
  const stacked = () => {
    if (stackedCache === null) stackedCache = getComputedStyle(document.querySelector('.stage')).display === 'block';
    return stackedCache;
  };
  window.addEventListener('resize', () => { stackedCache = null; });

  function scrollProgress() {
    const vb = stacked() ? viz.getBoundingClientRect().bottom : 0;
    const mid = vb + (innerHeight - vb) * (stacked() ? 0.35 : 0.5);
    const anchors = panels.map(p => { const r = p.getBoundingClientRect(); return r.top + Math.min(r.height / 2, (innerHeight - vb) * 0.38); });
    if (mid <= anchors[0]) return 0;
    for (let i = 0; i < anchors.length - 1; i++) {
      if (mid < anchors[i + 1]) {
        const f = (mid - anchors[i]) / (anchors[i + 1] - anchors[i]);
        return i + smooth(clamp((f - 0.2) / 0.6, 0, 1));
      }
    }
    return anchors.length - 1;
  }

  let lastNear = -1;
  function render(p, dt) {
    const last = stageStops.length - 1;
    const s = Math.min(last, Math.floor(p)), f = p - s;
    const L = lerp(stageLen[s], stageLen[Math.min(last, s + 1)], f);
    const pt = pointAt(CPTS, cMeta, L);
    let ang = pt.ang * 180 / Math.PI;
    train.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
    trail.setAttribute('stroke-dasharray', `${L.toFixed(1)} ${cMeta.L + 10}`);

    const near = Math.round(p);
    STATIONS.forEach(st => {
      const sl = cum[st.pi];
      stEls[st.id].classList.toggle('visited', sl <= L + 1);
      stEls[st.id].classList.toggle('here', stageStops[near] === st.id && Math.abs(p - near) < 0.3);
    });
    if (near !== lastNear) {
      lastNear = near;
      bNow.textContent = names[near];
      bNext.textContent = near < last ? names[Math.min(last, Math.max(near + 1, 2))] : 'Terminus';
      [bNow, bNext].forEach(b => { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); });
    }

    const camFor = i => (i === 0 ? drift(performance.now()) : i === 1 ? (hl ? lineCam(hl) : drift(performance.now())) : cams[i]);
    const a = camFor(s), b = camFor(Math.min(last, s + 1)), e = smooth(f);
    const zMul = stacked() ? 0.85 : 1;
    const tx = lerp(a.x, b.x, e), ty = lerp(a.y, b.y, e), tz = lerp(a.z, b.z, e) * zMul;
    const k = dt ? 1 - Math.exp(-dt * 4.5) : 1;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    const W = svg.clientWidth || 1, H = svg.clientHeight || 1, aspect = W / H;
    let vw, vh;
    if (aspect > WORLD.w / WORLD.h) { vh = WORLD.h / cam.z; vw = vh * aspect; } else { vw = WORLD.w / cam.z; vh = vw / aspect; }
    svg.setAttribute('viewBox', `${(cam.x - vw / 2).toFixed(1)} ${(cam.y - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  }

  function moveAmbient(now) {
    ambient.forEach(a => {
      const L = a.l.meta.L;
      const u = (now / 1000) * a.speed + a.off * L;
      const m = u % (2 * L);
      const dist = m < L ? m : 2 * L - m;
      const q = pointAt(a.l.pts, a.l.meta, dist);
      a.g.setAttribute('transform', `translate(${q.x.toFixed(1)},${q.y.toFixed(1)}) rotate(${(q.ang * 180 / Math.PI).toFixed(1)})`);
      a.g.style.opacity = hl && hl !== a.l.id ? 0.15 : 1;
    });
  }

  /* ---- the express: one ride end to end ---- */
  const rideBtn = document.getElementById('rideBtn');
  const toast = document.getElementById('toast');
  let ride = null;
  function startRide() {
    if (ride) return;
    ride = { t0: performance.now(), dur: 9000 };
    rideBtn.disabled = true; toast.textContent = '';
  }
  rideBtn.addEventListener('click', startRide);

  let shown = 0, lastT = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    let target = scrollProgress();
    if (ride) {
      const k = clamp((now - ride.t0) / ride.dur, 0, 1);
      target = easeInOut(k) * (stageStops.length - 1);
      if (k >= 1) { ride = null; rideBtn.disabled = false; toast.textContent = 'Arrived: your team. 7 stops, 8 lines.'; }
    }
    shown += (target - shown) * (ride ? 1 : 1 - Math.exp(-dt * 6));
    moveAmbient(now);
    render(shown, dt);
    requestAnimationFrame(frame);
  }

  if (reduced) {
    svg.classList.add('drawn');
    const draw = () => render(scrollProgress(), 0);
    moveAmbient(0); draw();
    window.addEventListener('scroll', draw, { passive: true });
    window.addEventListener('resize', draw);
    rideBtn.addEventListener('click', () => { render(stageStops.length - 1, 0); toast.textContent = 'Arrived: your team. 7 stops, 8 lines.'; });
  } else {
    render(0, 0);
    requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add('drawn')));
    requestAnimationFrame(frame);
  }
})();
