// Prakhar Chauhan · portfolio
// A live solar system of integrations, a scrolling star field, animated
// project "probes" and a constellation map of skills. No dependencies.
(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeInOut = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const pad = n => String(n).padStart(2, '0');
  const debounce = (fn, ms) => { let id; return () => { clearTimeout(id); id = setTimeout(fn, ms); }; };
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const mouse = { x: 0.5, y: 0.5 };
  window.addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth; mouse.y = e.clientY / innerHeight; }, { passive: true });

  function fit(canvas) {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    canvas.width = Math.round(w * DPR);
    canvas.height = Math.round(h * DPR);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { ctx, w, h };
  }
  function onVisible(el, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), opts || { threshold: 0 }).observe(el);
  }

  /* =========================================================
     1. Star field (fixed, behind everything, drifts with scroll)
     ========================================================= */
  (function sky() {
    const c = document.getElementById('sky');
    if (!c) return;
    let ctx, W, H, stars = [], neb, shoot = null;
    const R = rng(11);

    function build() {
      ({ ctx, w: W, h: H } = fit(c));
      const n = Math.round((W * H) / 1500);
      stars = [];
      for (let i = 0; i < n; i++) {
        const z = R();
        const big = R() < 0.05;
        stars.push({
          x: R() * W, y: R() * H * 3, z: z * z * 0.9 + 0.1,
          r: big ? 1.3 + R() * 0.8 : 0.35 + R() * 0.85,
          ph: R() * TAU, sp: 0.4 + R() * 1.8,
          c: R() < 0.12 ? '#FFD9A0' : R() < 0.2 ? '#C4F0FF' : '#EDE6D6',
        });
      }
      neb = document.createElement('canvas');
      neb.width = Math.max(1, (W / 3) | 0); neb.height = Math.max(1, (H / 3) | 0);
      const n2 = neb.getContext('2d');
      const blob = (x, y, r, col) => {
        const g = n2.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        n2.fillStyle = g; n2.fillRect(0, 0, neb.width, neb.height);
      };
      blob(neb.width * 0.82, neb.height * 0.18, neb.width * 0.5, 'rgba(46,78,150,0.20)');
      blob(neb.width * 0.08, neb.height * 0.86, neb.width * 0.45, 'rgba(150,64,40,0.12)');
      blob(neb.width * 0.45, neb.height * 0.55, neb.width * 0.7, 'rgba(24,34,72,0.22)');
    }

    function frame(t) {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.drawImage(neb, 0, 0, W, H);
      const sy = window.scrollY, mx = mouse.x - 0.5, my = mouse.y - 0.5;
      const span = H * 3;
      for (const s of stars) {
        let y = (s.y - sy * s.z * 0.4) % span;
        if (y < 0) y += span;
        if (y > H + 4) continue;
        const x = s.x - mx * s.z * 22;
        const yy = y - my * s.z * 14;
        const tw = reduced ? 0.85 : 0.55 + 0.45 * Math.sin(t * 0.001 * s.sp + s.ph);
        ctx.globalAlpha = (0.3 + 0.7 * s.z) * tw;
        ctx.fillStyle = s.c;
        const r = s.r * (0.6 + s.z * 0.6);
        ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.fill();
        if (s.r > 1.3) {
          ctx.globalAlpha *= 0.35;
          ctx.fillRect(x - r * 4, yy - 0.35, r * 8, 0.7);
          ctx.fillRect(x - 0.35, yy - r * 4, 0.7, r * 8);
        }
      }
      ctx.globalAlpha = 1;
      if (reduced) return;
      if (!shoot && Math.random() < 0.0035) {
        shoot = { x: W * (0.3 + Math.random() * 0.7), y: H * Math.random() * 0.45, vx: -(7 + Math.random() * 5), vy: 2.5 + Math.random() * 2.5, life: 1 };
      }
      if (shoot) {
        const s = shoot, tx = s.x - s.vx * 16, ty = s.y - s.vy * 16;
        const g = ctx.createLinearGradient(s.x, s.y, tx, ty);
        g.addColorStop(0, `rgba(255,236,210,${s.life})`); g.addColorStop(1, 'rgba(255,236,210,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tx, ty); ctx.stroke();
        s.x += s.vx; s.y += s.vy; s.life -= 0.014;
        if (s.life <= 0) shoot = null;
      }
    }

    build();
    window.addEventListener('resize', debounce(() => { build(); if (reduced) frame(0); }, 150));
    if (reduced) {
      frame(0);
      window.addEventListener('scroll', () => frame(0), { passive: true });
    } else {
      const loop = t => { if (!document.hidden) frame(t); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  })();

  /* =========================================================
     2. The system: planets are integrations, comets are data
     ========================================================= */
  (function system() {
    const c = document.getElementById('system');
    if (!c) return;
    const hero = c.closest('.hero');
    const cardEl = document.getElementById('planetCard');
    const card = { kind: document.getElementById('pcKind'), title: document.getElementById('pcTitle'), text: document.getElementById('pcText') };
    const logEl = document.getElementById('hudLog');

    const CORE = {
      id: 'core', name: 'FastAPI services', kind: 'The core', color: '#FFB347',
      text: 'Python services at the centre of everything: they receive webhooks, refresh OAuth tokens and keep every system in step.',
    };
    const planets = [
      { id: 'vapi', name: 'Vapi voice', kind: 'Voice calls', orbit: 104, size: 9, speed: 0.42, phase: 0.6,
        pal: ['#FFE6B5', '#E9A23B', '#4A2A0C'], pulse: true,
        text: 'AI voice calls that create new leads in Zoho, recognise returning ones and resume the conversation with full context.' },
      { id: 'zoho', name: 'Zoho CRM', kind: 'System of record', orbit: 160, size: 19, speed: 0.26, phase: 2.2,
        pal: ['#D4DEFF', '#4B69E6', '#0E1745'], bands: true,
        text: 'Every conversation, call and score lands on the lead record, created or updated through the Zoho CRM API.' },
      { id: 'canvas', name: 'Canvas LMS', kind: 'Learning platform', orbit: 224, size: 14, speed: 0.19, phase: 4.1,
        pal: ['#CFFFF4', '#2CA893', '#06302A'], ring: true,
        text: 'Student copilots read course data and write conversation history back, so the LMS and the CRM share one timeline.' },
      { id: 'email', name: 'Email', kind: 'Outbound', orbit: 280, size: 8, speed: 0.15, phase: 0.2,
        pal: ['#FFFFFF', '#BDB6A6', '#34322D'],
        text: 'Advisor-ready drafts written from live lead data, with every send logged for audit and follow-up.' },
      { id: 'n8n', name: 'n8n', kind: 'Automation', orbit: 334, size: 12, speed: 0.12, phase: 5.3,
        pal: ['#FFD2C2', '#E8684A', '#45140A'], moons: 2,
        text: 'Workflows that run recurring data pipelines and cross-team processes on a schedule.' },
      { id: 'sms', name: 'SMS', kind: 'Outbound', orbit: 382, size: 7, speed: 0.1, phase: 3.0,
        pal: ['#ECFCFF', '#8BE3F5', '#164550'],
        text: 'Outbound texts that pass consent and contact-window checks before they leave.' },
      { id: 'score', name: 'Lead scoring', kind: 'Prioritisation', orbit: 436, size: 13, speed: 0.08, phase: 1.4,
        pal: ['#FFD6B0', '#C9562F', '#361105'], cap: true,
        text: 'Scores and re-scores leads from multiple signals to drive a prioritised outreach queue.' },
    ];
    const byId = { core: CORE };
    planets.forEach(p => (byId[p.id] = p));

    const flows = [
      ['zoho', 'core', 'lead.updated'], ['core', 'zoho', 'upsert lead'], ['canvas', 'core', 'message.created'],
      ['vapi', 'core', 'call.ended'], ['core', 'canvas', 'sync history'], ['core', 'vapi', 'resume context'],
      ['core', 'email', 'draft email'], ['score', 'zoho', 'score: 82'], ['core', 'sms', 'consent ok'],
      ['n8n', 'zoho', 'nightly sync'], ['core', 'zoho', 'token refresh'], ['zoho', 'score', 're-score'],
    ];

    let ctx, W, H, cx, cy, scale, sizeScale, mobile;
    let yawDrag = 0, yawVel = 0, dragging = false, dragX = 0, moved = 0;
    let hover = null, pinned = null, visible = true;
    let simT = 0, lastNow = performance.now(), timeScale = 1;
    const introStart = performance.now() + 150;
    const comets = [], bursts = [];
    let flowIdx = 0, nextComet = 1.6;

    function layout() {
      ({ ctx, w: W, h: H } = fit(c));
      mobile = W <= 900;
      if (mobile) {
        cx = W * 0.5; cy = H * 0.5;
        scale = Math.min(W * 0.56 / 470, H * 1.1 / 470);
        sizeScale = Math.max(scale * 1.35, 0.66);
      } else {
        cx = W * 0.6; cy = H * 0.4;
        scale = Math.min(W * 0.37 / 470, H * 0.66 / 470);
        sizeScale = scale * 1.3;
      }
    }

    // World (x, z on the orbital plane) -> screen
    function project(x, y, z, cam) {
      const ca = Math.cos(cam.yaw), sa = Math.sin(cam.yaw);
      const x1 = x * ca - z * sa, z1 = x * sa + z * ca;
      const ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
      const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
      const p = 1100 / (1100 + z2);
      return { x: cx + x1 * p * cam.scale, y: cy + y2 * p * cam.scale, p, z: z2 };
    }

    function shadeSphere(x, y, r, pal, lx, ly, alpha) {
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(x + lx * r * 0.5, y + ly * r * 0.5, r * 0.05, x + lx * r * 0.2, y + ly * r * 0.2, r * 1.35);
      g.addColorStop(0, pal[0]); g.addColorStop(0.42, pal[1]); g.addColorStop(1, pal[2]);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }

    function drawPlanet(b, s, k, sun) {
      const r = b.size * sizeScale * s.p * (0.3 + 0.7 * k);
      if (r < 0.5) return;
      let lx = sun.x - s.x, ly = sun.y - s.y;
      const ll = Math.hypot(lx, ly) || 1; lx /= ll; ly /= ll;
      const lit = b === hover || b === pinned;

      if (b.ring) { // back half of the ring
        ctx.globalAlpha = 0.55 * k;
        ctx.strokeStyle = 'rgba(207,255,244,.55)'; ctx.lineWidth = Math.max(1, r * 0.16);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, r * 2.05, r * 0.6, -0.18, Math.PI, TAU); ctx.stroke();
      }
      // atmosphere glow
      ctx.globalAlpha = (lit ? 0.5 : 0.22) * k;
      const ag = ctx.createRadialGradient(s.x, s.y, r * 0.9, s.x, s.y, r * (lit ? 2.6 : 1.9));
      ag.addColorStop(0, b.pal[1]); ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(s.x, s.y, r * 2.6, 0, TAU); ctx.fill();

      shadeSphere(s.x, s.y, r, b.pal, lx, ly, k);

      if (b.bands || b.cap) {
        ctx.save();
        ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.clip();
        if (b.bands) {
          ctx.globalAlpha = 0.22 * k; ctx.strokeStyle = '#E8EEFF'; ctx.lineWidth = Math.max(0.6, r * 0.07);
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath(); ctx.ellipse(s.x, s.y + i * r * 0.36, r * 1.1, r * 0.16, 0.12, 0, TAU); ctx.stroke();
          }
        }
        if (b.cap) {
          ctx.globalAlpha = 0.8 * k; ctx.fillStyle = '#FFF2E4';
          ctx.beginPath(); ctx.ellipse(s.x - r * 0.1, s.y - r * 0.92, r * 0.5, r * 0.22, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      // night side
      ctx.globalAlpha = 0.55 * k;
      const ng = ctx.createLinearGradient(s.x + lx * r, s.y + ly * r, s.x - lx * r, s.y - ly * r);
      ng.addColorStop(0, 'rgba(5,7,14,0)'); ng.addColorStop(0.55, 'rgba(5,7,14,0)'); ng.addColorStop(1, 'rgba(5,7,14,.85)');
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();

      if (b.ring) { // front half
        ctx.globalAlpha = 0.75 * k;
        ctx.strokeStyle = 'rgba(207,255,244,.7)'; ctx.lineWidth = Math.max(1, r * 0.16);
        ctx.beginPath(); ctx.ellipse(s.x, s.y, r * 2.05, r * 0.6, -0.18, 0, Math.PI); ctx.stroke();
      }
      if (b.moons) {
        for (let m = 0; m < b.moons; m++) {
          const a = simT * (1.4 - m * 0.5) + m * 2.4;
          const mx = s.x + Math.cos(a) * r * (2.1 + m * 0.9), my = s.y + Math.sin(a) * r * (0.55 + m * 0.2);
          ctx.globalAlpha = (Math.sin(a) < 0 ? 0.55 : 1) * k;
          ctx.fillStyle = '#E9DDD2';
          ctx.beginPath(); ctx.arc(mx, my, Math.max(1, r * 0.2), 0, TAU); ctx.fill();
        }
      }
      if (b.pulse && !reduced) {
        for (let i = 0; i < 3; i++) {
          const q = (simT * 0.55 + i / 3) % 1;
          ctx.globalAlpha = (1 - q) * 0.5 * k;
          ctx.strokeStyle = '#FFB347'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(s.x, s.y, r * (1.3 + q * 2.6), 0, TAU); ctx.stroke();
        }
      }
      b._s = { x: s.x, y: s.y, r };
    }

    function drawSun(s, k) {
      const r = 30 * sizeScale * s.p * easeOut(k);
      if (r < 0.5) return;
      const fl = reduced ? 1 : 1 + Math.sin(simT * 3.1) * 0.015 + Math.sin(simT * 7.3) * 0.01;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.9 * k;
      let g = ctx.createRadialGradient(s.x, s.y, r * 0.5, s.x, s.y, r * 6.5);
      g.addColorStop(0, 'rgba(255,190,110,.55)'); g.addColorStop(0.18, 'rgba(255,150,60,.16)'); g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, r * 6.5, 0, TAU); ctx.fill();
      // corona streamers
      for (let i = 0; i < 10; i++) {
        const a = i * (TAU / 10) + simT * 0.04 + Math.sin(simT * 0.7 + i) * 0.06;
        ctx.globalAlpha = 0.045 * k;
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a);
        const sg = ctx.createRadialGradient(0, 0, r, 0, 0, r * 3.2);
        sg.addColorStop(0, 'rgba(255,200,130,.9)'); sg.addColorStop(1, 'rgba(255,200,130,0)');
        ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(0, 0, r * (2.4 + (i % 3) * 0.5) * fl, r * 0.34, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = k;
      g = ctx.createRadialGradient(s.x - r * 0.25, s.y - r * 0.25, r * 0.05, s.x, s.y, r * fl);
      g.addColorStop(0, '#FFFBEF'); g.addColorStop(0.45, '#FFD27D'); g.addColorStop(0.85, '#FF9E3D'); g.addColorStop(1, '#F07A26');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, r * fl, 0, TAU); ctx.fill();
      CORE._s = { x: s.x, y: s.y, r };
    }

    function drawLabel(b, k) {
      const s = b._s; if (!s) return;
      const lit = b === hover || b === pinned;
      ctx.globalAlpha = (lit ? 1 : 0.72) * k;
      ctx.font = `${lit ? 600 : 500} ${mobile ? 11 : 12.5}px "Hanken Grotesk", system-ui, sans-serif`;
      ctx.fillStyle = lit ? '#FFB347' : '#EDE6D6';
      const lx = s.x + s.r + (b.ring ? s.r * 1.3 : 6), ly = s.y - s.r - 4;
      ctx.strokeStyle = lit ? 'rgba(255,179,71,.6)' : 'rgba(237,230,214,.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(s.x + s.r * 0.7, s.y - s.r * 0.7); ctx.lineTo(lx - 2, ly + 3); ctx.stroke();
      ctx.fillText(b.name, lx, ly);
    }

    function drawBrackets(b) {
      const s = b._s; if (!s) return;
      const r = s.r + 10, L = 7;
      ctx.globalAlpha = 0.95; ctx.strokeStyle = '#FFB347'; ctx.lineWidth = 1.3;
      const rot = reduced ? 0 : simT * 0.6;
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(rot);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(TAU / 4);
        ctx.beginPath(); ctx.moveTo(r, r - L); ctx.lineTo(r, r); ctx.lineTo(r - L, r); ctx.stroke();
      }
      ctx.restore();
    }

    function addLog(f) {
      if (!logEl) return;
      const d = new Date();
      const li = document.createElement('li');
      li.innerHTML = `<span class="t">${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}</span> <span class="ev">${f[2]}</span> ${byId[f[0]].name.split(' ')[0].toLowerCase()} <span class="to">→ ${byId[f[1]].name.split(' ')[0].toLowerCase()}</span>`;
      logEl.appendChild(li);
      while (logEl.children.length > 4) logEl.removeChild(logEl.firstChild);
    }

    function setCard(b) {
      const t = b || CORE;
      card.kind.textContent = t.kind;
      card.title.textContent = t.name;
      card.text.textContent = t.text;
      cardEl.classList.toggle('lit', !!b);
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const target = hover || pinned ? 0.22 : 1;
      timeScale += (target - timeScale) * Math.min(1, dt * 4);
      if (!reduced) simT += dt * timeScale;
      const intro = reduced ? 1 : clamp((now - introStart) / 2600, 0, 1);

      // camera
      if (!dragging) { yawDrag += yawVel; yawVel *= 0.94; }
      const heroRect = hero.getBoundingClientRect();
      const prog = mobile ? 0 : clamp(-heroRect.top / Math.max(1, heroRect.height), 0, 1);
      const cam = {
        yaw: yawDrag + (reduced ? 0 : simT * 0.02) + (mouse.x - 0.5) * 0.22,
        tilt: (mobile ? 0.62 : 0.36) + (mouse.y - 0.5) * 0.1 + prog * 0.85,
        scale: scale * (1 + prog * 0.45),
      };

      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1;
      const fade = 1 - prog * 0.85;

      // orbits (atlas-style, with ticks on the outer ring)
      planets.forEach((b, i) => {
        const k = easeOut(clamp(intro * 1.6 - i * 0.08, 0, 1));
        const lit = b === hover || b === pinned;
        const steps = 180, upto = Math.floor(steps * k);
        ctx.globalAlpha = (lit ? 0.6 : 0.16) * fade;
        ctx.strokeStyle = lit ? '#FFB347' : '#EDE6D6';
        ctx.lineWidth = lit ? 1.2 : 1;
        ctx.beginPath();
        for (let j = 0; j <= upto; j++) {
          const a = b.phase + (j / steps) * TAU;
          const p = project(Math.cos(a) * b.orbit, 0, Math.sin(a) * b.orbit, cam);
          j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
        }
        ctx.stroke();
      });
      const outer = 470;
      ctx.globalAlpha = 0.22 * fade * easeOut(intro);
      ctx.strokeStyle = '#EDE6D6'; ctx.lineWidth = 1;
      for (let j = 0; j < 72; j++) {
        const a = (j / 72) * TAU;
        const len = j % 6 === 0 ? 14 : 6;
        const p1 = project(Math.cos(a) * outer, 0, Math.sin(a) * outer, cam);
        const p2 = project(Math.cos(a) * (outer + len), 0, Math.sin(a) * (outer + len), cam);
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#EDE6D6';
      ['0°', '90°', '180°', '270°'].forEach((t, i) => {
        const a = (i / 4) * TAU;
        const p = project(Math.cos(a) * (outer + 30), 0, Math.sin(a) * (outer + 30), cam);
        ctx.globalAlpha = 0.35 * fade * easeOut(intro);
        ctx.fillText(t, p.x - 8, p.y + 3);
      });

      // bodies, painted far to near
      const sunS = project(0, 0, 0, cam);
      const items = [{ b: CORE, s: sunS, k: clamp(intro * 3, 0, 1) }];
      planets.forEach((b, i) => {
        const a = b.phase + simT * b.speed;
        const s = project(Math.cos(a) * b.orbit, 0, Math.sin(a) * b.orbit, cam);
        items.push({ b, s, k: easeOut(clamp(intro * 1.6 - i * 0.08 - 0.15, 0, 1)) });
      });
      items.sort((p, q) => q.s.z - p.s.z);
      items.forEach(it => {
        ctx.save();
        ctx.globalAlpha = 1;
        if (it.b === CORE) drawSun(it.s, it.k * fade + (1 - fade) * 0.3);
        else drawPlanet(it.b, it.s, it.k * fade, sunS);
        ctx.restore();
      });

      // comets: data moving between systems
      if (!reduced && intro >= 1) {
        nextComet -= dt * (0.4 + 0.6 * timeScale);
        if (nextComet <= 0) {
          const f = flows[flowIdx++ % flows.length];
          comets.push({ f, e: 0, dur: 1.9 + Math.random() * 0.6 });
          nextComet = 0.85 + Math.random() * 0.5;
        }
      }
      for (let i = comets.length - 1; i >= 0; i--) {
        const cm = comets[i];
        cm.e += dt / cm.dur * (0.35 + 0.65 * timeScale);
        const A = byId[cm.f[0]]._s, B = byId[cm.f[1]]._s;
        if (!A || !B) { comets.splice(i, 1); continue; }
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
        let nx = -(B.y - A.y), ny = B.x - A.x;
        const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        if (ny > 0) { nx = -nx; ny = -ny; }
        const lift = nl * 0.32;
        const cpx = mx + nx * lift, cpy = my + ny * lift;
        const Q = e => {
          const u = 1 - e;
          return [u * u * A.x + 2 * u * e * cpx + e * e * B.x, u * u * A.y + 2 * u * e * cpy + e * e * B.y];
        };
        const e = easeInOut(clamp(cm.e, 0, 1));
        const col = (byId[cm.f[0]].pal || ['#FFE2B0', '#FFB347'])[cm.f[0] === 'core' ? 1 : 0];
        const tail = 0.24, n = 22;
        ctx.globalAlpha = fade;
        for (let j = 1; j <= n; j++) {
          const e0 = Math.max(0, e - tail * (1 - (j - 1) / n)), e1 = Math.max(0, e - tail * (1 - j / n));
          const [x0, y0] = Q(e0), [x1, y1] = Q(e1);
          ctx.globalAlpha = (j / n) * 0.9 * fade;
          ctx.strokeStyle = col; ctx.lineWidth = 0.6 + (j / n) * 1.8;
          ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        }
        const [hx, hy] = Q(e);
        ctx.globalCompositeOperation = 'lighter';
        const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 12);
        hg.addColorStop(0, 'rgba(255,255,255,.95)'); hg.addColorStop(0.3, col); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = fade; ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(hx, hy, 12, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.sin(Math.PI * clamp(cm.e, 0, 1)) * 0.9 * fade;
        ctx.font = '500 10.5px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#EDE6D6';
        ctx.fillText(cm.f[2], hx + 10, hy - 9);
        if (cm.e >= 1) {
          comets.splice(i, 1);
          bursts.push({ id: cm.f[1], q: 0, col });
          addLog(cm.f);
        }
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const bu = bursts[i], s = byId[bu.id]._s;
        bu.q += dt * 1.6;
        if (!s || bu.q >= 1) { bursts.splice(i, 1); continue; }
        ctx.globalAlpha = (1 - bu.q) * 0.8 * fade;
        ctx.strokeStyle = bu.col; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4 + bu.q * 26, 0, TAU); ctx.stroke();
      }

      // labels on top
      if (intro > 0.6) {
        const lk = clamp((intro - 0.6) / 0.4, 0, 1) * fade;
        planets.forEach(b => drawLabel(b, lk));
        const s = CORE._s;
        if (s) {
          ctx.globalAlpha = (hover === CORE || pinned === CORE ? 1 : 0.7) * lk;
          ctx.font = `500 italic ${mobile ? 13 : 15}px "Bodoni Moda", Georgia, serif`;
          ctx.fillStyle = '#FFE6BF';
          const tw = ctx.measureText('FastAPI core').width;
          ctx.fillText('FastAPI core', s.x - tw / 2, s.y + s.r + 22);
        }
      }
      const focus = pinned || hover;
      if (focus) drawBrackets(focus);
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      if (visible && !document.hidden) frame(now);
      else lastNow = now;
      requestAnimationFrame(loop);
    }

    // ---- interaction
    function pick(ex, ey) {
      const r = c.getBoundingClientRect();
      const x = ex - r.left, y = ey - r.top;
      let best = null, bd = Infinity;
      [CORE, ...planets].forEach(b => {
        const s = b._s; if (!s) return;
        const d = Math.hypot(s.x - x, s.y - y);
        const hit = Math.max(s.r + 10, 20);
        if (d < hit && d < bd) { bd = d; best = b; }
      });
      return best;
    }
    c.addEventListener('pointerdown', e => {
      dragging = true; dragX = e.clientX; moved = 0; yawVel = 0;
      c.classList.add('dragging');
    });
    window.addEventListener('pointerup', e => {
      if (!dragging) return;
      dragging = false; c.classList.remove('dragging');
      if (moved < 6 && e.target === c) {
        const b = pick(e.clientX, e.clientY);
        pinned = b && b !== pinned ? b : null;
        setCard(pinned || hover);
        if (reduced) frame(performance.now());
      }
    });
    c.addEventListener('pointermove', e => {
      if (dragging) {
        const dx = e.clientX - dragX; dragX = e.clientX; moved += Math.abs(dx);
        yawDrag -= dx * 0.006; yawVel = -dx * 0.006;
      }
      const b = pick(e.clientX, e.clientY);
      if (b !== hover) {
        hover = b;
        c.classList.toggle('over', !!b);
        setCard(pinned || hover);
      }
      if (reduced) frame(performance.now());
    });
    c.addEventListener('pointerleave', () => { hover = null; c.classList.remove('over'); setCard(pinned); });

    layout();
    window.addEventListener('resize', debounce(() => { layout(); if (reduced) frame(performance.now()); }, 120));
    onVisible(hero, v => (visible = v));
    if (reduced) {
      frame(performance.now());
      flows.slice(0, 4).forEach(addLog);
      window.addEventListener('scroll', () => frame(performance.now()), { passive: true });
    } else {
      requestAnimationFrame(loop);
    }
  })();

  /* =========================================================
     3. Header, rail, telemetry counters, mission trajectory
     ========================================================= */
  const top = document.querySelector('.top');
  const onScroll = () => top && top.classList.toggle('scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const railLinks = [...document.querySelectorAll('.rail a')];
  railLinks.forEach(a => {
    const sec = document.getElementById(a.dataset.sec);
    if (!sec) return;
    onVisible(sec, v => {
      if (v) { railLinks.forEach(x => x.classList.remove('on')); a.classList.add('on'); }
    }, { rootMargin: '-45% 0px -50% 0px' });
  });

  document.querySelectorAll('[data-count]').forEach(el => {
    const to = +el.dataset.count, suf = el.dataset.suffix || '';
    let done = false;
    onVisible(el, v => {
      if (!v || done || reduced) return;
      done = true;
      const t0 = performance.now();
      const step = now => {
        const k = easeOut(clamp((now - t0) / 1400, 0, 1));
        el.textContent = Math.round(to * k) + suf;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.6 });
  });

  const logWrap = document.querySelector('.log-wrap');
  const missions = [...document.querySelectorAll('.mission')];
  function trajectory() {
    if (!logWrap) return;
    const r = logWrap.getBoundingClientRect();
    const line = innerHeight * 0.6;
    const p = clamp((line - r.top) / r.height, 0, 1);
    logWrap.style.setProperty('--p', p.toFixed(4));
    missions.forEach(m => m.classList.toggle('reached', m.getBoundingClientRect().top < line));
  }
  window.addEventListener('scroll', trajectory, { passive: true });
  window.addEventListener('resize', trajectory);
  trajectory();

  document.querySelectorAll('.payload').forEach(p => {
    p.addEventListener('pointermove', e => {
      const r = p.getBoundingClientRect();
      p.style.setProperty('--mx', `${e.clientX - r.left}px`);
      p.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });

  /* =========================================================
     4. Probes: the two projects, running
     ========================================================= */
  function probe(c, draw) {
    let ctx, W, H, on = false, last = performance.now(), t = 0;
    const st = {};
    const size = () => { ({ ctx, w: W, h: H } = fit(c)); };
    size();
    window.addEventListener('resize', debounce(size, 150));
    onVisible(c, v => (on = v));
    const loop = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (on && !document.hidden) { t += dt; ctx.clearRect(0, 0, W, H); draw(ctx, W, H, t, dt, st); }
      requestAnimationFrame(loop);
    };
    if (reduced) { draw(ctx, W, H, 6, 0, st); }
    else requestAnimationFrame(loop);
  }

  const MONO = '500 11px "IBM Plex Mono", monospace';
  const SANS = '500 12.5px "Hanken Grotesk", system-ui, sans-serif';

  function etl(ctx, W, H, t, dt, st) {
    if (!st.init) {
      Object.assign(st, { init: 1, parts: [], spawn: 0, bars: [3, 6, 4, 8, 5], bi: 0, inN: 0, badN: 0, outN: 0 });
      if (reduced) {
        for (let i = 0; i < 26; i++) st.parts.push({ x: W * i / 26, y: H * 0.42 + (Math.sin(i * 7.1) * 0.5) * H * 0.3, vx: 0, vy: 0, bad: i % 6 === 2, a: 1 });
      }
    }
    const g1 = W * 0.27, g2 = W * 0.52, g3 = W * 0.75, base = H * 0.74;
    // stage lines
    ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
    [g1, g2, g3].forEach(g => { ctx.strokeStyle = 'rgba(237,230,214,.18)'; ctx.beginPath(); ctx.moveTo(g, 26); ctx.lineTo(g, base + 8); ctx.stroke(); });
    ctx.setLineDash([]);
    // scanner at detect gate
    const sy = 30 + ((Math.sin(t * 2.2) + 1) / 2) * (base - 40);
    const sg = ctx.createLinearGradient(g1, sy - 30, g1, sy + 30);
    sg.addColorStop(0, 'rgba(232,104,74,0)'); sg.addColorStop(0.5, 'rgba(232,104,74,.9)'); sg.addColorStop(1, 'rgba(232,104,74,0)');
    ctx.strokeStyle = sg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g1, sy - 30); ctx.lineTo(g1, sy + 30); ctx.stroke();

    ctx.font = SANS; ctx.fillStyle = 'rgba(237,230,214,.55)';
    ctx.fillText('ingest', 16, H - 16);
    ctx.fillText('detect', g1 + 8, H - 16);
    ctx.fillText('transform', g2 + 8, H - 16);
    ctx.fillText('report', g3 + 8, H - 16);
    ctx.font = MONO;
    ctx.fillStyle = 'rgba(237,230,214,.7)'; ctx.fillText(`${st.inN} rows in`, 16, 20);
    ctx.fillStyle = '#E8684A'; ctx.fillText(`${st.badN} flagged`, g1 + 8, 20);
    ctx.fillStyle = '#FFB347'; ctx.fillText(`${st.outN} reported`, g3 + 8, 20);

    if (!reduced) {
      st.spawn -= dt;
      if (st.spawn <= 0) {
        st.spawn = 0.09 + Math.random() * 0.08; st.inN++;
        st.parts.push({ x: -4, y: H * 0.42 + (Math.random() - 0.5) * H * 0.34, vx: 70 + Math.random() * 40, vy: 0, bad: Math.random() < 0.18, a: 1, s: 0 });
      }
    }
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i];
      p.x += p.vx * dt;
      if (p.s === 0 && p.x > g1) { p.s = 1; if (p.bad) { p.vy = 40 + Math.random() * 50; p.vx *= 0.35; st.badN++; } }
      if (p.bad && p.s === 1) { p.y += p.vy * dt; p.vy += 260 * dt; p.a -= dt * 1.1; if (p.a <= 0) { st.parts.splice(i, 1); continue; } }
      if (!p.bad && p.s === 1 && p.x > g2) p.s = 2;
      if (!p.bad && p.x > g3 && !reduced) {
        st.parts.splice(i, 1); st.outN++;
        st.bars[st.bi] += 1; st.bi = (st.bi + 1) % st.bars.length;
        if (Math.max(...st.bars) > 16) st.bars = st.bars.map(() => 0);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.a);
      if (p.s === 2 || (reduced && p.x > g2 && !p.bad)) {
        ctx.fillStyle = '#8BE3F5'; ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
      } else {
        ctx.fillStyle = p.bad && (p.s === 1 || (reduced && p.x > g1)) ? '#E8684A' : '#EDE6D6';
        ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // report bars
    const bw = (W - g3 - 40) / st.bars.length;
    st.bars.forEach((v, i) => {
      const h = (v / 16) * (base - 60);
      const x = g3 + 20 + i * bw;
      ctx.fillStyle = 'rgba(255,179,71,.18)'; ctx.fillRect(x, base - (base - 60), bw - 6, base - 60);
      ctx.fillStyle = '#FFB347'; ctx.fillRect(x, base - h, bw - 6, h);
    });
  }

  function agent(ctx, W, H, t, dt, st) {
    if (!st.init) Object.assign(st, { init: 1, run: 1, lastA: 0 });
    const cx = W / 2, cy = H * 0.5;
    const rx = Math.min(W * 0.34, 210), ry = Math.min(H * 0.3, rx * 0.5);
    const stations = [
      { a: -Math.PI / 2, name: 'plan' }, { a: 0, name: 'execute' },
      { a: Math.PI / 2, name: 'synthesize' }, { a: Math.PI, name: 'learn' },
    ];
    // orbit
    ctx.strokeStyle = 'rgba(237,230,214,.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
    // feedback arc: learn -> plan through the inside
    ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,179,71,.65)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(cx - rx, cy); ctx.quadraticCurveTo(cx - rx * 0.25, cy - ry * 0.1, cx, cy - ry); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = SANS; ctx.fillStyle = 'rgba(255,179,71,.85)';
    ctx.fillText('feedback', cx - rx * 0.62, cy - ry * 0.42);
    // core
    const cg = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 22);
    cg.addColorStop(0, '#ECFCFF'); cg.addColorStop(0.5, '#8BE3F5'); cg.addColorStop(1, '#164550');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, TAU); ctx.fill();
    ctx.font = MONO; ctx.fillStyle = 'rgba(237,230,214,.6)';
    const tw = ctx.measureText('agent state').width; ctx.fillText('agent state', cx - tw / 2, cy + 38);

    // satellite
    const a = -Math.PI / 2 + t * 0.85;
    const norm = ((a + Math.PI / 2) % TAU + TAU) % TAU;
    if (norm < st.lastA) st.run++;
    st.lastA = norm;
    for (let j = 0; j < 28; j++) {
      const aa = a - j * 0.035;
      ctx.globalAlpha = (1 - j / 28) * 0.8;
      ctx.fillStyle = '#FFB347';
      ctx.beginPath(); ctx.arc(cx + Math.cos(aa) * rx, cy + Math.sin(aa) * ry, 2.2 * (1 - j / 40), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const sx = cx + Math.cos(a) * rx, sy = cy + Math.sin(a) * ry;
    ctx.fillStyle = '#FFF4E0'; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#FFF4E0'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(sx - 10, sy); ctx.lineTo(sx + 10, sy); ctx.stroke();

    stations.forEach(s => {
      const px = cx + Math.cos(s.a) * rx, py = cy + Math.sin(s.a) * ry;
      let d = Math.abs(((norm - (s.a + Math.PI / 2)) % TAU + TAU) % TAU);
      d = Math.min(d, TAU - d);
      const lit = clamp(1 - d / 0.6, 0, 1);
      ctx.globalAlpha = 0.25 + lit * 0.6;
      ctx.fillStyle = '#FFB347'; ctx.beginPath(); ctx.arc(px, py, 10 + lit * 6, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#05070E'; ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#EDE6D6'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(px, py, 5, 0, TAU); ctx.stroke();
      ctx.font = SANS; ctx.fillStyle = `rgba(237,230,214,${0.55 + lit * 0.45})`;
      const w = ctx.measureText(s.name).width;
      const oy = Math.sin(s.a) * 22;
      const lx = Math.cos(s.a) > 0.5 ? px + 16 : Math.cos(s.a) < -0.5 ? px - w - 16 : px - w / 2;
      ctx.fillText(s.name, lx, py + oy + (oy > 0 ? 12 : oy < 0 ? -2 : 4));
    });
    ctx.font = MONO; ctx.fillStyle = 'rgba(237,230,214,.7)';
    ctx.fillText(`run ${st.run}`, 16, 20);
  }

  document.querySelectorAll('.probe-canvas').forEach(c => probe(c, c.dataset.probe === 'etl' ? etl : agent));

  /* =========================================================
     5. Constellations: skills as a star map
     ========================================================= */
  (function constellations() {
    const svg = document.getElementById('constellations');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const list = document.getElementById('constList');
    const read = { title: document.getElementById('srTitle'), text: document.getElementById('srText') };
    const groups = [
      { name: 'Zoho', note: 'The CRM itself, and the plumbing around it.',
        skills: ['Zoho CRM', 'Zoho CRM APIs', 'Zoho OAuth 2.0', 'Zoho Webhooks', 'CRM workflows', 'Lead management'] },
      { name: 'Integrations', note: 'Getting systems to agree on the same record.',
        skills: ['REST APIs', 'JSON', 'OAuth 2.0', 'Webhooks', 'Postman', 'Data mapping', 'Data sync', 'Canvas LMS', 'Vapi', 'Email / SMS'] },
      { name: 'Automation', note: 'Work that should happen on its own.',
        skills: ['n8n', 'Process automation', 'APScheduler jobs'] },
      { name: 'Languages', note: 'What the services are written in.',
        skills: ['Python', 'FastAPI', 'JavaScript', 'HTML', 'CSS', 'Java', 'C'] },
      { name: 'Data', note: 'Asking the database the right question.',
        skills: ['SQL', 'SQLite', 'Joins', 'CTEs', 'Window functions', 'Schema design'] },
      { name: 'Craft', note: 'How the work gets shipped and kept healthy.',
        skills: ['Git', 'Linux', 'Debugging', 'Testing', 'Technical writing', 'Requirement analysis', 'SDLC'] },
    ];
    const el = (tag, attrs, parent) => {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      parent && parent.appendChild(e);
      return e;
    };
    const R = rng(42);
    // dust
    const dust = el('g', {}, svg);
    for (let i = 0; i < 160; i++) el('circle', { cx: (R() * 1000).toFixed(1), cy: (R() * 560).toFixed(1), r: (0.4 + R() * 0.9).toFixed(2), class: 'c-dust' }, dust);

    // hand-placed shapes, one per region (x, y, width, height in map units)
    const regions = [
      [40, 60, 240, 180], [440, 40, 290, 220], [790, 80, 170, 160],
      [50, 330, 270, 180], [390, 340, 270, 170], [700, 300, 260, 190],
    ];
    const shapes = [
      [[.04,.32],[.34,.10],[.60,.30],[.84,.12],[.74,.66],[.30,.74]],
      [[.02,.22],[.26,.06],[.48,.24],[.72,.08],[.97,.26],[.86,.58],[.60,.48],[.38,.64],[.12,.80],[.66,.92]],
      [[.10,.20],[.50,.46],[.92,.80]],
      [[.06,.12],[.36,.30],[.16,.66],[.48,.86],[.76,.58],[.95,.22],[.62,.08]],
      [[.06,.40],[.30,.12],[.58,.30],[.90,.10],[.78,.70],[.40,.82]],
      [[.04,.55],[.22,.20],[.46,.42],[.80,.14],[.66,.66],[.46,.88],[.20,.96]],
    ];
    const names = [[40, 40], [440, 24], [790, 64], [50, 318], [390, 326], [990, 552, 'end']];
    const gEls = [];
    groups.forEach((g, gi) => {
      const [rx, ry, rw, rh] = regions[gi];
      const gr = rng(100 + gi * 17);
      const n = g.skills.length;
      const pts = shapes[gi].map(([u, v]) => [rx + u * rw, ry + v * rh]);
      const gx = pts.reduce((s, q) => s + q[0], 0) / n, gy = pts.reduce((s, q) => s + q[1], 0) / n;
      const grp = el('g', { class: 'c-group', tabindex: '0', role: 'button', 'aria-label': `${g.name}: ${g.skills.join(', ')}` }, svg);
      const lines = el('g', {}, grp);
      const edges = [];
      for (let i = 1; i < n; i++) edges.push([i - 1, i]);
      edges.forEach(([a, b]) => {
        const [x1, y1] = pts[a], [x2, y2] = pts[b];
        const len = Math.hypot(x2 - x1, y2 - y1).toFixed(1);
        el('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), class: 'c-line', style: `--len:${len}` }, lines);
      });
      pts.forEach((p, i) => {
        const big = i === 0 ? 4.2 : 1.8 + gr() * 2;
        el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: (big * 3.4).toFixed(1), class: 'c-halo' }, grp);
        const s = el('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: big.toFixed(1), class: 'c-star' }, grp);
        el('title', {}, s).textContent = g.skills[i];
        let right = p[0] >= gx - 8;
        if (right && p[0] > 850) right = false;
        if (!right && p[0] < 150) right = true;
        const below = p[1] > gy + 4;
        const lab = el('text', { x: (p[0] + (right ? 10 : -10)).toFixed(1), y: (p[1] + (below ? 22 : -11)).toFixed(1), class: 'c-label', 'text-anchor': right ? 'start' : 'end' }, grp);
        lab.textContent = g.skills[i];
      });
      const [nx, ny, na] = names[gi];
      const nm = el('text', { x: nx, y: ny, class: 'c-name', 'text-anchor': na || 'start' }, grp);
      nm.textContent = g.name;
      gEls.push(grp);

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = g.name; btn.setAttribute('aria-pressed', 'false');
      li.appendChild(btn); list.appendChild(li);
      const go = () => setGroup(gi);
      btn.addEventListener('click', go); btn.addEventListener('mouseenter', go); btn.addEventListener('focus', go);
      grp.addEventListener('mouseenter', go); grp.addEventListener('focus', go); grp.addEventListener('click', go);
    });

    function setGroup(i) {
      gEls.forEach((g, j) => { g.classList.toggle('on', j === i); g.classList.toggle('off', j !== i); });
      [...list.querySelectorAll('button')].forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      read.title.textContent = groups[i].name;
      read.text.textContent = `${groups[i].note} ${groups[i].skills.join(', ')}.`;
    }
    setGroup(0);
    if (reduced) svg.classList.add('drawn');
    else onVisible(svg, v => v && svg.classList.add('drawn'), { threshold: 0.25 });
  })();
})();
