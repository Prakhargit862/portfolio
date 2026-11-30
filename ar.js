// AR resume: point a phone at the badge on the resume and the metro rises off the page.
// The tracker is compiled in the browser from badge.svg (then cached), so the site ships no binary files.
// Desk mode exports the same tiny metro to a GLB in memory and hands it to <model-viewer> for WebXR or Quick Look.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { buildDiorama } from './ar-diorama.js';

const MINDAR = 'https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/';
const MODEL_VIEWER = 'https://cdn.jsdelivr.net/npm/@google/model-viewer@4.1.0/dist/model-viewer.min.js';
const TARGET_KEY = 'badge-v1';
const qs = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(pointer: coarse)').matches || qs.has('phone');
if (!phone) document.body.classList.add('desk');

const $ = id => document.getElementById(id);
const intro = $('intro'), stage = $('arStage'), frame = $('frame'), status = $('status'), statusTxt = $('statusTxt'), bar = $('bar'), msg = $('msg');

function setStatus(text, progress = null, found = false) {
  status.classList.add('on');
  status.classList.toggle('found', found);
  statusTxt.textContent = text;
  bar.style.display = progress === null ? 'none' : 'block';
  if (progress !== null) bar.firstElementChild.style.width = Math.round(progress) + '%';
}
function fail(text) {
  msg.textContent = text; msg.classList.remove('info'); msg.classList.add('on');
  status.classList.remove('on'); frame.classList.remove('on');
}

// the badge drawn exactly as printed, at its native 1000 x 600
function loadBadge() {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = 1000; c.height = 600;
      c.getContext('2d').drawImage(img, 0, 0, 1000, 600); resolve(c);
    };
    img.onerror = () => reject(new Error('badge did not load'));
    img.src = 'badge.svg';
  });
}

// tiny IndexedDB cache so the tracker is only compiled on the first visit
const store = {
  db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('pc-ar', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async get(k) {
    try { const db = await this.db(); return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); }
    catch (e) { return null; }
  },
  async set(k, v) { try { const db = await this.db(); db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); } catch (e) {} },
};

/* ---------- point at the resume: image tracking ---------- */
let mind = null;
async function startTracking() {
  msg.classList.remove('on');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    fail("This browser can't open the camera. Try “Place it on your desk”, or open the page in Chrome or Safari.");
    return;
  }
  intro.style.display = 'none'; stage.classList.add('on');
  setStatus('Preparing the tracker', 0);
  try {
    const [{ MindARThree }, { Compiler }] = await Promise.all([
      import(MINDAR + 'mindar-image-three.prod.js'),
      import(MINDAR + 'mindar-image.prod.js'),
    ]);
    let data = await store.get(TARGET_KEY);
    if (!data) {
      const compiler = new Compiler();
      await compiler.compileImageTargets([await loadBadge()], p => setStatus('Preparing the tracker', p));
      data = await compiler.exportData();
      store.set(TARGET_KEY, data);
    }
    const src = URL.createObjectURL(new Blob([data]));
    mind = new MindARThree({ container: stage, imageTargetSrc: src, uiLoading: 'no', uiScanning: 'no', uiError: 'no', filterMinCF: 0.0001, filterBeta: 0.001 });
    const { renderer, scene, camera } = mind;
    scene.add(new THREE.HemisphereLight('#ffffff', '#3a3f5a', 2.2));
    const sun = new THREE.DirectionalLight('#fff1dc', 2.2); sun.position.set(0.6, 1, 1.2); scene.add(sun);

    // the diorama is built Y-up; the badge plane is XY with +Z towards the camera
    const dio = buildDiorama(THREE);
    dio.root.rotation.x = Math.PI / 2;
    const anchor = mind.addAnchor(0);
    anchor.group.add(dio.root);
    let seen = false, rise = 0;
    anchor.onTargetFound = () => { seen = true; frame.classList.remove('on'); setStatus('Found it', null, true); };
    anchor.onTargetLost = () => { frame.classList.add('on'); setStatus('Point at the badge again'); };

    setStatus('Point at the badge on the resume');
    frame.classList.add('on');
    await mind.start();
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta(), t = clock.elapsedTime;
      if (seen) rise = reduced ? 1 : Math.min(1, rise + dt / 2.6);
      dio.update(t, rise);
      renderer.render(scene, camera);
    });
  } catch (e) {
    stage.classList.remove('on'); intro.style.display = '';
    const denied = e && (e.name === 'NotAllowedError' || /permission|denied/i.test(String(e.message || e)));
    fail(denied
      ? 'Camera access was blocked. Allow the camera for this site in your browser settings, then try again.'
      : "The AR tracker couldn't start on this device. Try “Place it on your desk” instead.");
  }
}
addEventListener('pagehide', () => { try { mind && mind.stop(); } catch (e) {} });

/* ---------- place it on your desk: GLB in memory + model-viewer ---------- */
let glbUrl = null;
async function buildGlb() {
  if (glbUrl) return glbUrl;
  const dio = buildDiorama(THREE, { base: true, baseImage: await loadBadge() });
  dio.root.scale.setScalar(0.32); // about 32 cm across on a real desk
  const scene = new THREE.Scene();
  scene.add(dio.root);
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, animations: [dio.makeClip()] });
  glbUrl = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
  return glbUrl;
}
async function makeViewer(slot, withAr) {
  await import(MODEL_VIEWER);
  const mv = document.createElement('model-viewer');
  mv.setAttribute('src', await buildGlb());
  mv.setAttribute('alt', 'A tiny 3D model of the metro line, its stations and the city, sitting on the badge');
  ['camera-controls', 'auto-rotate', 'autoplay'].forEach(a => mv.setAttribute(a, ''));
  mv.setAttribute('shadow-intensity', '1');
  mv.setAttribute('exposure', '1.15');
  mv.setAttribute('camera-orbit', '25deg 58deg 0.46m');
  mv.setAttribute('field-of-view', '32deg');
  mv.setAttribute('interaction-prompt', 'none');
  mv.style.width = '100%'; mv.style.height = '100%'; mv.style.borderRadius = 'inherit';
  if (withAr) {
    mv.setAttribute('ar', '');
    mv.setAttribute('ar-modes', 'webxr quick-look');
    mv.setAttribute('ar-placement', 'floor');
    const btn = $('deskAr'); btn.setAttribute('slot', 'ar-button'); mv.appendChild(btn);
  }
  slot.prepend(mv);
  return mv;
}
async function startDesk() {
  msg.classList.remove('on');
  intro.style.display = 'none'; $('desk').classList.add('on');
  try {
    const mv = await makeViewer($('desk'), true);
    mv.addEventListener('load', () => {
      if (!mv.canActivateAR) {
        msg.textContent = "AR placement isn't available on this phone, but you can spin and zoom the model with your fingers.";
        msg.classList.add('on', 'info');
      }
    }, { once: true });
  } catch (e) {
    fail("The 3D model couldn't load. Check your connection and try again.");
  }
}

$('startTrack').addEventListener('click', startTracking);
$('startDesk').addEventListener('click', startDesk);

// on a laptop: a spinning preview next to the badge, loaded once the page is idle
if (!phone) {
  const go = () => makeViewer($('previewSlot'), false).catch(() => { $('previewSlot').style.display = 'none'; });
  ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 1200);
}
if (qs.get('mode') === 'track') startTracking();
if (qs.get('mode') === 'desk') startDesk();
