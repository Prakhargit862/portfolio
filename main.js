// Prakhar Chauhan · portfolio
// One HTTP request travels through a live system diagram as you scroll.
// Plain JavaScript, SVG and Canvas 2D. No dependencies.
(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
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
  function onVisible(target, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), opts || { threshold: 0 }).observe(target);
  }

  /* =========================================================
     1. The system diagram
     ========================================================= */
  const svg = document.getElementById('diagram');
  const nodes = [
    { id: 'client', x: 100, y: 470, w: 150, h: 80, title: 'You', sub: 'browser' },
    { id: 'dns', x: 140, y: 200, w: 150, h: 80, title: 'DNS', sub: 'resolve name' },
    { id: 'lb', x: 340, y: 470, w: 180, h: 80, title: 'Load balancer', sub: 'health checks' },
    { id: 'api', x: 610, y: 470, w: 240, h: 176, title: 'FastAPI', sub: 'services', pods: ['copilots', 'voice calls', 'lead scoring'] },
    { id: 'cache', x: 610, y: 180, w: 160, h: 74, title: 'Cache', sub: 'hot reads' },
    { id: 'queue', x: 870, y: 290, w: 150, h: 74, title: 'Queue', sub: 'jobs' },
    { id: 'workers', x: 870, y: 520, w: 170, h: 80, title: 'Workers', sub: 'ETL · agents' },
    { id: 'llm', x: 870, y: 740, w: 150, h: 74, title: 'LLM', sub: 'agent calls' },
    { id: 'db', x: 570, y: 750, w: 200, h: 84, title: 'SQL database', sub: 'skills table' },
  ];
  const WORLD = { w: 1020, h: 740, cx: 485, cy: 470 };
  const N = Object.fromEntries(nodes.map(n => [n.id, n]));
  const edgeList = [
    ['client', 'dns'], ['dns', 'lb'], ['client', 'lb'], ['lb', 'api'], ['api', 'cache'],
    ['api', 'queue'], ['queue', 'workers'], ['workers', 'llm'], ['workers', 'db'], ['api', 'db'],
  ];
  // stage -> node the request is at
  const stageNode = ['client', 'dns', 'lb', 'api', 'workers', 'db', 'client'];
  const reqRoute = ['client', 'dns', 'lb', 'api', 'queue', 'workers', 'db'];
  const resRoute = ['db', 'api', 'lb', 'client'];
  // simulated latency for each hop (ms), shown in the readout and waterfall
  const hops = [
    { label: 'dns lookup', ms: 12 }, { label: 'load balancer', ms: 3 }, { label: 'api service', ms: 41 },
    { label: 'queue → worker', ms: 18 }, { label: 'db query', ms: 8 }, { label: 'response', ms: 7 },
  ];
  const totalMs = hops.reduce((s, h) => s + h.ms, 0);

  function seg(a, b) {
    const A = N[a], B = N[b];
    const dx = B.x - A.x, dy = B.y - A.y;
    if (Math.abs(dx) < 40) return `C${A.x},${A.y + dy / 2} ${B.x},${B.y - dy / 2} ${B.x},${B.y}`;
    return `C${A.x + dx / 2},${A.y} ${B.x - dx / 2},${B.y} ${B.x},${B.y}`;
  }
  const pathFor = (a, b) => `M${N[a].x},${N[a].y} ${seg(a, b)}`;
  const chain = ids => `M${N[ids[0]].x},${N[ids[0]].y} ` + ids.slice(1).map((id, i) => seg(ids[i], id)).join(' ');

  const gEdges = svg.querySelector('#edges');
  const gTraffic = svg.querySelector('#traffic');
  const gNodes = svg.querySelector('#nodes');
  const gTrail = svg.querySelector('#trail');
  const routeReq = svg.querySelector('#routeReq');
  const routeRes = svg.querySelector('#routeRes');
  const packet = svg.querySelector('#packet');
  const pLabel = packet.querySelector('.p-label');
  const pPill = packet.querySelector('.p-pill');
  const pTag = packet.querySelector('.p-tag');

  const edgeEls = {};
  edgeList.forEach(([a, b]) => {
    edgeEls[a + '>' + b] = el('path', { d: pathFor(a, b), class: 'edge' }, gEdges);
  });
  routeReq.setAttribute('d', chain(reqRoute));
  routeRes.setAttribute('d', chain(resRoute));
  const reqLen = routeReq.getTotalLength();
  const resLen = routeRes.getTotalLength();
  const trailReq = el('path', { d: chain(reqRoute), class: 'trail-req', 'stroke-dasharray': `0 ${reqLen + 10}` }, gTrail);
  const trailRes = el('path', { d: chain(resRoute), class: 'trail-res', 'stroke-dasharray': `0 ${resLen + 10}` }, gTrail);

  // cumulative length at each node of the request route
  const cum = [0];
  reqRoute.slice(1).forEach((id, i) => {
    const t = el('path', { d: pathFor(reqRoute[i], id) });
    svg.appendChild(t); cum.push(cum[i] + t.getTotalLength()); t.remove();
  });
  const lenAt = id => cum[reqRoute.indexOf(id)];
  const stageLen = [0, lenAt('dns'), lenAt('lb'), lenAt('api'), lenAt('workers'), lenAt('db')];

  // nodes
  const nodeEls = {};
  nodes.forEach(n => {
    const g = el('g', { class: 'node', 'data-id': n.id }, gNodes);
    el('rect', { class: 'ring', x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h, rx: 16 }, g);
    el('rect', { class: 'box', x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h, rx: 16 }, g);
    const top = n.pods ? n.y - n.h / 2 + 34 : n.y - 4;
    el('circle', { class: 'n-led', cx: n.x - n.w / 2 + 22, cy: top - 6, r: 5 }, g);
    const t = el('text', { class: 'n-title', x: n.x - n.w / 2 + 36, y: top }, g); t.textContent = n.title;
    const s = el('text', { class: 'n-sub', x: n.x - n.w / 2 + 22, y: top + 22 }, g); s.textContent = n.sub;
    if (n.pods) {
      n.pods.forEach((p, i) => {
        const py = top + 40 + i * 30;
        el('rect', { class: 'pod', x: n.x - n.w / 2 + 18, y: py, width: n.w - 36, height: 24, rx: 6 }, g);
        const pt = el('text', { class: 'pod-t', x: n.x - n.w / 2 + 30, y: py + 16 }, g); pt.textContent = p;
      });
    }
    nodeEls[n.id] = g;
  });

  // ambient traffic: small dots moving along every edge
  const traffic = [];
  Object.values(edgeEls).forEach((p, i) => {
    const L = p.getTotalLength();
    for (let k = 0; k < 2; k++) {
      traffic.push({ p, L, off: (k * 0.5 + i * 0.13) % 1, speed: 0.12 + (i % 3) * 0.04, dir: (i + k) % 2 ? 1 : -1, e: el('circle', { r: 3.2, class: 'tdot' }, gTraffic) });
    }
  });

  // waterfall + readout
  const wf = document.getElementById('waterfall');
  let acc = 0;
  const wfRows = hops.map((h, i) => {
    const li = document.createElement('li');
    if (i === hops.length - 1) li.classList.add('res');
    li.innerHTML = `<span>${h.label}</span><span class="wf-track"><span class="wf-bar" style="left:${(acc / totalMs) * 100}%;width:${(h.ms / totalMs) * 100}%"></span></span><span class="wf-ms">${h.ms} ms</span>`;
    acc += h.ms;
    wf.appendChild(li);
    return { li, bar: li.querySelector('.wf-bar') };
  });
  const roMethod = document.getElementById('roMethod');
  const roHop = document.getElementById('roHop');
  const roMs = document.getElementById('roMs');
  const hopNames = ['client', 'dns', 'load balancer', 'fastapi', 'workers', 'database', 'client'];

  // camera targets per stage (world centre and zoom)
  const cams = [
    { x: WORLD.cx, y: WORLD.cy, z: 1 },
    { x: N.dns.x + 110, y: N.dns.y + 120, z: 1.55 },
    { x: N.lb.x + 40, y: N.lb.y - 30, z: 1.55 },
    { x: N.api.x + 10, y: N.api.y - 20, z: 1.45 },
    { x: N.queue.x - 40, y: (N.queue.y + N.workers.y) / 2 + 20, z: 1.45 },
    { x: N.db.x + 90, y: N.db.y - 70, z: 1.5 },
    { x: WORLD.cx, y: WORLD.cy, z: 1 },
  ];
  const cam = { x: WORLD.cx, y: WORLD.cy, z: 1 };

  /* ---- scroll -> stage progress ---- */
  const panels = [...document.querySelectorAll('.panel')];
  const viz = document.querySelector('.viz');
  function scrollProgress() {
    const stacked = getComputedStyle(document.querySelector('.stage')).display === 'block';
    const vb = stacked ? viz.getBoundingClientRect().bottom : 0;
    const mid = vb + (innerHeight - vb) * (stacked ? 0.35 : 0.5);
    // each panel's anchor: its middle, or a little below its top when it's taller than the screen
    const centres = panels.map(p => { const r = p.getBoundingClientRect(); return r.top + Math.min(r.height / 2, (innerHeight - vb) * 0.38); });
    if (mid <= centres[0]) return 0;
    for (let i = 0; i < centres.length - 1; i++) {
      if (mid < centres[i + 1]) {
        const f = (mid - centres[i]) / (centres[i + 1] - centres[i]);
        return i + smooth(clamp((f - 0.22) / 0.56, 0, 1));
      }
    }
    return centres.length - 1;
  }

  /* ---- render one state of the system for progress p in [0, 6] ---- */
  function render(p, dt) {
    const s = Math.floor(p), f = p - s;
    // packet position
    let pt, res = false;
    if (p <= 5) {
      const L = lerp(stageLen[s], stageLen[Math.min(5, s + 1)], f);
      pt = routeReq.getPointAtLength(L);
      trailReq.setAttribute('stroke-dasharray', `${L} ${reqLen + 10}`);
      trailRes.setAttribute('stroke-dasharray', `0 ${resLen + 10}`);
    } else {
      res = true;
      const L = (p - 5) * resLen;
      pt = routeRes.getPointAtLength(L);
      trailReq.setAttribute('stroke-dasharray', `${reqLen} ${reqLen + 10}`);
      trailRes.setAttribute('stroke-dasharray', `${L} ${resLen + 10}`);
    }
    const near0 = Math.round(p), close = 1 - clamp(Math.abs(p - near0) / 0.3, 0, 1);
    packet.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)}) scale(${(1 - 0.5 * close).toFixed(3)})`);
    packet.classList.toggle('res', res);
    const label = res ? '200 OK' : 'GET /prakhar-chauhan';
    if (pLabel.textContent !== label) {
      pLabel.textContent = label;
      pPill.setAttribute('width', (pLabel.getComputedTextLength() + 20).toFixed(0));
    }
    pTag.style.opacity = (1 - close).toFixed(3);

    // nodes
    const near = Math.round(p);
    const activeId = stageNode[near];
    nodes.forEach(n => {
      const g = nodeEls[n.id];
      const idx = stageNode.indexOf(n.id);
      g.classList.toggle('on', n.id === activeId && Math.abs(p - near) < 0.3);
      const passed = reqRoute.includes(n.id) && (p >= 5 || lenAt(n.id) <= lerp(stageLen[s], stageLen[Math.min(5, s + 1)], f) + 1);
      g.classList.toggle('done', passed && idx !== 0);
    });
    // hot edges along the travelled route
    for (let i = 0; i < reqRoute.length - 1; i++) {
      const k = reqRoute[i] + '>' + reqRoute[i + 1];
      if (edgeEls[k]) edgeEls[k].classList.toggle('hot', p >= 5 || cum[i + 1] <= lerp(stageLen[s], stageLen[Math.min(5, s + 1)], f) + 1);
    }

    // readout + waterfall
    let ms = 0;
    hops.forEach((h, i) => {
      const k = clamp(p - i, 0, 1);
      ms += h.ms * k;
      wfRows[i].bar.style.transform = `scaleX(${k.toFixed(3)})`;
      wfRows[i].li.classList.toggle('on', k > 0 && k < 1);
    });
    roMs.textContent = Math.round(ms);
    roHop.textContent = hopNames[near];
    roMethod.textContent = res ? '200' : 'GET';
    roMethod.classList.toggle('res', res);

    // camera
    const a = cams[s], b = cams[Math.min(6, s + 1)], e = smooth(f);
    const tx = lerp(a.x, b.x, e), ty = lerp(a.y, b.y, e), tz = lerp(a.z, b.z, e) * (stacked() ? 0.92 : 1);
    const k = dt ? 1 - Math.exp(-dt * 5) : 1;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    const W = svg.clientWidth || 1, H = svg.clientHeight || 1, aspect = W / H;
    let vw, vh;
    if (aspect > WORLD.w / WORLD.h) { vh = WORLD.h / cam.z; vw = vh * aspect; } else { vw = WORLD.w / cam.z; vh = vw / aspect; }
    svg.setAttribute('viewBox', `${(cam.x - vw / 2).toFixed(1)} ${(cam.y - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  }
  let stackedCache = null;
  const stacked = () => {
    if (stackedCache === null) stackedCache = getComputedStyle(document.querySelector('.stage')).display === 'block';
    return stackedCache;
  };
  window.addEventListener('resize', () => { stackedCache = null; });

  /* ---- the "Send a request" demo: one full round trip ---- */
  const sendBtn = document.getElementById('sendBtn');
  const toast = document.getElementById('toast');
  let demo = null;
  function sendRequest() {
    if (demo) return;
    demo = { t0: performance.now(), dur: 5200 };
    sendBtn.disabled = true;
    toast.textContent = '';
  }
  sendBtn.addEventListener('click', sendRequest);

  let shown = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let target = scrollProgress();
    if (demo) {
      const k = clamp((now - demo.t0) / demo.dur, 0, 1);
      target = easeInOut(k) * 6;
      if (k >= 1) {
        demo = null; sendBtn.disabled = false;
        toast.textContent = `200 OK · ${totalMs} ms · response delivered`;
      }
    }
    shown += (target - shown) * (demo ? 1 : 1 - Math.exp(-dt * 7));
    // ambient traffic
    traffic.forEach(d => {
      const u = ((now / 1000) * d.speed * d.dir + d.off) % 1;
      const q = d.p.getPointAtLength(((u + 1) % 1) * d.L);
      d.e.setAttribute('cx', q.x.toFixed(1)); d.e.setAttribute('cy', q.y.toFixed(1));
    });
    render(shown, dt);
    requestAnimationFrame(frame);
  }

  if (reduced) {
    const draw = () => render(scrollProgress(), 0);
    draw();
    window.addEventListener('scroll', draw, { passive: true });
    window.addEventListener('resize', draw);
    sendBtn.addEventListener('click', () => { render(6, 0); toast.textContent = `200 OK · ${totalMs} ms · response delivered`; });
  } else {
    render(0, 0);
    requestAnimationFrame(frame);
    // one round trip on arrival, so the idea is clear before anyone scrolls
    setTimeout(() => { if (window.scrollY < 40) sendRequest(); }, 900);
  }

  /* =========================================================
     2. Counters
     ========================================================= */
  document.querySelectorAll('[data-count]').forEach(b => {
    const to = +b.dataset.count, suf = b.dataset.suffix || '';
    let done = false;
    onVisible(b, v => {
      if (!v || done || reduced) return;
      done = true;
      const t0 = performance.now();
      const step = now => {
        const k = clamp((now - t0) / 1200, 0, 1);
        b.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))) + suf;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
  });

  /* =========================================================
     3. Skills: a SQL console
     ========================================================= */
  (function skills() {
    const tabs = document.getElementById('skillTabs');
    const query = document.getElementById('query');
    const rows = document.getElementById('rows');
    const count = document.getElementById('rowcount');
    const data = {
      backend: [
        ['Python', 'every service, the ETL pipeline and the AI agent'],
        ['FastAPI', 'student copilots and webhook receivers'],
        ['REST APIs', 'integrations with CRM, LMS and voice platforms'],
        ['OAuth 2.0', 'secure API access and token refresh'],
        ['Webhooks', 'real-time sync between systems'],
        ['APScheduler', 'background scans and scheduled jobs'],
      ],
      ai: [
        ['LangChain', 'AI product manager agent'],
        ['LangGraph', 'stateful, multi-step agent loop'],
        ['LLM workflows', 'student copilots and advisor drafts'],
        ['Scikit-learn', 'model comparison and tuning'],
        ['Azure AI', 'AI-900 certification'],
      ],
      data: [
        ['SQL', 'CTEs, window functions, multi-table checks'],
        ['SQLite', 'storage for services and pipelines'],
        ['Pandas', 'ETL and ML pipelines'],
        ['Schema design', 'relational models behind services'],
      ],
      integrations: [
        ['Zoho CRM API', 'lead records and workflows'],
        ['Canvas LMS', 'student copilots'],
        ['Vapi', 'AI voice-calling workflow'],
        ['n8n', 'recurring pipelines and team processes'],
        ['Postman', 'API testing and debugging'],
        ['Email / SMS', 'consent-checked outbound messages'],
      ],
      languages: [
        ['Python', 'main language'],
        ['JavaScript', 'web and scripting'],
        ['HTML / CSS', 'web front ends'],
        ['Java', 'general programming'],
        ['C', 'general programming'],
      ],
      tooling: [
        ['Git', 'version control'],
        ['Linux', 'development and deployment'],
        ['Testing & debugging', 'API, auth and sync issues'],
        ['Technical writing', 'docs accepted without revision'],
        ['SDLC', 'requirements through deployment'],
      ],
    };
    const keys = Object.keys(data);
    let typing = null;
    function run(key) {
      [...tabs.children].forEach(b => b.setAttribute('aria-selected', String(b.dataset.key === key)));
      const plain = `SELECT name, used_for\n  FROM skills\n WHERE area = '${key}';`;
      const html = `<span class="kw">SELECT</span> name, used_for\n  <span class="kw">FROM</span> skills\n <span class="kw">WHERE</span> area = <span class="str">'${key}'</span>;`;
      const show = () => {
        query.innerHTML = html;
        rows.innerHTML = data[key].map((r, i) => `<tr style="animation-delay:${i * 60}ms"><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
        count.textContent = `(${data[key].length} rows)`;
      };
      clearInterval(typing);
      if (reduced) { show(); return; }
      rows.innerHTML = ''; count.textContent = '';
      let i = 0;
      typing = setInterval(() => {
        i += 2;
        query.innerHTML = plain.slice(0, i).replace(/</g, '&lt;') + '<span class="cur"></span>';
        if (i >= plain.length) { clearInterval(typing); show(); }
      }, 16);
    }
    keys.forEach(k => {
      const b = document.createElement('button');
      b.type = 'button'; b.role = 'tab'; b.dataset.key = k; b.textContent = k;
      b.addEventListener('click', () => run(k));
      tabs.appendChild(b);
    });
    let started = false;
    onVisible(query, v => { if (v && !started) { started = true; run('backend'); } }, { threshold: 0.4 });
    query.textContent = '';
  })();

  /* =========================================================
     4. Projects: two workers, running
     ========================================================= */
  function job(c, draw) {
    let ctx, W, H, on = false, last = performance.now(), t = 0;
    const st = {};
    const size = () => {
      const r = c.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
      ctx = c.getContext('2d'); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    };
    size();
    window.addEventListener('resize', size);
    onVisible(c, v => (on = v));
    const loop = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (on && !document.hidden) { t += dt; ctx.clearRect(0, 0, W, H); draw(ctx, W, H, t, dt, st); }
      requestAnimationFrame(loop);
    };
    if (reduced) draw(ctx, W, H, 5, 0, st); else requestAnimationFrame(loop);
  }
  const MONO = '500 11px "Geist Mono", monospace';
  const INK = '#0D1520', MUTED = '#6E7C8B', SIGNAL = '#FF4F1A', OK = '#00A676', INFO = '#2F5BEA';

  function etl(ctx, W, H, t, dt, st) {
    if (!st.init) Object.assign(st, { init: 1, parts: [], spawn: 0, bars: [4, 7, 5, 9, 6], bi: 0, inN: 0, badN: 0, outN: 0 });
    const g1 = W * 0.28, g2 = W * 0.52, g3 = W * 0.74, base = H - 30;
    ctx.setLineDash([3, 4]); ctx.strokeStyle = '#C3CCD5'; ctx.lineWidth = 1;
    [g1, g2, g3].forEach(g => { ctx.beginPath(); ctx.moveTo(g, 26); ctx.lineTo(g, base); ctx.stroke(); });
    ctx.setLineDash([]);
    ctx.font = MONO; ctx.fillStyle = MUTED;
    ctx.fillText('ingest', 12, H - 10); ctx.fillText('detect', g1 + 6, H - 10); ctx.fillText('transform', g2 + 6, H - 10); ctx.fillText('report', g3 + 6, H - 10);
    ctx.fillStyle = INK; ctx.fillText(`${st.inN} in`, 12, 17);
    ctx.fillStyle = SIGNAL; ctx.fillText(`${st.badN} flagged`, g1 + 6, 17);
    ctx.fillStyle = OK; ctx.fillText(`${st.outN} reported`, g3 + 6, 17);
    if (!reduced) {
      st.spawn -= dt;
      if (st.spawn <= 0) {
        st.spawn = 0.08 + Math.random() * 0.08; st.inN++;
        st.parts.push({ x: -4, y: H * 0.48 + (Math.random() - 0.5) * H * 0.42, vx: 70 + Math.random() * 40, vy: 0, bad: Math.random() < 0.18, a: 1, s: 0 });
      }
    }
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i];
      p.x += p.vx * dt;
      if (p.s === 0 && p.x > g1) { p.s = 1; if (p.bad) { p.vy = 30 + Math.random() * 40; p.vx *= 0.35; st.badN++; } }
      if (p.bad && p.s === 1) { p.y += p.vy * dt; p.vy += 240 * dt; p.a -= dt * 1.2; if (p.a <= 0) { st.parts.splice(i, 1); continue; } }
      if (!p.bad && p.s === 1 && p.x > g2) p.s = 2;
      if (!p.bad && p.x > g3) {
        st.parts.splice(i, 1); st.outN++;
        st.bars[st.bi]++; st.bi = (st.bi + 1) % st.bars.length;
        if (Math.max(...st.bars) > 16) st.bars = st.bars.map(() => 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.a);
      if (p.s === 2) { ctx.fillStyle = INFO; ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5); }
      else { ctx.fillStyle = p.bad && p.s === 1 ? SIGNAL : INK; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    const bw = (W - g3 - 24) / st.bars.length;
    st.bars.forEach((v, i) => {
      const h = (v / 16) * (base - 34), x = g3 + 12 + i * bw;
      ctx.fillStyle = '#E8ECF0'; ctx.fillRect(x, 34, bw - 5, base - 34);
      ctx.fillStyle = OK; ctx.fillRect(x, base - h, bw - 5, h);
    });
  }

  function agent(ctx, W, H, t, dt, st) {
    if (!st.init) Object.assign(st, { init: 1, run: 1, last: 0 });
    const cx = W * 0.42, cy = H * 0.52, rx = Math.min(W * 0.26, 170), ry = Math.min(H * 0.32, 52);
    const stations = [['plan', -Math.PI / 2], ['execute', 0], ['synthesize', Math.PI / 2], ['learn', Math.PI]];
    ctx.strokeStyle = '#C3CCD5'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
    // external APIs the execute step calls
    const ax = Math.min(W - 70, cx + rx + 120);
    ['search API', 'docs API', 'web API'].forEach((n, i) => {
      const y = cy - 34 + i * 34;
      ctx.strokeStyle = '#DCE2E8'; ctx.beginPath(); ctx.moveTo(cx + rx, cy); ctx.lineTo(ax - 8, y); ctx.stroke();
      ctx.fillStyle = '#F6F8FA'; ctx.strokeStyle = '#C3CCD5';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(ax - 8, y - 11, 82, 22, 6) : ctx.rect(ax - 8, y - 11, 82, 22); ctx.fill(); ctx.stroke();
      ctx.fillStyle = MUTED; ctx.font = MONO; ctx.fillText(n, ax, y + 4);
    });
    const a = -Math.PI / 2 + t * 0.9;
    const norm = ((a + Math.PI / 2) % TAU + TAU) % TAU;
    if (norm < st.last) st.run++;
    st.last = norm;
    // request pulses to APIs while executing
    if (Math.abs(norm - Math.PI / 2) < 0.6) {
      const q = (t * 2) % 1;
      [0, 1, 2].forEach(i => {
        const y = cy - 34 + i * 34;
        ctx.fillStyle = SIGNAL; ctx.beginPath(); ctx.arc(lerp(cx + rx, ax - 8, q), lerp(cy, y, q), 2.6, 0, TAU); ctx.fill();
      });
    }
    for (let j = 0; j < 26; j++) {
      const aa = a - j * 0.04;
      ctx.globalAlpha = (1 - j / 26) * 0.8; ctx.fillStyle = SIGNAL;
      ctx.beginPath(); ctx.arc(cx + Math.cos(aa) * rx, cy + Math.sin(aa) * ry, 2.4 * (1 - j / 34), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    stations.forEach(([name, sa]) => {
      const px = cx + Math.cos(sa) * rx, py = cy + Math.sin(sa) * ry;
      let d = Math.abs(((norm - (sa + Math.PI / 2)) % TAU + TAU) % TAU); d = Math.min(d, TAU - d);
      const lit = clamp(1 - d / 0.6, 0, 1);
      ctx.fillStyle = lit > 0.05 ? `rgba(255,79,26,${0.15 + lit * 0.3})` : 'rgba(0,0,0,0)';
      ctx.beginPath(); ctx.arc(px, py, 9 + lit * 5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.font = MONO; ctx.fillStyle = lit > 0.3 ? INK : MUTED;
      const w = ctx.measureText(name).width;
      const lx = Math.cos(sa) > 0.5 ? px + 12 : Math.cos(sa) < -0.5 ? px - w - 12 : px - w / 2;
      const ly = Math.sin(sa) > 0.5 ? py + 22 : Math.sin(sa) < -0.5 ? py - 13 : py + 4;
      ctx.fillText(name, lx, ly);
    });
    ctx.fillStyle = INK; ctx.font = MONO; ctx.fillText(`run ${st.run}`, 12, 17);
  }
  document.querySelectorAll('.job-canvas').forEach(c => job(c, c.dataset.job === 'etl' ? etl : agent));
})();
