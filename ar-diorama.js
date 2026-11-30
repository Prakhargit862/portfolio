// A tabletop version of the metro: the same idea as the main site, shrunk to sit on
// the resume badge. Units: the badge is 1 wide and 0.6 deep, Y is up.
// Used by the image-tracking view (rises off the paper) and the desk view (exported to GLB).

export const LINE_COLORS = ['#4C7BFF', '#18C9B8', '#FF5C9A', '#FFC233', '#FF4A2E', '#A774FF', '#57D364'];

export function buildDiorama(THREE, { base = false, baseImage = null } = {}) {
  let seed = 11;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = t => t * t * (3 - 2 * t);

  const root = new THREE.Group();
  root.name = 'metro';
  const H = 0.065; // deck height

  // optional base: the badge itself as a slab, so the desk version sits on its own map
  if (base) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.024, 0.64), new THREE.MeshStandardMaterial({ color: '#0E1328', roughness: 0.6 }));
    slab.position.y = -0.012; slab.name = 'base';
    root.add(slab);
    if (baseImage) {
      const tex = new THREE.CanvasTexture(baseImage); tex.colorSpace = THREE.SRGBColorSpace;
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
      top.rotation.x = -Math.PI / 2; top.position.y = 0.0005; top.name = 'badge';
      root.add(top);
    }
  }

  // the line: a closed loop over the map half of the badge
  const curve = new THREE.CatmullRomCurve3([
    [-0.40, -0.10], [-0.22, -0.20], [0.02, -0.16], [0.10, 0.00], [0.02, 0.17], [-0.20, 0.20], [-0.40, 0.12],
  ].map(([x, z]) => new THREE.Vector3(x, H, z)), true, 'centripetal');
  const track = new THREE.Group(); track.name = 'track';
  root.add(track);
  const deckMat = new THREE.MeshStandardMaterial({ color: '#a9a9c0', roughness: 0.5, metalness: 0.2 });
  track.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.0085, 8, true), deckMat));
  const edge = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.0028, 6, true), new THREE.MeshBasicMaterial({ color: '#FFB36B' }));
  edge.position.y = 0.007; track.add(edge);
  const pillarGeo = new THREE.CylinderGeometry(0.0035, 0.005, H, 8); pillarGeo.translate(0, H / 2, 0);
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#8a8aa0', roughness: 0.8 });
  for (let i = 0; i < 26; i++) {
    const p = curve.getPointAt(i / 26);
    const pl = new THREE.Mesh(pillarGeo, pillarMat); pl.position.set(p.x, 0, p.z); track.add(pl);
  }

  // stations with a beam of light per skill line
  const stations = [];
  const platMat = new THREE.MeshStandardMaterial({ color: '#c9c7d4', roughness: 0.7 });
  const up = new THREE.Vector3(0, 1, 0);
  [0.04, 0.29, 0.54, 0.79].forEach((u, i) => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u), s = new THREE.Vector3().crossVectors(t, up).normalize();
    const g = new THREE.Group(); g.position.copy(p).addScaledVector(s, 0.022).setY(0); g.lookAt(g.position.clone().add(t));
    const plat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.06), platMat); plat.position.y = H - 0.004; g.add(plat);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.003, 0.05), new THREE.MeshStandardMaterial({ color: '#2b2f45' })); roof.position.y = H + 0.03; g.add(roof);
    const beams = [];
    [0, 1, 2].slice(0, i === 1 ? 3 : 1).forEach(k => {
      const geo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.26, 10, 1, true); geo.translate(0, 0.13, 0);
      const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: LINE_COLORS[(i * 2 + k) % LINE_COLORS.length], transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      b.position.set(-0.025, 0, (k - 1) * 0.018); g.add(b); beams.push(b);
    });
    root.add(g); stations.push({ g, beams });
  });

  // a small city with lit windows, kept clear of the line
  const winTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = '#1b1f38'; x.fillRect(0, 0, 64, 128);
    for (let r = 0; r < 16; r++) for (let q = 0; q < 8; q++) if (rnd() > 0.55) { x.fillStyle = rnd() > 0.9 ? '#cfe3ff' : '#f0c27e'; x.fillRect(q * 8 + 2, r * 8 + 2, 4, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const sideMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: winTex, emissive: '#ffffff', emissiveMap: winTex, emissiveIntensity: 0.55, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#3a4170', roughness: 0.6 });
  const towerMat = [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]; // box faces: +x -x +y -y +z -z
  const pts = []; for (let i = 0; i < 200; i++) pts.push(curve.getPointAt(i / 200));
  const towers = [];
  let tries = 0;
  while (towers.length < 34 && tries < 3000) {
    tries++;
    const x = -0.47 + rnd() * 0.6, z = -0.27 + rnd() * 0.54;
    if (pts.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.045 ** 2)) continue;
    if (towers.some(t => (t.position.x - x) ** 2 + (t.position.z - z) ** 2 < 0.04 ** 2)) continue;
    const w = 0.022 + rnd() * 0.02, h = 0.03 + rnd() * 0.13;
    const geo = new THREE.BoxGeometry(w, h, w); geo.translate(0, h / 2, 0);
    const m = new THREE.Mesh(geo, towerMat); m.position.set(x, 0, z); m.userData.delay = rnd() * 0.5;
    root.add(m); towers.push(m);
  }

  // the train
  const cars = [];
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#eef0f4', roughness: 0.4, emissive: '#8a90a8', emissiveIntensity: 0.25 });
  const winMat = new THREE.MeshBasicMaterial({ color: '#f0c27e' });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#ff6a2b' });
  for (let k = 0; k < 3; k++) {
    const car = new THREE.Group(); car.name = 'car' + k;
    car.add(new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.042), bodyMat));
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.0186, 0.005, 0.036), winMat); w.position.y = 0.003; car.add(w);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.0188, 0.002, 0.04), stripeMat); s.position.y = -0.003; car.add(s);
    root.add(car); cars.push(car);
  }
  const LOOP_SECONDS = 9, GAP = 0.047 / curve.getLength();
  function placeCars(time) {
    const u = (time / LOOP_SECONDS) % 1;
    cars.forEach((car, k) => {
      const uc = ((u - k * GAP) % 1 + 1) % 1;
      const p = curve.getPointAt(uc), a = curve.getPointAt((uc + 0.003) % 1);
      car.position.set(p.x, H + 0.017, p.z); car.lookAt(a.x, H + 0.017, a.z);
    });
  }

  // rise: 0 = flat on the paper, 1 = fully built
  function update(time, rise = 1) {
    track.scale.y = Math.max(0.001, smooth(clamp(rise / 0.5, 0, 1)));
    towers.forEach(t => { t.scale.y = Math.max(0.001, smooth(clamp((rise - t.userData.delay * 0.6) / 0.45, 0, 1))); });
    stations.forEach((st, i) => {
      const r = smooth(clamp((rise - 0.35 - i * 0.08) / 0.35, 0, 1));
      st.g.scale.y = Math.max(0.001, r);
      st.beams.forEach((b, k) => { b.material.opacity = (0.45 + 0.25 * Math.sin(time * 2 + i + k)) * r; });
    });
    cars.forEach(c => (c.visible = rise > 0.75));
    placeCars(time);
  }

  // a looping clip of the train for the GLB export (model-viewer plays it)
  function makeClip(THREEref = THREE) {
    const N = 90, times = [], tracks = [];
    for (let i = 0; i <= N; i++) times.push((i / N) * LOOP_SECONDS);
    cars.forEach((car, k) => {
      const pos = [], quat = [];
      times.forEach(t => { placeCars(t); pos.push(car.position.x, car.position.y, car.position.z); quat.push(car.quaternion.x, car.quaternion.y, car.quaternion.z, car.quaternion.w); });
      tracks.push(new THREEref.VectorKeyframeTrack(car.name + '.position', times, pos));
      tracks.push(new THREEref.QuaternionKeyframeTrack(car.name + '.quaternion', times, quat));
    });
    placeCars(0);
    return new THREEref.AnimationClip('ride', LOOP_SECONDS, tracks);
  }

  update(0, 1);
  return { root, update, makeClip };
}
