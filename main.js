// Prakhar Chauhan · portfolio
// A 3D metro ride through a city at dusk. Scrolling drives the train; every
// station is a role or project, and the light beams on each platform are skills.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = window.matchMedia('(max-width: 760px)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/* =========================================================
   Content
   ========================================================= */
const LINES = {
  edu: { name: 'Education', color: '#4C7BFF', guide: 'VIT Vellore, IIT Madras, Azure AI (AI-900)' },
  ml: { name: 'Machine learning', color: '#18C9B8', guide: 'Scikit-learn, Pandas, cross-validation, tuning' },
  writing: { name: 'Analysis & writing', color: '#FF5C9A', guide: 'Multi-source reports, KPIs, technical docs' },
  integrations: { name: 'Integrations', color: '#FFC233', guide: 'Zoho CRM API, Canvas LMS, Vapi, n8n, webhooks' },
  backend: { name: 'Backend', color: '#FF4A2E', guide: 'Python, FastAPI, REST, OAuth 2.0, background jobs' },
  ai: { name: 'AI agents', color: '#A774FF', guide: 'LangChain, LangGraph, LLM workflows' },
  data: { name: 'Data & SQL', color: '#57D364', guide: 'SQL, SQLite, CTEs, window functions, schema design' },
  tools: { name: 'Toolkit', color: '#C7CCD6', guide: 'Git, Linux, Postman, testing and debugging' },
};
const STATIONS = [
  { id: 'hero', name: 'Prakhar Chauhan', sub: 'Software Developer, Backend & AI', lines: [] },
  { id: 's-vit', name: 'VIT Vellore', sub: 'B.Tech CSE · 2026', lines: ['edu'] },
  { id: 's-krutanic', name: 'Krutanic', sub: 'ML Intern · 2024', lines: ['ml'] },
  { id: 's-allrounder', name: 'Allrounder.ai', sub: 'Data Researcher · 2025', lines: ['writing'] },
  { id: 's-maticlane', name: 'Maticlane', sub: 'Technical Writer · 2026', lines: ['writing'] },
  { id: 's-edmo', name: 'Edmo', sub: 'AI & Backend · 2026 to now', lines: ['backend', 'integrations', 'ai'] },
  { id: 's-agent', name: 'AI PM Agent', sub: 'Project', lines: ['ai'] },
  { id: 's-etl', name: 'ETL Pipeline', sub: 'Project', lines: ['data'] },
  { id: 's-skills', name: 'Skills Junction', sub: 'All lines', lines: Object.keys(LINES) },
  { id: 'contact', name: 'Your Team', sub: 'Terminus', lines: ['tools'] },
];
const LAST = STATIONS.length - 1;

// badges + line list (HTML, works with or without WebGL)
document.querySelectorAll('.badges').forEach(b => {
  b.innerHTML = (b.dataset.lines || '').split(' ').filter(Boolean)
    .map(id => `<span class="badge"><i style="background:${LINES[id].color};color:${LINES[id].color}"></i>${LINES[id].name.replace('&', '&amp;')}</span>`).join('');
});
const lineList = document.getElementById('lineList');
Object.entries(LINES).forEach(([id, l]) => {
  const li = document.createElement('li');
  li.tabIndex = 0; li.dataset.line = id;
  li.innerHTML = `<span class="bar" style="background:${l.color};box-shadow:0 0 12px ${l.color}"></span><div><b>${l.name.replace('&', '&amp;')}</b><span>${l.guide}</span></div>`;
  lineList.appendChild(li);
});

// route strip
const route = document.getElementById('route');
route.innerHTML = '<span class="rail"></span><span class="done" id="rDone"></span>';
const rDots = STATIONS.map((s, i) => {
  const a = document.createElement('a');
  a.href = '#' + s.id; a.style.left = `calc(22px + (100% - 44px) * ${i / LAST})`;
  a.innerHTML = `<span>${s.name}</span>`; a.setAttribute('aria-label', s.name);
  route.appendChild(a); return a;
});
const rTrain = document.createElement('span'); rTrain.className = 'tr'; route.appendChild(rTrain);
const rDone = document.getElementById('rDone');
const bNow = document.getElementById('bNow'), bNext = document.getElementById('bNext');

/* =========================================================
   Scroll -> journey progress (0 .. LAST), with a dwell at each stop
   ========================================================= */
const sections = STATIONS.map(s => document.getElementById(s.id));
function scrollProgress() {
  const mid = innerHeight * 0.5;
  const anchors = sections.map(sec => { const r = sec.getBoundingClientRect(); return r.top + Math.min(r.height / 2, innerHeight * 0.45); });
  if (mid <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    if (mid < anchors[i + 1]) {
      const f = (mid - anchors[i]) / (anchors[i + 1] - anchors[i]);
      return i + smooth(clamp((f - 0.18) / 0.64, 0, 1));
    }
  }
  return LAST;
}

let lastNear = -1;
function updateHud(p) {
  const near = Math.round(p);
  if (near !== lastNear) {
    lastNear = near;
    bNow.textContent = STATIONS[near].name;
    bNext.textContent = near < LAST ? STATIONS[near + 1].name : 'End of the line';
    [bNow, bNext].forEach(b => { b.classList.remove('flip'); void b.offsetWidth; b.classList.add('flip'); });
    rDots.forEach((d, i) => d.classList.toggle('on', i <= near));
  }
  const f = p / LAST;
  rTrain.style.left = `calc(22px + (100% - 44px) * ${f.toFixed(4)})`;
  rDone.style.width = `calc((100% - 44px) * ${f.toFixed(4)})`;
}

/* ---- express ride ---- */
const rideBtn = document.getElementById('rideBtn');
const toast = document.getElementById('toast');
let ride = null;
rideBtn.addEventListener('click', () => {
  if (ride) return;
  ride = { t0: performance.now(), dur: reduced ? 1 : 18000 };
  rideBtn.disabled = true; toast.textContent = '';
});
function rideTarget(now) {
  if (!ride) return null;
  const k = clamp((now - ride.t0) / ride.dur, 0, 1);
  if (k >= 1) { ride = null; rideBtn.disabled = false; toast.textContent = 'Arrived at the terminus: your team.'; return LAST; }
  return easeInOut(k) * LAST;
}

/* =========================================================
   3D scene
   ========================================================= */
const canvas = document.getElementById('scene');
const loader = document.getElementById('loader');
setTimeout(() => loader.classList.add('done'), 7000);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
} catch (e) {
  renderer = null;
}

if (!renderer) {
  // No WebGL: the page still reads as a journey, just without the 3D world
  document.body.classList.add('no-gl');
  loader.classList.add('done');
  const tick = () => { const p = rideTarget(performance.now()) ?? scrollProgress(); updateHud(p); requestAnimationFrame(tick); };
  tick();
} else {
  await document.fonts.ready.catch(() => {});
  build();
}

function build() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.3 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x2c2546, mobile ? 0.0062 : 0.0052);
  const camera = new THREE.PerspectiveCamera(mobile ? 62 : 48, innerWidth / innerHeight, 0.5, 2600);

  // ---- sky, sun and stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#0d1230') }, mid: { value: new THREE.Color('#4a2f6e') }, low: { value: new THREE.Color('#ff8a5b') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(low, mid, smoothstep(-0.02, 0.22, h)); c = mix(c, top, smoothstep(0.18, 0.75, h)); gl_FragColor = vec4(c,1.0); }',
  }));
  scene.add(sky);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(70, 48), new THREE.MeshBasicMaterial({ color: '#ffc58a', fog: false }));
  sun.position.set(1700, 70, 120); sun.lookAt(0, 70, 0); scene.add(sun);
  {
    const n = mobile ? 350 : 800, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = rnd() * Math.PI * 2, ph = 0.25 + rnd() * 1.1, r = 1400;
      pos.set([Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r, Math.sin(th) * Math.cos(ph) * r], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
  }

  // ---- light
  scene.add(new THREE.HemisphereLight('#7d7fd6', '#2a1f2e', 1.1));
  const sunLight = new THREE.DirectionalLight('#ffb48a', 1.6);
  sunLight.position.set(400, 120, 60); scene.add(sunLight);

  // ---- ground and glowing street grid
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#15162a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const grid = new THREE.GridHelper(2000, 100, '#ff9c5a', '#ff9c5a');
  grid.material.transparent = true; grid.material.opacity = 0.09; grid.position.set(330, 0.05, 0); scene.add(grid);

  // ---- the track
  const DECK = 7;
  const curve = new THREE.CatmullRomCurve3([
    [-60, 0], [10, -6], [80, 6], [150, -16], [215, 2], [280, 24], [345, 12], [410, -18], [470, -30], [535, -10], [600, 18], [665, 26], [735, 8], [800, 0], [860, -4],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const LEN = curve.getLength();
  const SAMP = 1100;
  const up = new THREE.Vector3(0, 1, 0);
  const samples = [], sides = [];
  for (let i = 0; i <= SAMP; i++) {
    const u = i / SAMP;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    samples.push(p); sides.push(new THREE.Vector3().crossVectors(t, up).normalize());
  }
  // a beam that follows the curve: offset sideways, width, height, top height
  function beam(off, w, h, yTop) {
    const pos = [], idx = [];
    const corners = (i) => {
      const c = samples[i], s = sides[i];
      const tl = c.clone().addScaledVector(s, off - w / 2).setY(yTop);
      const tr = c.clone().addScaledVector(s, off + w / 2).setY(yTop);
      return [tl, tr, tl.clone().setY(yTop - h), tr.clone().setY(yTop - h)];
    };
    const faces = [[0, 1], [1, 3], [3, 2], [2, 0]];
    faces.forEach(([a, b]) => {
      const base = pos.length / 3;
      for (let i = 0; i <= SAMP; i++) {
        const cs = corners(i);
        pos.push(cs[a].x, cs[a].y, cs[a].z, cs[b].x, cs[b].y, cs[b].z);
        if (i < SAMP) {
          const k = base + i * 2;
          idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const concrete = new THREE.MeshStandardMaterial({ color: '#8a8aa0', roughness: 0.85, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ color: '#d6d8e0', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide });
  scene.add(new THREE.Mesh(beam(0, 6.6, 1.3, DECK), concrete));
  scene.add(new THREE.Mesh(beam(-1.25, 0.28, 0.32, DECK + 0.32), steel));
  scene.add(new THREE.Mesh(beam(1.25, 0.28, 0.32, DECK + 0.32), steel));
  const edgeMat = new THREE.MeshBasicMaterial({ color: '#ffb36b' });
  scene.add(new THREE.Mesh(beam(-3.35, 0.14, 0.14, DECK + 0.05), edgeMat));
  scene.add(new THREE.Mesh(beam(3.35, 0.14, 0.14, DECK + 0.05), edgeMat));
  {
    const n = Math.floor(LEN / 14);
    const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 1.05, DECK - 1.3, 10), concrete, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const p = curve.getPointAt((i + 0.5) / n);
      m.makeTranslation(p.x, (DECK - 1.3) / 2, p.z); pillars.setMatrixAt(i, m);
    }
    scene.add(pillars);
  }

  // station positions along the line
  const U = STATIONS.map((_, i) => 0.07 + (i / LAST) * 0.86);
  const frameAt = u => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    return { p, t, s: new THREE.Vector3().crossVectors(t, up).normalize() };
  };

  // ---- city: instanced towers with lit windows, kept clear of the line
  function windowTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 128, 512);
    for (let r = 0; r < 64; r++) for (let q = 0; q < 16; q++) {
      const lit = rnd();
      if (lit > 0.6) { x.fillStyle = lit > 0.95 ? '#cfe3ff' : `hsl(${30 + rnd() * 15},85%,${50 + rnd() * 22}%)`; x.fillRect(q * 8 + 2, r * 8 + 2, 4, 4); }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  {
    const trackPts = []; for (let i = 0; i <= 260; i++) trackPts.push(curve.getPointAt(i / 260));
    const stationPts = U.map(u => curve.getPointAt(u));
    const count = mobile ? 380 : 900;
    const mat = new THREE.MeshStandardMaterial({ color: '#232842', roughness: 0.8, emissive: '#ffd59a', emissiveIntensity: 0.8, emissiveMap: windowTexture() });
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const towers = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    let placed = 0, tries = 0;
    while (placed < count && tries < count * 20) {
      tries++;
      const x = -140 + rnd() * 1100, z = -260 + rnd() * 520;
      let dmin = Infinity;
      for (const tp of trackPts) { const dd = (tp.x - x) ** 2 + (tp.z - z) ** 2; if (dd < dmin) dmin = dd; }
      dmin = Math.sqrt(dmin);
      if (dmin < 26) continue;
      if (stationPts.some(sp => Math.hypot(sp.x - x, sp.z - z) < 40)) continue;
      const far = clamp((dmin - 26) / 140, 0, 1);
      const w = 6 + rnd() * 10, dpt = 6 + rnd() * 10, h = 6 + rnd() * 14 + far * (10 + rnd() * 70);
      ps.set(x, 0, z); q.setFromAxisAngle(up, (rnd() - 0.5) * 0.3); sc.set(w, h, dpt);
      m.compose(ps, q, sc); towers.setMatrixAt(placed++, m);
    }
    towers.count = placed;
    scene.add(towers);
  }

  // ---- street traffic: little head and tail lights moving along the grid
  const cars = [];
  const carMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.5, 2.2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), mobile ? 60 : 160);
  for (let i = 0; i < carMesh.count; i++) {
    const alongX = rnd() > 0.5, lane = (Math.floor(rnd() * 26) - 13) * 20 + (rnd() > 0.5 ? 1.5 : -1.5);
    cars.push({ alongX, lane: alongX ? lane : lane + 330, off: rnd() * 1000, speed: (12 + rnd() * 18) * (rnd() > 0.5 ? 1 : -1) });
    carMesh.setColorAt(i, new THREE.Color(rnd() > 0.5 ? '#fff3d6' : '#ff3b30'));
  }
  scene.add(carMesh);

  // ---- train: three carriages with lit windows
  const train = [];
  const bodyGeo = new RoundedBoxGeometry(3.2, 3, 9.4, 3, 0.7);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#eef0f4', metalness: 0.15, roughness: 0.45, emissive: '#8a90a8', emissiveIntensity: 0.32 });
  const winMat = new THREE.MeshBasicMaterial({ color: '#f0c27e' });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#ff6a2b' });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff6dc' });
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyGeo, bodyMat));
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.9, 8), winMat); win.position.y = 0.45; g.add(win);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.28, 9.2), stripeMat); stripe.position.y = -0.55; g.add(stripe);
    if (k === 0) {
      [-0.95, 0.95].forEach(x => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), lampMat); l.position.set(x, -0.6, 4.72); g.add(l); });
      const wind = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 0.1), new THREE.MeshBasicMaterial({ color: '#1a2140' })); wind.position.set(0, 0.55, 4.7); g.add(wind);
      const head = new THREE.PointLight('#ffe9c4', 14, 40, 1.6); head.position.set(0, -0.5, 13); g.add(head);
    }
    scene.add(g); train.push(g);
  }
  const CAR_GAP = 10 / LEN;

  // ---- stations: platform, canopy, sign, lamps and one light beam per skill
  function signTexture(st) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 300;
    const x = c.getContext('2d');
    x.fillStyle = '#f6f6f2'; x.beginPath(); x.roundRect(6, 6, 1012, 288, 26); x.fill();
    x.lineWidth = 10; x.strokeStyle = '#16181d'; x.stroke();
    x.lineWidth = 26; x.strokeStyle = '#ff6a2b'; x.beginPath(); x.arc(130, 150, 70, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#16181d'; x.fillRect(38, 132, 184, 36);
    let size = 100; x.font = `900 ${size}px Overpass, Arial, sans-serif`;
    while (x.measureText(st.name).width > 740 && size > 50) { size -= 4; x.font = `900 ${size}px Overpass, Arial, sans-serif`; }
    x.fillText(st.name, 250, 140);
    x.fillStyle = '#5b606a'; x.font = '500 40px "Overpass Mono", monospace'; x.fillText(st.sub, 252, 200);
    let px = 252;
    st.lines.slice(0, 6).forEach(id => { x.fillStyle = LINES[id].color; x.beginPath(); x.roundRect(px, 228, 92, 28, 14); x.fill(); px += 104; });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  const platMat = new THREE.MeshStandardMaterial({ color: '#b9b7c4', roughness: 0.7 });
  const edgeYellow = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2b2f45', roughness: 0.6, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#9fb4ff', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.25 });
  const lampBulb = new THREE.MeshBasicMaterial({ color: '#ffe6b8' });
  const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 90, 12, 1, true);
  const beams = [];
  STATIONS.forEach((st, i) => {
    const { p, t, s } = frameAt(U[i]);
    const g = new THREE.Group();
    g.position.copy(p).addScaledVector(s, 7.6);
    g.lookAt(g.position.clone().add(t));
    // local +x points back towards the track
    const plat = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.4, 30), platMat); plat.position.y = DECK + 0.1; g.add(plat);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 30), edgeYellow); edge.position.set(2.9, DECK + 0.83, 0); g.add(edge);
    [-11, 0, 11].forEach(z => { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, DECK - 0.6, 10), concrete); pl.position.set(0, (DECK - 0.6) / 2, z); g.add(pl); });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.35, 26), darkMat); roof.position.set(0.2, DECK + 7.6, 0); roof.rotation.z = -0.06; g.add(roof);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.4, 24), glassMat); glass.position.set(-3, DECK + 3.6, 0); g.add(glass);
    [-11, -3.7, 3.7, 11].forEach(z => { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6.8, 8), darkMat); post.position.set(-2.6, DECK + 4.2, z); g.add(post); });
    [-9, -3, 3, 9].forEach(z => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), lampBulb); b.position.set(1.2, DECK + 7.15, z); g.add(b); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 3), new THREE.MeshBasicMaterial({ map: signTexture(st), color: '#d8d8d8' }));
    sign.rotation.y = Math.PI / 2; sign.position.set(2.75, DECK + 5.7, -4); g.add(sign);
    const sign2 = sign.clone(); sign2.position.z = 9; g.add(sign2);
    const pl = new THREE.PointLight('#ffd6a0', mobile ? 18 : 24, 30, 1.6); pl.position.set(1.5, DECK + 6, 0); g.add(pl);
    st.lines.forEach((id, k) => {
      const m = new THREE.MeshBasicMaterial({ color: LINES[id].color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      const b = new THREE.Mesh(beamGeo, m);
      const n = st.lines.length;
      b.position.set(-8 - (k % 2) * 3, 45, (k - (n - 1) / 2) * (n > 4 ? 3.4 : 5));
      g.add(b); beams.push({ mesh: b, id, base: 0.55, phase: rnd() * 6 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 24), new THREE.MeshBasicMaterial({ color: LINES[id].color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(b.position.x, 0.2, b.position.z); g.add(ring);
    });
    scene.add(g);
    st.frame = { p, t, s };
  });

  // line list hover lights up that line's beams across the city
  let hl = null;
  lineList.querySelectorAll('li').forEach(li => {
    ['mouseenter', 'focus'].forEach(ev => li.addEventListener(ev, () => (hl = li.dataset.line)));
    ['mouseleave', 'blur'].forEach(ev => li.addEventListener(ev, () => (hl = null)));
  });

  // ---- post-processing: bloom for the lights
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), mobile ? 0.55 : 0.65, 0.5, 0.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---- camera rig
  const mouse = { x: 0, y: 0 };
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  let first = true;

  function placeTrain(u) {
    train.forEach((car, k) => {
      const uc = clamp(u - k * CAR_GAP, 0.001, 0.999);
      const p = curve.getPointAt(uc);
      const ahead = curve.getPointAt(clamp(uc + 0.002, 0, 1));
      car.position.set(p.x, DECK + 2.25, p.z);
      car.lookAt(ahead.x, DECK + 2.25, ahead.z);
    });
  }

  let shown = 0, lastT = performance.now();
  function frame(now) {
    const dt = Math.min(0.12, (now - lastT) / 1000); lastT = now;
    const t = now / 1000;
    const target = rideTarget(now) ?? scrollProgress();
    shown += (target - shown) * (ride ? 1 : 1 - Math.exp(-dt * 5));
    const p = clamp(shown, 0, LAST);
    updateHud(p);

    const s = Math.min(LAST - 1, Math.floor(p)), f = p - s;
    const u = lerp(U[s], U[s + 1], easeInOut(clamp(f, 0, 1)));
    placeTrain(u);

    // camera: chase while moving, side view of the platform when stopped
    const near = Math.round(p);
    const close = smooth(1 - clamp(Math.abs(p - near) / 0.42, 0, 1));
    const head = curve.getPointAt(u), tan = curve.getTangentAt(u), side = new THREE.Vector3().crossVectors(tan, up).normalize();
    const chasePos = tmpA.copy(head).addScaledVector(tan, -24).addScaledVector(side, -10).setY(DECK + 11);
    const chaseLook = tmpB.copy(head).addScaledVector(tan, 14).setY(DECK + 2);
    const st = STATIONS[near].frame;
    const wide = near === 0 || near === LAST;
    const sway = reduced ? 0 : Math.sin(t * 0.25) * (wide ? 6 : 2.5);
    const stPos = st.p.clone().addScaledVector(st.s, wide ? -34 : -21).addScaledVector(st.t, (wide ? -22 : -6) + sway).setY(DECK + (wide ? 12 : 8.5));
    const stLook = st.p.clone().addScaledVector(st.s, wide ? 4 : 4).addScaledVector(st.t, wide ? 4 : 1).setY(DECK + (wide ? 5.5 : 4.6));
    const wantPos = chasePos.lerp(stPos, close);
    const wantLook = chaseLook.lerp(stLook, close);
    wantPos.x += mouse.x * 3; wantPos.y += -mouse.y * 2;
    if (first) { camPos.copy(wantPos); camLook.copy(wantLook); first = false; }
    const k = 1 - Math.exp(-dt * 3.2);
    camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    camera.position.copy(camPos); camera.lookAt(camLook);

    // beams pulse; hovered line glows brighter everywhere
    beams.forEach(b => {
      const pulse = reduced ? 0 : Math.sin(t * 1.6 + b.phase) * 0.12;
      b.mesh.material.opacity = hl ? (b.id === hl ? 0.95 : 0.08) : b.base + pulse;
      b.mesh.scale.x = b.mesh.scale.z = hl === b.id ? 1.8 : 1;
    });
    // traffic
    {
      const m = new THREE.Matrix4(), tt = reduced ? 0 : t;
      cars.forEach((c, i) => {
        const d = ((c.off + tt * c.speed) % 1000 + 1000) % 1000 - 500;
        if (c.alongX) { m.makeRotationY(Math.PI / 2); m.setPosition(330 + d, 0.4, c.lane); }
        else { m.identity(); m.setPosition(c.lane, 0.4, d); }
        carMesh.setMatrixAt(i, m);
      });
      carMesh.instanceMatrix.needsUpdate = true;
    }

    composer.render();
    requestAnimationFrame(frame);
  }

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  });

  requestAnimationFrame(now => {
    frame(now);
    setTimeout(() => loader.classList.add('done'), 150);
  });
}
