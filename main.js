// Prakhar Chauhan · portfolio
// A 3D metro ride through a live city: lit by the visitor's own time and weather.
// Scrolling drives the train; every station is a role or project, and each
// platform's light beams are the skills used there. They switch on as you pass.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

document.documentElement.classList.add('js');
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
// Station signs carry the name only; the role and dates live on the card.
const STATIONS = [
  { id: 'hero', name: 'Departures', lines: [] },
  { id: 's-vit', name: 'VIT Vellore', lines: ['edu'] },
  { id: 's-krutanic', name: 'Krutanic', lines: ['ml'] },
  { id: 's-allrounder', name: 'Allrounder.ai', lines: ['writing'] },
  { id: 's-maticlane', name: 'Maticlane', lines: ['writing'] },
  { id: 's-edmo', name: 'Edmo', lines: ['backend', 'integrations', 'ai'] },
  { id: 's-agent', name: 'AI PM Agent', lines: ['ai'] },
  { id: 's-etl', name: 'ETL Pipeline', lines: ['data'] },
  { id: 's-skills', name: 'Skills Junction', lines: Object.keys(LINES) },
  { id: 'contact', name: 'Your Team', lines: ['tools'] },
];
const LAST = STATIONS.length - 1;

/* the line itself, shared by the 3D scene and the route map */
const CURVE = new THREE.CatmullRomCurve3([
  [-60, 0], [10, -6], [80, 6], [150, -16], [215, 2], [280, 24], [345, 12], [410, -18], [470, -30], [535, -10], [600, 18], [665, 26], [735, 8], [800, 0], [860, -4],
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const LEN = CURVE.getLength();
const U = STATIONS.map((_, i) => 0.07 + (i / LAST) * 0.86);
const uAt = p => { const s = Math.min(LAST - 1, Math.floor(p)), f = p - s; return lerp(U[s], U[s + 1], easeInOut(clamp(f, 0, 1))); };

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

/* =========================================================
   Route map: the real shape of the line, drawn small
   ========================================================= */
const sections = STATIONS.map(s => document.getElementById(s.id));
const route = document.getElementById('route');
route.innerHTML = '<svg aria-hidden="true"><path class="rail"/><path class="done" pathLength="1"/></svg>';
const svg = route.querySelector('svg'), railPath = svg.querySelector('.rail'), donePath = svg.querySelector('.done');
const rDots = STATIONS.map((s, i) => {
  const a = document.createElement('a');
  a.href = '#' + s.id; a.innerHTML = `<span>${s.name}</span>`; a.setAttribute('aria-label', s.name);
  a.addEventListener('click', e => { e.preventDefault(); goTo(i); });
  route.appendChild(a); return a;
});
const rTrain = document.createElement('span'); rTrain.className = 'tr'; route.appendChild(rTrain);
let mapAt = () => [0, 0];
function layoutMap() {
  const W = route.clientWidth, H = route.clientHeight, pad = 22;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const x0 = CURVE.getPointAt(U[0]).x, x1 = CURVE.getPointAt(U[LAST]).x;
  mapAt = u => { const q = CURVE.getPointAt(u); return [pad + (q.x - x0) / (x1 - x0) * (W - 2 * pad), clamp(H / 2 + (q.z / 30) * (H / 2 - 12), 8, H - 8)]; };
  let d = '';
  for (let i = 0; i <= 140; i++) { const [x, y] = mapAt(lerp(U[0], U[LAST], i / 140)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
  railPath.setAttribute('d', d); donePath.setAttribute('d', d);
  rDots.forEach((a, i) => { const [x, y] = mapAt(U[i]); a.style.left = x + 'px'; a.style.top = y + 'px'; });
}
layoutMap();
addEventListener('resize', layoutMap);

/* ---- driver's cab: a button or the C key puts you in the front seat ---- */
const cabBtn = document.getElementById('cabBtn');
const cabLabel = document.getElementById('cabLabel'), cabNext = document.getElementById('cabNext'), cabDoors = document.getElementById('cabDoors');
const gNeedle = document.getElementById('gNeedle'), gNum = document.getElementById('gNum'), gFill = document.getElementById('gFill');
{
  const g = document.getElementById('gTicks');
  for (let i = 0; i <= 6; i++) {
    const a = (-120 + i * 40) * Math.PI / 180, l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('class', 'g-tick');
    l.setAttribute('x1', 70 + Math.sin(a) * 38); l.setAttribute('y1', 64 - Math.cos(a) * 38);
    l.setAttribute('x2', 70 + Math.sin(a) * 44); l.setAttribute('y2', 64 - Math.cos(a) * 44);
    g.appendChild(l);
  }
}
let cabOn = false;
function setCab(on) {
  cabOn = on;
  cabBtn.setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('cab-on', on);
}
cabBtn.addEventListener('click', () => setCab(!cabOn));
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.key === 'c' || e.key === 'C') setCab(!cabOn);
});
let lastDash = -1, doorsShown = false;
function updateDash(kmh, doorsOpen) {
  if (!cabOn) return;
  const k = Math.round(kmh);
  if (k !== lastDash) {
    lastDash = k;
    gNeedle.setAttribute('transform', `rotate(${(-120 + (k / 120) * 240).toFixed(1)} 70 64)`);
    gNum.textContent = k;
    gFill.style.strokeDasharray = `${(k / 120).toFixed(3)} 1`;
  }
  if (doorsOpen !== doorsShown) {
    doorsShown = doorsOpen;
    cabDoors.classList.toggle('open', doorsOpen);
    cabDoors.lastElementChild.textContent = doorsOpen ? 'Doors open' : 'Doors closed';
  }
}

const bLabel = document.getElementById('bLabel'), bNext = document.getElementById('bNext'), bSpeed = document.getElementById('bSpeed');

/* =========================================================
   Scroll -> journey progress (0 .. LAST), with a dwell at each stop
   ========================================================= */
function anchorOf(sec) { const r = sec.getBoundingClientRect(); return r.top + Math.min(r.height / 2, innerHeight * 0.45); }
function scrollProgress() {
  const mid = innerHeight * 0.5;
  const anchors = sections.map(anchorOf);
  if (mid <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    if (mid < anchors[i + 1]) {
      const f = (mid - anchors[i]) / (anchors[i + 1] - anchors[i]);
      return i + smooth(clamp((f - 0.18) / 0.64, 0, 1));
    }
  }
  return LAST;
}
function goTo(i, instant) {
  i = clamp(i, 0, LAST);
  window.scrollTo({ top: Math.max(0, scrollY + anchorOf(sections[i]) - innerHeight / 2), behavior: instant || reduced ? 'auto' : 'smooth' });
}
let currentP = 0;
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); stopRide(); goTo(Math.round(currentP) + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); stopRide(); goTo(Math.round(currentP) - 1); }
});

let lastNear = -1, lastKmh = -1;
function updateHud(p, u, kmh) {
  const near = Math.round(p);
  if (near !== lastNear) {
    lastNear = near;
    bLabel.textContent = near < LAST ? 'Next stop' : 'End of';
    bNext.textContent = near < LAST ? STATIONS[near + 1].name : 'the line';
    cabLabel.textContent = near < LAST ? 'Next stop' : 'Terminus';
    cabNext.textContent = near < LAST ? STATIONS[near + 1].name : 'End of the line';
    bNext.classList.remove('flip'); void bNext.offsetWidth; bNext.classList.add('flip');
    rDots.forEach((d, i) => d.classList.toggle('on', i <= near));
    sections.forEach((s, i) => s.classList.toggle('here', i === near));
    document.body.classList.toggle('at-hero', near === 0);
  }
  const f = clamp((u - U[0]) / (U[LAST] - U[0]), 0, 1);
  donePath.style.strokeDasharray = `${f.toFixed(4)} 1`;
  const [x, y] = mapAt(u);
  rTrain.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  const k = Math.round(kmh);
  if (k !== lastKmh) { lastKmh = k; bSpeed.textContent = k; }
}

/* ---- express ride: stops at every station, doors and all ---- */
const rideBtn = document.getElementById('rideBtn');
const toast = document.getElementById('toast');
const MOVE = 1.8, DWELL = 1.3, SEG = MOVE + DWELL;
let ride = null;
rideBtn.addEventListener('click', () => {
  if (ride) return;
  ride = { t0: performance.now(), seg: 0 };
  rideBtn.disabled = true; toast.textContent = '';
});
function stopRide() { if (ride) { ride = null; rideBtn.disabled = false; } }
['wheel', 'touchstart'].forEach(ev => addEventListener(ev, stopRide, { passive: true }));
function rideTarget(now) {
  if (!ride) return null;
  if (reduced) { stopRide(); goTo(LAST, true); toast.textContent = 'Arrived at the terminus: your team.'; return LAST; }
  const k = (now - ride.t0) / 1000;
  const seg = Math.floor(k / SEG), local = k - seg * SEG;
  const p = Math.min(LAST, seg + clamp(local / MOVE, 0, 1));
  const arrived = local >= MOVE ? seg + 1 : seg;
  if (arrived !== ride.seg) { ride.seg = arrived; goTo(arrived); }
  if (p >= LAST && local >= MOVE + 0.2) { stopRide(); toast.textContent = 'Arrived at the terminus: your team.'; }
  return p;
}

/* =========================================================
   Sound: a soft traction hum that follows speed, and a chime at each stop
   ========================================================= */
const sndBtn = document.getElementById('sndBtn');
let audio = null, soundOn = false;
function makeAudio() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const hum = ctx.createGain(); hum.gain.value = 0;
  const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 46;
  const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 92;
  o1.connect(lp); o2.connect(lp); lp.connect(hum); hum.connect(master); o1.start(); o2.start();
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 170; nf.Q.value = 0.8;
  const rumble = ctx.createGain(); rumble.gain.value = 0;
  noise.connect(nf); nf.connect(rumble); rumble.connect(master); noise.start();
  const noise2 = ctx.createBufferSource(); noise2.buffer = buf; noise2.loop = true;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
  const rainG = ctx.createGain(); rainG.gain.value = 0;
  noise2.connect(hp); hp.connect(rainG); rainG.connect(master); noise2.start(0, 0.37);
  return { ctx, master, hum, rumble, o1, o2, rainG, buf };
}
function chime() {
  if (!audio || !soundOn) return;
  const { ctx, master } = audio, t = ctx.currentTime;
  [[659.25, 0], [523.25, 0.32]].forEach(([f, dt]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.32, t + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 1.4);
    o.connect(g); g.connect(master); o.start(t + dt); o.stop(t + dt + 1.5);
  });
}
function thunder() {
  if (!audio || !soundOn) return;
  const { ctx, master, buf } = audio, t = ctx.currentTime + 0.4 + Math.random() * 1.2;
  const s = ctx.createBufferSource(); s.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.9, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 3);
}
sndBtn.addEventListener('click', () => {
  if (!audio) audio = makeAudio();
  soundOn = !soundOn;
  sndBtn.setAttribute('aria-pressed', String(soundOn));
  audio.ctx.resume();
  audio.master.gain.setTargetAtTime(soundOn ? 0.55 : 0, audio.ctx.currentTime, 0.15);
});
function soundFrame(speedN) {
  if (!audio || !soundOn) return;
  const t = audio.ctx.currentTime;
  audio.hum.gain.setTargetAtTime(0.04 + speedN * 0.22, t, 0.1);
  audio.rumble.gain.setTargetAtTime(speedN * 0.32, t, 0.1);
  audio.o1.frequency.setTargetAtTime(40 + speedN * 34, t, 0.1);
  audio.o2.frequency.setTargetAtTime(80 + speedN * 68, t, 0.1);
  audio.rainG.gain.setTargetAtTime(live.weather.rain * 0.06, t, 0.3);
}

/* =========================================================
   Live city: the visitor's own time and weather, and my GitHub commits as trains
   (URL overrides for previews: ?hour=21, ?weather=rain|storm|snow|fog|cloudy|clear, ?gh=off)
   ========================================================= */
const QS = new URLSearchParams(location.search);
const live = {
  hourOverride: QS.has('hour') ? clamp(parseFloat(QS.get('hour')) || 0, 0, 23.99) : null,
  preview: 0,
  weather: { kind: 'clear', label: '', temp: null, city: '', cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0 },
  commits: [], trainCount: 0,
};
let onWeather = () => {}, onCommits = () => {};
const PREVIEWS = [null, ['night', 23], ['dawn', 6.6], ['day', 13], ['dusk', 18.6]];
function hourNow() {
  if (live.preview) return PREVIEWS[live.preview][1];
  if (live.hourOverride !== null) return live.hourOverride;
  const d = new Date(); return d.getHours() + d.getMinutes() / 60;
}
const WEATHER_NAMES = { clear: 'Clear', partly: 'Partly cloudy', cloudy: 'Overcast', fog: 'Foggy', drizzle: 'Drizzle', rain: 'Rain', snow: 'Snow', storm: 'Thunderstorm' };
function wmo(c) {
  if (c === 0) return ['clear', 'Clear'];
  if (c <= 2) return ['partly', 'Partly cloudy'];
  if (c === 3) return ['cloudy', 'Overcast'];
  if (c === 45 || c === 48) return ['fog', 'Foggy'];
  if (c >= 51 && c <= 57) return ['drizzle', 'Drizzle'];
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ['rain', c === 65 || c === 82 ? 'Heavy rain' : 'Rain'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['snow', 'Snow'];
  if (c >= 95) return ['storm', 'Thunderstorm'];
  return ['cloudy', 'Cloudy'];
}
function applyWeather(kind, label, temp, city) {
  const w = live.weather;
  Object.assign(w, { kind, label, temp, city, cloud: 0, rain: 0, snow: 0, fog: 0, storm: 0 });
  if (kind === 'partly') w.cloud = 0.35;
  if (kind === 'cloudy') w.cloud = 0.8;
  if (kind === 'fog') { w.cloud = 0.7; w.fog = 1; }
  if (kind === 'drizzle') { w.cloud = 0.75; w.rain = 0.35; }
  if (kind === 'rain') { w.cloud = 0.85; w.rain = label === 'Heavy rain' ? 1 : 0.7; }
  if (kind === 'snow') { w.cloud = 0.8; w.snow = 1; }
  if (kind === 'storm') { w.cloud = 0.95; w.rain = 1; w.storm = 1; }
  renderLive(); onWeather();
}
function timedFetch(url, ms = 5000) {
  const c = new AbortController(), id = setTimeout(() => c.abort(), ms);
  return fetch(url, { signal: c.signal }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(() => clearTimeout(id));
}
const cache = {
  get(k) { try { const v = JSON.parse(sessionStorage.getItem(k)); return v && Date.now() - v.t < 30 * 60e3 ? v.d : null; } catch (e) { return null; } },
  set(k, d) { try { sessionStorage.setItem(k, JSON.stringify({ t: Date.now(), d })); } catch (e) {} },
};
async function loadWeather() {
  const forced = QS.get('weather');
  if (forced) { const k = WEATHER_NAMES[forced] ? forced : 'clear'; applyWeather(k, WEATHER_NAMES[k], null, ''); return; }
  let d = cache.get('pc-weather');
  if (!d) {
    try {
      // city-level location from the visitor's IP, then the current weather there
      const geo = await timedFetch('https://get.geojs.io/v1/ip/geo.json');
      const lat = parseFloat(geo.latitude), lon = parseFloat(geo.longitude);
      if (!isFinite(lat) || !isFinite(lon)) return;
      const wx = await timedFetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=weather_code,temperature_2m`);
      d = { code: wx.current.weather_code, temp: Math.round(wx.current.temperature_2m), city: geo.city || '' };
      cache.set('pc-weather', d);
    } catch (e) { return; }
  }
  const [kind, label] = wmo(d.code);
  applyWeather(kind, label, d.temp, d.city);
}
async function loadCommits() {
  if (QS.get('gh') === 'off') return;
  let list = cache.get('pc-commits');
  if (!list) {
    try {
      const ev = await timedFetch('https://api.github.com/users/Prakhargit862/events/public?per_page=100');
      list = [];
      (Array.isArray(ev) ? ev : []).forEach(e => {
        if (e.type !== 'PushEvent') return;
        const repo = (e.repo && e.repo.name || '').split('/')[1] || 'repo';
        const cs = (e.payload && e.payload.commits) || [];
        if (cs.length) cs.forEach(c => list.push({ repo, msg: (c.message || '').split('\n')[0].slice(0, 90), at: e.created_at }));
        else list.push({ repo, msg: 'Pushed to ' + ((e.payload && e.payload.ref) || 'main').replace('refs/heads/', ''), at: e.created_at });
      });
      list = list.slice(0, 40);
      cache.set('pc-commits', list);
    } catch (e) { return; }
  }
  live.commits = list;
  const recent = list.filter(c => Date.now() - Date.parse(c.at) < 14 * 864e5).length;
  live.trainCount = list.length ? Math.min(8, Math.max(1, recent || Math.min(3, list.length))) : 0;
  renderLive(); onCommits();
}
const liveTime = document.getElementById('liveTime'), liveGh = document.getElementById('liveGh');
const fmtHour = h => String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
function ago(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 3600) return Math.max(1, Math.round(s / 60)) + 'm ago';
  if (s < 86400) return Math.round(s / 3600) + 'h ago';
  return Math.round(s / 86400) + 'd ago';
}
function renderLive() {
  const w = live.weather, parts = [];
  parts.push(live.preview ? 'Showing ' + PREVIEWS[live.preview][0] : 'Your time ' + fmtHour(hourNow()));
  if (!live.preview && w.city) parts.push(w.city);
  if (w.label) parts.push(w.label + (w.temp !== null ? ', ' + w.temp + '°' : ''));
  liveTime.lastElementChild.textContent = parts.join(' · ');
  if (live.trainCount) {
    liveGh.hidden = false;
    liveGh.lastElementChild.textContent = `${live.trainCount} commit train${live.trainCount > 1 ? 's' : ''} · latest in ${live.commits[0].repo}, ${ago(live.commits[0].at)}`;
    liveGh.title = 'Latest commit: ' + live.commits[0].msg;
  }
}
liveTime.addEventListener('click', () => { live.preview = (live.preview + 1) % PREVIEWS.length; renderLive(); });
setInterval(renderLive, 30e3);
renderLive(); loadWeather(); loadCommits();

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
  const tick = () => { const p = rideTarget(performance.now()) ?? scrollProgress(); currentP = p; updateHud(p, uAt(p), 0); requestAnimationFrame(tick); };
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
  const baseFog = mobile ? 0.0062 : 0.0052;
  scene.fog = new THREE.FogExp2(0x2c2546, baseFog);
  const baseFov = mobile ? 62 : 48;
  const camera = new THREE.PerspectiveCamera(baseFov, innerWidth / innerHeight, 0.5, 2600);
  const up = new THREE.Vector3(0, 1, 0);
  const DECK = 7;

  // ---- sky, sun and stars; the journey runs dusk -> night -> dawn
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 vP; void main(){ float h = vP.y; vec3 c = mix(low, mid, smoothstep(-0.02, 0.22, h)); c = mix(c, top, smoothstep(0.18, 0.75, h)); gl_FragColor = vec4(c,1.0); }',
  }));
  scene.add(sky);
  const sunMat = new THREE.MeshBasicMaterial({ color: '#ffc58a', fog: false });
  const sun = new THREE.Mesh(new THREE.CircleGeometry(70, 48), sunMat);
  sun.position.set(1700, 70, 120); sun.lookAt(0, 70, 0); scene.add(sun);
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.6 });
  {
    const n = mobile ? 350 : 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = rnd() * Math.PI * 2, ph = 0.2 + rnd() * 1.2, r = 1400;
      pos.set([Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r, Math.sin(th) * Math.cos(ph) * r], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, starMat));
  }
  const hemi = new THREE.HemisphereLight('#7d7fd6', '#2a1f2e', 1.1); scene.add(hemi);
  const sunLight = new THREE.DirectionalLight('#ffb48a', 1.6); sunLight.position.set(400, 120, 60); scene.add(sunLight);
  const C = c => new THREE.Color(c);
  const PHASES = [
    { top: C('#0d1230'), mid: C('#4a2f6e'), low: C('#ff8a5b'), fog: C('#2c2546'), sunC: C('#ffb48a'), disc: C('#ffc58a'), hemi: 1.1, sunI: 1.6, win: 0.8, stars: 0.5, sunY: 70 },
    { top: C('#03040f'), mid: C('#110e2e'), low: C('#2a1e4c'), fog: C('#141331'), sunC: C('#8c96ff'), disc: C('#ffc58a'), hemi: 0.72, sunI: 0.45, win: 1.25, stars: 1, sunY: -300 },
    { top: C('#1f2e68'), mid: C('#8a70a8'), low: C('#ffc28c'), fog: C('#4b3d60'), sunC: C('#ffd3aa'), disc: C('#ffe2b8'), hemi: 1.3, sunI: 1.9, win: 0.4, stars: 0.12, sunY: 110 },
  ];
  const tmpC = new THREE.Color();
  // the sky follows the visitor's own clock: night, dawn, day and dusk keyframes
  const SKY = {
    dusk: PHASES[0], night: PHASES[1], dawn: PHASES[2],
    day: { top: C('#2f6fc4'), mid: C('#86b8e6'), low: C('#d9e9f5'), fog: C('#9fb6cf'), sunC: C('#fff1dc'), disc: C('#fff8ea'), hemi: 1.7, sunI: 2.4, win: 0.12, stars: 0, sunY: 300 },
  };
  const TOD = [[0, 'night'], [5, 'night'], [6.5, 'dawn'], [8.5, 'day'], [16.5, 'day'], [18.6, 'dusk'], [20.2, 'night'], [24, 'night']];
  const LIGHT = { night: 0, dawn: 0.5, dusk: 0.5, day: 1 };
  const grayDay = C('#6b7385'), grayNight = C('#191b25'), flashC = C('#d9deff');
  const towerNight = C('#232842'), towerDay = C('#5d6782'), groundNight = C('#15162a'), groundDay = C('#3b4054');
  let bolt = 0, nextBolt = 3;

  // ---- ground and street grid
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: '#15162a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const grid = new THREE.GridHelper(2000, 100, '#ff9c5a', '#ff9c5a');
  grid.material.transparent = true; grid.material.opacity = 0.09; grid.position.set(330, 0.05, 0); scene.add(grid);

  // ---- the track
  const SAMP = 1100;
  const samples = [], sides = [];
  for (let i = 0; i <= SAMP; i++) {
    const u = i / SAMP;
    const p = CURVE.getPointAt(u), t = CURVE.getTangentAt(u);
    samples.push(p); sides.push(new THREE.Vector3().crossVectors(t, up).normalize());
  }
  // a beam that follows the curve: offset sideways, width, height, top height
  function beam(off, w, h, yTop, i0 = 0, i1 = SAMP) {
    const pos = [], idx = [];
    const corners = (i) => {
      const c = samples[i], s = sides[i];
      const tl = c.clone().addScaledVector(s, off - w / 2).setY(yTop);
      const tr = c.clone().addScaledVector(s, off + w / 2).setY(yTop);
      return [tl, tr, tl.clone().setY(yTop - h), tr.clone().setY(yTop - h)];
    };
    [[0, 1], [1, 3], [3, 2], [2, 0]].forEach(([a, b]) => {
      const base = pos.length / 3;
      for (let i = i0; i <= i1; i++) {
        const cs = corners(i);
        pos.push(cs[a].x, cs[a].y, cs[a].z, cs[b].x, cs[b].y, cs[b].z);
        if (i < i1) { const k = base + (i - i0) * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const concrete = new THREE.MeshStandardMaterial({ color: '#8a8aa0', roughness: 0.85, side: THREE.DoubleSide });
  const steel = new THREE.MeshStandardMaterial({ color: '#d6d8e0', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#3a3f55', metalness: 0.6, roughness: 0.5 });
  scene.add(new THREE.Mesh(beam(0, 6.6, 1.3, DECK), concrete));
  scene.add(new THREE.Mesh(beam(-1.25, 0.28, 0.32, DECK + 0.32), steel));
  scene.add(new THREE.Mesh(beam(1.25, 0.28, 0.32, DECK + 0.32), steel));
  const edgeMat = new THREE.MeshBasicMaterial({ color: '#ffb36b' });
  scene.add(new THREE.Mesh(beam(-3.35, 0.14, 0.14, DECK + 0.05), edgeMat));
  scene.add(new THREE.Mesh(beam(3.35, 0.14, 0.14, DECK + 0.05), edgeMat));
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = new THREE.Vector3(1, 1, 1), p4 = new THREE.Vector3();
  {
    const n = Math.floor(LEN / 14);
    const pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 1.05, DECK - 1.3, 10), concrete, n);
    for (let i = 0; i < n; i++) {
      const p = CURVE.getPointAt((i + 0.5) / n);
      m4.makeTranslation(p.x, (DECK - 1.3) / 2, p.z); pillars.setMatrixAt(i, m4);
    }
    scene.add(pillars);
  }
  // overhead line: masts, arms, droppers and the contact wire
  const WIRE_Y = DECK + 6.33;
  const inStation = u => U.some(us => Math.abs(u - us) * LEN < 27);
  {
    let start = -1;
    for (let i = 0; i <= SAMP; i++) {
      const open = !inStation(i / SAMP);
      if (open && start < 0) start = i;
      if ((!open || i === SAMP) && start >= 0) { const end = open ? i : i - 1; if (end > start) scene.add(new THREE.Mesh(beam(0, 0.06, 0.06, WIRE_Y, start, end), ironMat)); start = -1; }
    }
  }
  {
    const n = Math.floor(LEN / 24);
    const masts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.17, 7.4, 8), ironMat, n);
    const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(4.3, 0.14, 0.14), ironMat, n);
    const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), ironMat, n);
    let mi = 0;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.25) / n;
      if (inStation(u)) continue;
      const p = CURVE.getPointAt(u), t = CURVE.getTangentAt(u), s = new THREE.Vector3().crossVectors(t, up).normalize();
      q4.setFromAxisAngle(up, Math.atan2(-s.z, s.x));
      p4.copy(p).addScaledVector(s, -3.7).setY(DECK + 3.7); m4.compose(p4, q4, s4); masts.setMatrixAt(mi, m4);
      p4.copy(p).addScaledVector(s, -1.6).setY(DECK + 6.95); m4.compose(p4, q4, s4); arms.setMatrixAt(mi, m4);
      p4.copy(p).setY(WIRE_Y + 0.31); m4.compose(p4, q4, s4); drops.setMatrixAt(mi, m4);
      mi++;
    }
    masts.count = arms.count = drops.count = mi;
    scene.add(masts, arms, drops);
  }

  const frameAt = u => {
    const p = CURVE.getPointAt(u), t = CURVE.getTangentAt(u);
    return { p, t, s: new THREE.Vector3().crossVectors(t, up).normalize() };
  };

  // ---- the GitHub line: a glowing loop above the rooftops; each recent commit is a green train on it
  const GH_Y = 24;
  const ghCurve = new THREE.CatmullRomCurve3([
    [-100, 72], [60, 64], [220, 78], [380, 64], [540, 80], [700, 66], [880, 74], [950, 115], [880, 160], [700, 168], [540, 152], [380, 168], [220, 154], [60, 168], [-100, 158], [-160, 115],
  ].map(([x, z]) => new THREE.Vector3(x, GH_Y, z)), true, 'centripetal');
  const ghSamples = ghCurve.getSpacedPoints(320);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(ghCurve, 640, 0.42, 8, true), new THREE.MeshBasicMaterial({ color: '#46e07a' })));
  {
    const n = Math.floor(ghCurve.getLength() / 30);
    const pyl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.7, GH_Y, 8), ironMat, n);
    for (let i = 0; i < n; i++) { const p = ghCurve.getPointAt(i / n); m4.makeTranslation(p.x, GH_Y / 2, p.z); pyl.setMatrixAt(i, m4); }
    scene.add(pyl);
  }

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
  const towerMat = new THREE.MeshStandardMaterial({ color: '#232842', roughness: 0.8, emissive: '#ffd59a', emissiveIntensity: 0.8, emissiveMap: windowTexture() });
  {
    const trackPts = []; for (let i = 0; i <= 260; i++) trackPts.push(CURVE.getPointAt(i / 260));
    const stationPts = U.map(u => CURVE.getPointAt(u));
    const count = mobile ? 380 : 900;
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const towers = new THREE.InstancedMesh(geo, towerMat, count);
    let placed = 0, tries = 0;
    while (placed < count && tries < count * 20) {
      tries++;
      const x = -140 + rnd() * 1100, z = -260 + rnd() * 520;
      let dmin = Infinity;
      for (const tp of trackPts) { const dd = (tp.x - x) ** 2 + (tp.z - z) ** 2; if (dd < dmin) dmin = dd; }
      dmin = Math.sqrt(dmin);
      if (dmin < 26) continue;
      if (stationPts.some(sp => Math.hypot(sp.x - x, sp.z - z) < 40)) continue;
      if (ghSamples.some(gp => (gp.x - x) ** 2 + (gp.z - z) ** 2 < 196)) continue;
      const far = clamp((dmin - 26) / 140, 0, 1);
      const w = 6 + rnd() * 10, dpt = 6 + rnd() * 10;
      let h = 6 + rnd() * 14 + far * (10 + rnd() * 70);
      if (z > 0 && z < 60) h = Math.min(h, GH_Y - 7); // keep the view to the GitHub line clear
      p4.set(x, 0, z); q4.setFromAxisAngle(up, (rnd() - 0.5) * 0.3);
      m4.compose(p4, q4, new THREE.Vector3(w, h, dpt)); towers.setMatrixAt(placed++, m4);
    }
    towers.count = placed;
    scene.add(towers);
  }

  // ---- street traffic
  const cars = [];
  const carMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.5, 2.2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), mobile ? 60 : 160);
  for (let i = 0; i < carMesh.count; i++) {
    const alongX = rnd() > 0.5, lane = (Math.floor(rnd() * 26) - 13) * 20 + (rnd() > 0.5 ? 1.5 : -1.5);
    cars.push({ alongX, lane: alongX ? lane : lane + 330, off: rnd() * 1000, speed: (12 + rnd() * 18) * (rnd() > 0.5 ? 1 : -1) });
    carMesh.setColorAt(i, new THREE.Color(rnd() > 0.5 ? '#fff3d6' : '#ff3b30'));
  }
  scene.add(carMesh);

  const dot = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  // ---- light motes along the line: they only show while the train is moving
  const moteMat = new THREE.PointsMaterial({ map: dot, color: '#ffe1b0', size: 0.5, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  {
    const n = mobile ? 1100 : 2600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rnd(), p = CURVE.getPointAt(u), t = CURVE.getTangentAt(u), s = new THREE.Vector3().crossVectors(t, up).normalize();
      p.addScaledVector(s, (rnd() - 0.5) * 48).addScaledVector(t, (rnd() - 0.5) * 4);
      pos.set([p.x, DECK - 4 + rnd() * 20, p.z], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, moteMat));
  }

  // ---- train: three carriages, sliding doors, a pantograph on the wire
  const train = [], doors = [], sparks = [], pantos = [];
  const bodyGeo = new RoundedBoxGeometry(3.2, 3, 9.4, 3, 0.7);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#eef0f4', metalness: 0.15, roughness: 0.45, emissive: '#8a90a8', emissiveIntensity: 0.32 });
  const winMat = new THREE.MeshBasicMaterial({ color: '#f0c27e' });
  const insideMat = new THREE.MeshBasicMaterial({ color: '#ffe0aa', side: THREE.DoubleSide });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#ff6a2b' });
  const lampMat = new THREE.MeshBasicMaterial({ color: '#fff6dc' });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#dde1ea', metalness: 0.15, roughness: 0.45, emissive: '#8a90a8', emissiveIntensity: 0.3 });
  const doorGeo = new THREE.BoxGeometry(0.06, 1.9, 0.7);
  const gapGeo = new THREE.PlaneGeometry(1.4, 1.9);
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#cfe6ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let k = 0; k < 3; k++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyGeo, bodyMat));
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.9, 8), winMat); win.position.y = 0.45; g.add(win);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.28, 9.2), stripeMat); stripe.position.y = -0.55; g.add(stripe);
    [-1, 1].forEach(sd => [-2.6, 2.6].forEach(dz => {
      const gap = new THREE.Mesh(gapGeo, insideMat); gap.position.set(sd * 1.645, -0.05, dz); gap.rotation.y = Math.PI / 2; g.add(gap);
      [-1, 1].forEach(dir => {
        const pnl = new THREE.Mesh(doorGeo, doorMat); pnl.position.set(sd * 1.68, -0.05, dz + dir * 0.35); g.add(pnl);
        doors.push({ m: pnl, z: dz, dir });
      });
    }));
    if (k === 0) {
      [-0.95, 0.95].forEach(x => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), lampMat); l.position.set(x, -0.6, 4.72); g.add(l); });
      const wind = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 0.1), new THREE.MeshBasicMaterial({ color: '#1a2140' })); wind.position.set(0, 0.55, 4.7); g.add(wind);
      const head = new THREE.PointLight('#ffe9c4', 14, 40, 1.6); head.position.set(0, -0.5, 13); g.add(head);
    }
    if (k !== 1) {
      // pantograph: hinged at the roof, raised to the wire between stations, folded at the platform
      const panto = new THREE.Group(); panto.position.set(0, 1.45, -0.45); g.add(panto);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.75, 0.1), ironMat); arm.position.set(0, 1.3, 0.47); arm.rotation.x = 0.36; panto.add(arm);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.14), ironMat); shoe.position.set(0, 2.59, 0.93); panto.add(shoe);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), sparkMat); spark.position.set((rnd() - 0.5) * 0.6, 2.65, 0.93); panto.add(spark);
      sparks.push(spark); pantos.push(panto);
    }
    scene.add(g); train.push(g);
  }
  const CAR_GAP = 10 / LEN;

  // ---- stations: platform, canopy, one sign, passengers, and a light beam per skill
  function signTexture(st) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 260;
    const x = c.getContext('2d');
    x.fillStyle = '#f6f6f2'; x.beginPath(); x.roundRect(6, 6, 1012, 248, 26); x.fill();
    x.lineWidth = 10; x.strokeStyle = '#16181d'; x.stroke();
    x.lineWidth = 24; x.strokeStyle = '#ff6a2b'; x.beginPath(); x.arc(128, 130, 64, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#16181d'; x.fillRect(42, 113, 172, 34);
    let size = 108; x.font = `900 ${size}px Overpass, Arial, sans-serif`;
    while (x.measureText(st.name).width > 730 && size > 50) { size -= 4; x.font = `900 ${size}px Overpass, Arial, sans-serif`; }
    x.textBaseline = 'middle';
    x.fillText(st.name, 244, st.lines.length ? 116 : 134);
    let px = 248;
    st.lines.slice(0, 8).forEach(id => { x.fillStyle = LINES[id].color; x.beginPath(); x.roundRect(px, 188, 76, 24, 12); x.fill(); px += 86; });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  const platMat = new THREE.MeshStandardMaterial({ color: '#b9b7c4', roughness: 0.7 });
  const edgeYellow = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#2b2f45', roughness: 0.6, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#9fb4ff', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.25 });
  const lampBulb = new THREE.MeshBasicMaterial({ color: '#ffe6b8' });
  const beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 90, 12, 1, true); beamGeo.translate(0, 45, 0);
  const waveGeo = new THREE.RingGeometry(0.92, 1, 72);
  const beams = [], waves = [];
  const perSt = 7;
  const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.3, 1.25, 8), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }), STATIONS.length * perSt);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.21, 10, 8), new THREE.MeshStandardMaterial({ color: '#d9b08c', roughness: 0.8 }), STATIONS.length * perSt);
  const coat = ['#2f3a5c', '#5c2f3f', '#3f5c4a', '#5c4f2f', '#46375e', '#2f525c', '#6a6f80'];
  let pi = 0;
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
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 2.6), new THREE.MeshBasicMaterial({ map: signTexture(st), color: '#d8d8d8' }));
    sign.rotation.y = Math.PI / 2; sign.position.set(2.75, DECK + 5.8, 2.5); g.add(sign);
    const pl = new THREE.PointLight('#ffd6a0', mobile ? 18 : 24, 30, 1.6); pl.position.set(1.5, DECK + 6, 0); g.add(pl);
    const stBeams = [];
    st.lines.forEach((id, k) => {
      const m = new THREE.MeshBasicMaterial({ color: LINES[id].color, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false });
      const b = new THREE.Mesh(beamGeo, m);
      const n = st.lines.length;
      b.position.set(-8 - (k % 2) * 3, 0, (k - (n - 1) / 2) * (n > 4 ? 3.4 : 5));
      g.add(b); const rec = { mesh: b, id, phase: rnd() * 6 }; beams.push(rec); stBeams.push(rec);
      const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.6, 24), new THREE.MeshBasicMaterial({ color: LINES[id].color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(b.position.x, 0.2, b.position.z); g.add(ring);
    });
    // a shockwave ring that sweeps across the streets when the train pulls in
    const wave = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: st.lines.length ? LINES[st.lines[0]].color : '#ffb547', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    wave.rotation.x = -Math.PI / 2; wave.position.copy(g.position).setY(0.35); wave.visible = false; scene.add(wave);
    waves.push({ mesh: wave, t0: -99 });
    scene.add(g);
    g.updateMatrixWorld();
    for (let k = 0; k < perSt; k++) {
      const v = new THREE.Vector3(-2 + rnd() * 3.6, DECK + 1.43, -12 + rnd() * 24).applyMatrix4(g.matrixWorld);
      const hgt = 0.9 + rnd() * 0.2;
      m4.compose(v, q4.identity(), s4.set(1, hgt, 1)); bodies.setMatrixAt(pi, m4);
      m4.compose(v.clone().setY(DECK + 0.8 + 1.25 * hgt + 0.25), q4, s4.set(1, 1, 1)); heads.setMatrixAt(pi, m4);
      bodies.setColorAt(pi, new THREE.Color(coat[Math.floor(rnd() * coat.length)]));
      pi++;
    }
    st.frame = { p, t, s };
    st.beams = stBeams; st.lit = 0; st.flash = 0;
  });
  scene.add(bodies, heads);

  // line list hover lights up that line's beams across the city
  let hl = null;
  lineList.querySelectorAll('li').forEach(li => {
    ['mouseenter', 'focus'].forEach(ev => li.addEventListener(ev, () => (hl = li.dataset.line)));
    ['mouseleave', 'blur'].forEach(ev => li.addEventListener(ev, () => (hl = null)));
  });

  // ---- fireworks over the terminus
  const FW_B = 7, FW_P = mobile ? 70 : 110;
  const fwPos = new Float32Array(FW_B * FW_P * 3), fwCol = new Float32Array(FW_B * FW_P * 3);
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
  const fw = new THREE.Points(fwGeo, new THREE.PointsMaterial({ map: dot, size: 2.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  fw.frustumCulled = false; scene.add(fw);
  const palette = Object.values(LINES).map(l => new THREE.Color(l.color)).concat([new THREE.Color('#ffb547'), new THREE.Color('#ffffff')]);
  const bursts = Array.from({ length: FW_B }, () => ({ t0: -99, c: new THREE.Vector3(), col: new THREE.Color(), v: new Float32Array(FW_P * 3) }));
  let lastBurst = 0;
  function spawnBurst(t) {
    const b = bursts.reduce((a, x) => (x.t0 < a.t0 ? x : a));
    const st = STATIONS[LAST].frame;
    b.t0 = t; b.col.copy(palette[Math.floor(rnd() * palette.length)]);
    b.c.copy(st.p).addScaledVector(st.s, 30 + rnd() * 40).addScaledVector(st.t, -30 + rnd() * 60).setY(34 + rnd() * 30);
    const sp = 13 + rnd() * 7;
    for (let i = 0; i < FW_P; i++) {
      const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1), r = sp * (0.75 + rnd() * 0.25);
      b.v[i * 3] = Math.sin(ph) * Math.cos(th) * r; b.v[i * 3 + 1] = Math.cos(ph) * r; b.v[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
  }
  function updateFireworks(t) {
    bursts.forEach((b, bi) => {
      const tau = t - b.t0, alive = tau >= 0 && tau < 2.4;
      const fade = alive ? Math.pow(1 - tau / 2.4, 1.6) : 0;
      const drag = (1 - Math.exp(-2.2 * tau)) / 2.2;
      for (let i = 0; i < FW_P; i++) {
        const o = (bi * FW_P + i) * 3;
        if (!alive) { fwCol[o] = fwCol[o + 1] = fwCol[o + 2] = 0; continue; }
        fwPos[o] = b.c.x + b.v[i * 3] * drag;
        fwPos[o + 1] = b.c.y + b.v[i * 3 + 1] * drag - 4.5 * tau * tau;
        fwPos[o + 2] = b.c.z + b.v[i * 3 + 2] * drag;
        const tw = 0.75 + 0.25 * Math.sin(t * 30 + i);
        fwCol[o] = b.col.r * fade * tw; fwCol[o + 1] = b.col.g * fade * tw; fwCol[o + 2] = b.col.b * fade * tw;
      }
    });
    fwGeo.attributes.position.needsUpdate = true; fwGeo.attributes.color.needsUpdate = true;
  }

  // ---- weather particles around the camera: rain streaks or snowflakes
  const RN = mobile ? 900 : 2200;
  const wSeed = new Float32Array(RN * 3);
  for (let i = 0; i < RN; i++) { wSeed[i * 3] = (rnd() - 0.5) * 70; wSeed[i * 3 + 1] = rnd() * 40; wSeed[i * 3 + 2] = (rnd() - 0.5) * 70; }
  const rainPos = new Float32Array(RN * 6), rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#b8c4ff', transparent: true, opacity: 0, depthWrite: false });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
  const snowPos = new Float32Array(RN * 3), snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({ map: dot, color: '#ffffff', size: 0.45, transparent: true, opacity: 0, depthWrite: false });
  const snow = new THREE.Points(snowGeo, snowMat); snow.frustumCulled = false; snow.visible = false; scene.add(snow);
  function updateWeather(t, cam) {
    const w = live.weather;
    rainLines.visible = w.rain > 0 && !reduced; snow.visible = w.snow > 0 && !reduced;
    if (rainLines.visible) {
      rainMat.opacity = 0.25 + w.rain * 0.35;
      for (let i = 0; i < RN; i++) {
        const y = ((wSeed[i * 3 + 1] - t * 38) % 40 + 40) % 40 - 14;
        const x = cam.x + wSeed[i * 3], z = cam.z + wSeed[i * 3 + 2], yy = cam.y + y, o = i * 6;
        rainPos[o] = x; rainPos[o + 1] = yy; rainPos[o + 2] = z; rainPos[o + 3] = x + 0.2; rainPos[o + 4] = yy + 1.4; rainPos[o + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    if (snow.visible) {
      snowMat.opacity = 0.9;
      for (let i = 0; i < RN; i++) {
        const y = ((wSeed[i * 3 + 1] - t * 2.4) % 40 + 40) % 40 - 14, o = i * 3;
        snowPos[o] = cam.x + wSeed[i * 3] + Math.sin(t * 0.8 + i) * 1.2; snowPos[o + 1] = cam.y + y; snowPos[o + 2] = cam.z + wSeed[i * 3 + 2] + Math.cos(t * 0.6 + i * 1.3) * 1.2;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
  }
  // wet surfaces: the deck and platforms turn glossy and catch the lights
  onWeather = () => {
    const wet = live.weather.rain > 0 || live.weather.snow > 0;
    concrete.roughness = wet ? 0.32 : 0.85; concrete.metalness = wet ? 0.25 : 0;
    platMat.roughness = wet ? 0.28 : 0.7; platMat.metalness = wet ? 0.2 : 0;
    concrete.color.set(wet ? '#6f6f86' : '#8a8aa0');
  };
  onWeather();

  // ---- commit trains on the GitHub line
  const ghTrains = [];
  const ghBody = new THREE.MeshBasicMaterial({ color: '#b8ffcc' });
  const ghCarGeo = new RoundedBoxGeometry(3, 2.6, 8.5, 2, 0.8);
  for (let i = 0; i < 8; i++) {
    const cars = [0, 1].map(() => { const m = new THREE.Mesh(ghCarGeo, ghBody); m.visible = false; scene.add(m); return m; });
    ghTrains.push({ cars, off: i / 8 + rnd() * 0.05, v: 0.009 + rnd() * 0.004 });
  }
  const ghLen = ghCurve.getLength();
  onCommits = () => ghTrains.forEach((tr, i) => tr.cars.forEach(c => (c.visible = i < live.trainCount)));
  onCommits();
  function updateGhTrains(t) {
    ghTrains.forEach((tr, i) => {
      if (i >= live.trainCount) return;
      const v = ((tr.off + (reduced ? 0 : t * tr.v)) % 1 + 1) % 1;
      tr.cars.forEach((c, k) => {
        const vc = ((v - k * 9.4 / ghLen) % 1 + 1) % 1;
        const p = ghCurve.getPointAt(vc), a = ghCurve.getPointAt((vc + 0.002) % 1);
        c.position.set(p.x, GH_Y + 1.7, p.z); c.lookAt(a.x, GH_Y + 1.7, a.z);
      });
    });
  }

  // ---- rain on the windscreen in the cab view, with wipers
  const wsCan = document.querySelector('.cab-rain'), ws = wsCan.getContext('2d');
  let wsDrops = [], wiper = -1.2, wiperDir = 1, wiperWait = 0;
  const sizeWs = () => { wsCan.width = Math.round(innerWidth / 2); wsCan.height = Math.round(innerHeight / 2); };
  sizeWs(); addEventListener('resize', sizeWs);
  function drawWindscreen(dt, speedN) {
    const wet = live.weather.rain;
    if (!cabOn || !wet || reduced) { if (wsDrops.length) { wsDrops = []; ws.clearRect(0, 0, wsCan.width, wsCan.height); } return; }
    const W = wsCan.width, H = wsCan.height;
    const add = wet * 120 * dt * (1 + speedN);
    for (let i = 0; i < add; i++) if (wsDrops.length < 460) wsDrops.push({ x: Math.random() * W, y: Math.random() * H * 0.9, r: 0.8 + Math.random() * 2.6, v: 0 });
    wsDrops.forEach(d => { if (d.r > 2.5) { d.v += dt * 40; d.y += d.v * dt; } d.y += speedN * dt * 14 * d.r; });
    if (wiperWait > 0) wiperWait -= dt;
    else { wiper += wiperDir * dt * 2.2; if (wiper > 1.2) { wiper = 1.2; wiperDir = -1; } if (wiper < -1.2) { wiper = -1.2; wiperDir = 1; wiperWait = 1.3 - wet * 0.9; } }
    const px = W / 2, py = H * 1.05, len = H;
    wsDrops = wsDrops.filter(d => d.y < H && !(Math.hypot(d.x - px, d.y - py) < len && Math.abs(Math.atan2(d.x - px, py - d.y) - wiper) < 0.07));
    ws.clearRect(0, 0, W, H);
    wsDrops.forEach(d => {
      ws.fillStyle = 'rgba(200,215,255,.28)'; ws.beginPath(); ws.arc(d.x, d.y, d.r, 0, 7); ws.fill();
      ws.fillStyle = 'rgba(255,255,255,.55)'; ws.beginPath(); ws.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, d.r * 0.35, 0, 7); ws.fill();
    });
    ws.save(); ws.translate(px, py); ws.rotate(wiper); ws.fillStyle = '#05060c'; ws.fillRect(-3, -len, 6, len); ws.fillRect(-5, -len, 10, len * 0.8); ws.restore();
  }

  // ---- post-processing: bloom for the lights
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), mobile ? 0.55 : 0.65, 0.5, 0.86));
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
      const p = CURVE.getPointAt(uc);
      const ahead = CURVE.getPointAt(clamp(uc + 0.002, 0, 1));
      car.position.set(p.x, DECK + 2.25, p.z);
      car.lookAt(ahead.x, DECK + 2.25, ahead.z);
    });
  }

  let shown = 0, lastT = performance.now(), prevU = U[0], speed = 0, speedN = 0, doorOpen = 0, arrivedAt = 0, pantoDown = 1, cabBlend = 0, glance = 0;
  const cabFov = mobile ? 74 : 62;
  const inStationNow = u => U.some(us => Math.abs(u - us) * LEN < 24);
  function frame(now) {
    const dt = Math.min(0.12, (now - lastT) / 1000) || 0.016; lastT = now;
    const t = now / 1000;
    const target = rideTarget(now) ?? scrollProgress();
    shown += (target - shown) * (ride ? 1 : 1 - Math.exp(-dt * 5));
    const p = clamp(shown, 0, LAST);
    currentP = p;
    const u = uAt(p);
    // speed in scene units per second, smoothed
    speed = lerp(speed, Math.abs(u - prevU) * LEN / dt, 1 - Math.exp(-dt * 6)); prevU = u;
    speedN = clamp(speed / 55, 0, 1);
    updateHud(p, u, Math.min(120, speed * 1.5));
    placeTrain(u);

    // arrivals: doors, chime, shockwave, beams flare
    const near = Math.round(p);
    const close = smooth(1 - clamp(Math.abs(p - near) / 0.42, 0, 1));
    const stopped = close > 0.9 && speed < 2.5;
    const nowAt = stopped ? near : -1;
    if (nowAt !== -1 && nowAt !== arrivedAt) {
      arrivedAt = nowAt;
      waves[nowAt].t0 = t; STATIONS[nowAt].flash = 1;
      chime();
    } else if (nowAt === -1 && Math.abs(p - arrivedAt) > 0.6) arrivedAt = -1;
    doorOpen = lerp(doorOpen, stopped && near > 0 ? 1 : 0, 1 - Math.exp(-dt * (stopped ? 3.5 : 8)));
    doors.forEach(d => { d.m.position.z = d.z + d.dir * (0.35 + doorOpen * 0.62); });
    pantoDown = lerp(pantoDown, inStationNow(u) ? 1 : 0, 1 - Math.exp(-dt * 4));
    pantos.forEach(pg => { pg.rotation.x = pantoDown * 1.2; });
    sparks.forEach(s => { if (pantoDown > 0.3) { s.material.opacity = 0; return; } s.material.opacity = speedN > 0.25 && rnd() < 0.18 + speedN * 0.3 ? 0.5 + rnd() * 0.5 : 0; s.scale.setScalar(0.6 + rnd() * 1.2); });

    // sky: the visitor's own time of day, with their weather on top
    {
      const hr = hourNow();
      let i = 0; while (i < TOD.length - 2 && hr >= TOD[i + 1][0]) i++;
      const [h0, k0] = TOD[i], [h1, k1] = TOD[i + 1];
      const f = smooth(clamp((hr - h0) / (h1 - h0), 0, 1));
      const A = SKY[k0], B = SKY[k1], w = live.weather;
      const light = lerp(LIGHT[k0], LIGHT[k1], f), cl = w.cloud * 0.75;
      tmpC.copy(grayNight).lerp(grayDay, light);
      skyU.top.value.copy(A.top).lerp(B.top, f).lerp(tmpC, cl);
      skyU.mid.value.copy(A.mid).lerp(B.mid, f).lerp(tmpC, cl);
      skyU.low.value.copy(A.low).lerp(B.low, f).lerp(tmpC, cl);
      scene.fog.color.copy(A.fog).lerp(B.fog, f).lerp(tmpC, cl);
      scene.fog.density = baseFog * (1 + w.cloud * 0.5 + w.fog * 2.2 + w.rain * 0.6);
      sunLight.color.copy(A.sunC).lerp(B.sunC, f); sunLight.intensity = lerp(A.sunI, B.sunI, f) * (1 - w.cloud * 0.6);
      sunMat.color.copy(A.disc).lerp(B.disc, f); sun.visible = w.cloud < 0.5;
      sun.position.y = lerp(A.sunY, B.sunY, f);
      hemi.intensity = lerp(A.hemi, B.hemi, f) * (1 - w.cloud * 0.15);
      towerMat.emissiveIntensity = lerp(A.win, B.win, f) + w.cloud * 0.25 * (1 - light);
      towerMat.color.copy(towerNight).lerp(towerDay, light * (1 - w.cloud * 0.4));
      ground.material.color.copy(groundNight).lerp(groundDay, light);
      grid.material.opacity = 0.09 * (1 - light * 0.6);
      starMat.opacity = lerp(A.stars, B.stars, f) * (1 - w.cloud);
      if (w.storm && !reduced) {
        if (t > nextBolt) { bolt = 1; nextBolt = t + 4 + rnd() * 7; thunder(); }
        bolt = Math.max(0, bolt - dt * 4);
        const fl = bolt * (0.6 + 0.4 * Math.sin(t * 60));
        hemi.intensity += fl * 3; skyU.top.value.lerp(flashC, fl * 0.5); skyU.mid.value.lerp(flashC, fl * 0.6);
      }
    }

    // camera: chase while moving, side view of the platform when stopped
    const head = CURVE.getPointAt(u), tan = CURVE.getTangentAt(u), side = new THREE.Vector3().crossVectors(tan, up).normalize();
    const chasePos = tmpA.copy(head).addScaledVector(tan, -24).addScaledVector(side, -10).setY(DECK + 11);
    const chaseLook = tmpB.copy(head).addScaledVector(tan, 14).setY(DECK + 2);
    const st = STATIONS[near].frame;
    const wide = near === 0 || near === LAST;
    const sway = reduced ? 0 : Math.sin(t * 0.25) * (wide ? 6 : 2.5);
    const stPos = st.p.clone().addScaledVector(st.s, wide ? -34 : -21).addScaledVector(st.t, (wide ? -22 : -6) + sway).setY(DECK + (wide ? 12 : 8.5));
    const stLook = st.p.clone().addScaledVector(st.s, 4).addScaledVector(st.t, wide ? 4 : 1).setY(DECK + (wide ? 5.5 : 4.6) - (mobile ? (wide ? 7 : 5) : 0));
    if (near === LAST && close > 0.5) stLook.y += 6 * close; // look up a little for the fireworks
    const wantPos = chasePos.lerp(stPos, close);
    const wantLook = chaseLook.lerp(stLook, close);
    wantPos.x += mouse.x * 3; wantPos.y += -mouse.y * 2;
    if (first) { camPos.copy(wantPos); camLook.copy(wantLook); first = false; }
    const kc = 1 - Math.exp(-dt * (3.2 + speedN * 6));
    camPos.lerp(wantPos, kc); camLook.lerp(wantLook, kc);
    if (camPos.distanceTo(wantPos) > 22) camPos.sub(wantPos).setLength(22).add(wantPos);
    if (camLook.distanceTo(wantLook) > 18) camLook.sub(wantLook).setLength(18).add(wantLook);
    // the cab: rigidly at the nose of the train, eyes down the line, glancing at the platform at stops
    cabBlend = reduced ? (cabOn ? 1 : 0) : lerp(cabBlend, cabOn ? 1 : 0, 1 - Math.exp(-dt * 2.6));
    if (Math.abs(cabBlend - (cabOn ? 1 : 0)) < 0.002) cabBlend = cabOn ? 1 : 0;
    const e = easeInOut(cabBlend);
    glance = lerp(glance, close > 0.85 && near > 0 && speed < 4 ? 1 : 0, 1 - Math.exp(-dt * 1.8));
    if (e > 0) {
      const cabPos = head.clone().addScaledVector(tan, 5.3).setY(DECK + 3.15);
      const cabLook = CURVE.getPointAt(clamp(u + 34 / LEN, 0, 1)).setY(DECK + 2.6)
        .addScaledVector(side, glance * 7 + mouse.x * 10).add(new THREE.Vector3(0, -mouse.y * 5 + glance * 1.5, 0));
      camera.position.copy(camPos.clone().lerp(cabPos, e)); camera.position.y += Math.sin(e * Math.PI) * 4;
      camera.lookAt(camLook.clone().lerp(cabLook, e));
      if (e === 1 && !reduced) { camera.position.y += Math.sin(t * 9) * 0.025 * speedN; camera.position.addScaledVector(side, Math.sin(t * 5.3) * 0.03 * speedN); }
    } else {
      camera.position.copy(camPos); camera.lookAt(camLook);
    }
    updateDash(Math.min(120, speed * 1.5), doorOpen > 0.5);
    const fov = lerp(baseFov, cabFov, e) + (reduced ? 0 : speedN * 9);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    moteMat.opacity = reduced ? 0 : speedN * 0.85;

    // platform lights: dim until the train has reached that station, then they stay on
    STATIONS.forEach((s, i) => {
      s.lit = lerp(s.lit, i <= p + 0.08 ? 1 : 0, 1 - Math.exp(-dt * 2.5));
      s.flash = Math.max(0, s.flash - dt * 0.8);
      s.beams.forEach(b => {
        const pulse = reduced ? 0 : Math.sin(t * 1.6 + b.phase) * 0.1;
        let op = lerp(0.1, 0.55 + pulse, s.lit) + s.flash * 0.45, h = lerp(0.18, 1, s.lit), w = 1 + s.flash * 0.9;
        if (hl) { const on = b.id === hl; op = on ? 0.95 : 0.05; h = on ? 1 : h; w = on ? 1.8 : 1; }
        b.mesh.material.opacity = op;
        b.mesh.scale.set(w, h, w);
      });
    });
    waves.forEach(w => {
      const tau = t - w.t0;
      w.mesh.visible = !reduced && tau >= 0 && tau < 2.6;
      if (w.mesh.visible) { w.mesh.scale.setScalar(2 + tau * 34); w.mesh.material.opacity = 0.85 * Math.pow(1 - tau / 2.6, 1.4); }
    });

    // fireworks while standing at the terminus
    if (!reduced && arrivedAt === LAST && t - lastBurst > 0.7) { spawnBurst(t); lastBurst = t; }
    updateFireworks(t);

    // traffic
    {
      const tt = reduced ? 0 : t;
      cars.forEach((c, i) => {
        const d = ((c.off + tt * c.speed) % 1000 + 1000) % 1000 - 500;
        if (c.alongX) { m4.makeRotationY(Math.PI / 2); m4.setPosition(330 + d, 0.4, c.lane); }
        else { m4.identity(); m4.setPosition(c.lane, 0.4, d); }
        carMesh.setMatrixAt(i, m4);
      });
      carMesh.instanceMatrix.needsUpdate = true;
    }

    updateWeather(t, camera.position);
    updateGhTrains(t);
    drawWindscreen(dt, speedN);
    soundFrame(speedN);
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
