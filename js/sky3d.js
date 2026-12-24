/* =====================================================================
   Soft 3D sky behind every classic page.

   Floating crystal stations (the same motif as the 3D island), slow storm
   clouds that throw the odd lightning strike, drifting motes and a small
   drone that crosses now and then. The camera sinks as the page scrolls
   and leans gently toward the pointer.

   three.js is fetched only after the page has finished loading. Nothing
   runs with reduced motion, Save-Data / 2G, or without WebGL; on slow
   devices the quality steps down on its own.
   ===================================================================== */

const root = document.documentElement;

function allowed() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const c = navigator.connection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return false;
  return true;
}

if (allowed()) {
  const go = () => setTimeout(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(init, { timeout: 2000 });
    else init();
  }, 900);
  if (document.readyState === 'complete') go();
  else addEventListener('load', go, { once: true });
}

/* quiet check first, so devices without WebGL never download three.js */
function webglOK() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch (e) {
    return false;
  }
}

async function init() {
  if (!webglOK()) return;
  let THREE;
  try {
    THREE = await import('three');
  } catch (e) {
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'sky3d';
  canvas.setAttribute('aria-hidden', 'true');

  let W = innerWidth, H = innerHeight;
  const isSmall = () => W < 760;
  const coarse = matchMedia('(pointer: coarse)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !coarse, powerPreference: 'low-power' });
  } catch (e) {
    return;
  }
  const MAX_DPR = coarse ? 1.25 : 1.5;
  let dpr = Math.min(devicePixelRatio || 1, MAX_DPR);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  document.body.prepend(canvas);

  /* ---------- seeded randomness: each page gets its own arrangement ---------- */
  const page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '') || 'index';
  let seed = 7;
  for (const ch of page) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const range = (a, b) => a + rand() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- scene, camera, lights ---------- */
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0a0e1a, 26, 105);

  const FOV = 50, TAN = Math.tan((FOV / 2) * Math.PI / 180), CAM_Z = 24;
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 160);
  camera.position.set(0, 0, CAM_Z);

  const hemi = new THREE.HemisphereLight(0xb9bcff, 0x1a1033, 1.1);
  const sun = new THREE.DirectionalLight(0xd4c8ff, 1.5);
  sun.position.set(6, 10, 9);
  scene.add(hemi, sun);

  /* half-height of the view at depth z, in world units */
  const halfH = (z) => (CAM_Z - z) * TAN;

  /* ---------- palettes ---------- */
  const PAL = {
    dark: [0x818cf8, 0xa78bfa, 0xc084fc, 0xf472b6, 0x60a5fa],
    light: [0x6366f1, 0x8b5cf6, 0xa855f7, 0xec4899, 0x3b82f6],
  };

  /* soft round glow texture for sprites and motes */
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const crystalMats = PAL.dark.map((c) => new THREE.MeshStandardMaterial({
    color: c, emissive: c, emissiveIntensity: 0.5, flatShading: true, roughness: 0.35, metalness: 0.1,
  }));
  const glowMats = PAL.dark.map((c) => new THREE.SpriteMaterial({
    map: glowTex, color: c, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const padMats = PAL.dark.map((c) => new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false,
  }));

  /* ---------- floating things that wrap around the camera as it moves ---------- */
  // Each item keeps a normalised x (u, from -1 to 1 across the view at its depth),
  // so it stays in the side margins on wide screens whatever the window size.
  const floaters = [];
  // side bands, as a fraction of the half-width: crystals keep to the margins
  // beside the page content, so text stays easy to read
  let lo = 0.85, hi = 1.08, loFar = 0.6;

  function layoutBands() {
    const f = clamp(Math.min(1180, W - 48) / W, 0, 1);
    if (isSmall()) { lo = 0.86; hi = 1.12; loFar = 0.7; }
    else { lo = clamp(f + 0.03, 0.4, 0.96); hi = 1.08; loFar = clamp(f * 0.75, 0.3, 0.85); }
  }

  function addFloater(obj, z, opts) {
    const it = Object.assign({ obj, z, side: rand() < 0.5 ? -1 : 1, t: rand(), band: 'near', bob: range(0.25, 0.6), phase: rand() * 6.28, y: 0 }, opts);
    const r = halfH(z) + 3;
    it.y = range(-r, r);
    obj.position.z = z;
    scene.add(obj);
    floaters.push(it);
    return it;
  }

  function uOf(it) {
    if (it.band === 'free') return it.free;
    const a = it.band === 'near' ? lo : loFar;
    return it.side * (a + it.t * (hi - a));
  }

  /* crystals (some sit on a hexagonal pad, like the island's stations) */
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  crystalGeo.scale(0.6, 1, 0.6);
  const padGeo = new THREE.RingGeometry(0.95, 1.12, 6);
  const crystals = [];

  function makeCrystal(ci, size, withPad) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(crystalGeo, crystalMats[ci]);
    m.scale.setScalar(size);
    g.add(m);
    const glow = new THREE.Sprite(glowMats[ci]);
    glow.scale.setScalar(size * 4.2);
    g.add(glow);
    let pad = null;
    if (withPad) {
      pad = new THREE.Mesh(padGeo, padMats[ci]);
      pad.rotation.x = -Math.PI / 2 + 0.9;
      pad.position.y = -size * 1.35;
      pad.scale.setScalar(size * 1.25);
      g.add(pad);
    }
    return { g, m, pad, glow, ci };
  }

  const NEAR = isSmall() ? 6 : 10;
  const FAR = isSmall() ? 6 : 12;
  for (let i = 0; i < NEAR + FAR; i++) {
    const near = i < NEAR;
    const ci = Math.floor(rand() * PAL.dark.length);
    const size = (near ? range(0.55, 0.95) : range(0.7, 1.2)) * (isSmall() ? 0.7 : 1);
    const c = makeCrystal(ci, size, rand() < 0.45 && !isSmall());
    const z = near ? range(-6, 7) : range(-34, -12);
    const it = addFloater(c.g, z, { near, band: near ? 'near' : 'far', spin: range(0.15, 0.4) * (rand() < 0.5 ? -1 : 1) });
    it.crystal = c;
    crystals.push(it);
  }

  /* storm clouds far behind */
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0x1b1f45, emissive: 0x070818, flatShading: true, roughness: 1, transparent: true, opacity: 0.85 });
  const puffGeo = new THREE.IcosahedronGeometry(1, 0);
  const clouds = [];
  const CLOUDS = isSmall() ? 3 : 6;
  for (let i = 0; i < CLOUDS; i++) {
    const g = new THREE.Group();
    const mat = cloudMat.clone();
    const n = 7 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(puffGeo, mat);
      p.position.set(range(-4.5, 4.5), range(-0.6, 1), range(-2, 2));
      p.scale.setScalar(range(1.1, 2.3));
      p.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      g.add(p);
    }
    g.scale.set(1.4, 0.9, 1);
    const it = addFloater(g, range(-62, -46), { band: 'free', free: range(-0.9, 0.9), bob: 0.4 });
    it.mat = mat;
    it.flash = 0;
    it.drift = range(-0.25, 0.25);
    clouds.push(it);
  }

  /* motes: one tile of points, repeated three times down the column */
  const MOTES = isSmall() ? 110 : 240;
  const TILE = 44;
  const motePos = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) {
    motePos[i * 3] = range(-34, 34);
    motePos[i * 3 + 1] = range(-TILE / 2, TILE / 2);
    motePos[i * 3 + 2] = range(-40, 12);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.22, map: glowTex, color: 0xc7d2fe, transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true,
  });
  const moteTiles = [0, 1, 2].map(() => {
    const p = new THREE.Points(moteGeo, moteMat);
    scene.add(p);
    return p;
  });

  /* detection pings: rings that grow from a crystal */
  const pingGeo = new THREE.RingGeometry(0.94, 1, 48);
  const pings = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(pingGeo, new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.visible = false;
    scene.add(m);
    return { m, t: 1 };
  });
  let pingIdx = 0;
  function ping(it) {
    const p = pings[pingIdx++ % pings.length];
    p.t = 0;
    p.m.visible = true;
    p.m.position.copy(it.obj.position);
    p.base = it.crystal.m.scale.x;
    p.m.material.color.setHex(PAL[theme][it.crystal.ci]);
  }

  /* a small drone that crosses the view now and then */
  const drone = new THREE.Group();
  const droneMat = new THREE.MeshStandardMaterial({ color: 0x2a2f5a, emissive: 0x1a1440, flatShading: true, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 6), droneMat);
  body.scale.set(1, 0.55, 1);
  drone.add(body);
  const rotors = [];
  const armGeo = new THREE.BoxGeometry(1.5, 0.05, 0.08);
  const rotorGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.02, 14);
  const rotorMat = new THREE.MeshBasicMaterial({ color: 0xc7d2fe, transparent: true, opacity: 0.28, depthWrite: false });
  for (let k = 0; k < 2; k++) {
    const arm = new THREE.Mesh(armGeo, droneMat);
    arm.rotation.y = Math.PI / 4 + k * Math.PI / 2;
    drone.add(arm);
  }
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2;
    const r = new THREE.Mesh(rotorGeo, rotorMat);
    r.position.set(Math.cos(a) * 0.72, 0.06, Math.sin(a) * 0.72);
    drone.add(r);
    rotors.push(r);
  }
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xf472b6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  beacon.scale.setScalar(0.9);
  beacon.position.y = -0.18;
  drone.add(beacon);
  drone.visible = false;
  scene.add(drone);
  let droneT = -1, droneNext = 6 + rand() * 8, droneDir = 1, droneY = 0, droneZ = 0;

  /* ---------- lightning ---------- */
  const bolts = [];
  let flashLevel = 0, nextStrike = 4 + rand() * 5;
  const boltMat = new THREE.MeshBasicMaterial({ color: 0xede9fe, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

  function strike() {
    const visible = clouds.filter((c) => Math.abs(c.obj.position.y - camY) < halfH(c.z) * 0.85 && Math.abs(c.obj.position.x) < halfH(c.z) * camera.aspect * 0.9);
    if (!visible.length) return;
    const c = visible[Math.floor(rand() * visible.length)];
    c.flash = 1;
    flashLevel = 1;
    const start = c.obj.position.clone().add(new THREE.Vector3(range(-2, 2), -1.2, 2.5));
    const len = range(10, 17), segs = 9;
    const path = new THREE.CurvePath();
    let prev = start.clone();
    const pts = [prev];
    for (let s = 1; s <= segs; s++) {
      const p = start.clone().add(new THREE.Vector3(range(-1.1, 1.1), -len * (s / segs), range(-0.4, 0.4)));
      path.add(new THREE.LineCurve3(prev, p));
      pts.push(p);
      prev = p;
    }
    const meshes = [new THREE.Mesh(new THREE.TubeGeometry(path, segs * 2, 0.07, 3, false), boltMat.clone())];
    // one side branch
    const from = pts[2 + Math.floor(rand() * 3)];
    const bp = new THREE.CurvePath();
    let b0 = from.clone();
    const dir = rand() < 0.5 ? -1 : 1;
    for (let s = 1; s <= 4; s++) {
      const b1 = from.clone().add(new THREE.Vector3(dir * s * range(0.6, 1.1), -s * range(0.8, 1.3), 0));
      bp.add(new THREE.LineCurve3(b0, b1));
      b0 = b1;
    }
    meshes.push(new THREE.Mesh(new THREE.TubeGeometry(bp, 8, 0.045, 3, false), boltMat.clone()));
    meshes.forEach((m) => { m.material.color.setHex(theme === 'light' ? 0x7c3aed : 0xede9fe); m.material.blending = theme === 'light' ? THREE.NormalBlending : THREE.AdditiveBlending; scene.add(m); });
    bolts.push({ meshes, t: 0 });
    // the nearest visible station answers with a ping
    const near = crystals.filter((k) => k.near && Math.abs(k.obj.position.y - camY) < halfH(k.z));
    if (near.length) setTimeout(() => ping(near[Math.floor(rand() * near.length)]), 260);
  }

  /* ---------- theme ---------- */
  let theme = 'dark';
  function applyTheme() {
    theme = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const L = theme === 'light';
    const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || (L ? '#f8fafc' : '#0a0e1a');
    scene.fog.color.set(bg);
    const pal = PAL[theme];
    crystalMats.forEach((m, i) => { m.color.setHex(pal[i]); m.emissive.setHex(pal[i]); m.emissiveIntensity = L ? 0.22 : 0.5; });
    glowMats.forEach((m, i) => { m.color.setHex(pal[i]); m.opacity = L ? 0.16 : 0.32; m.blending = L ? THREE.NormalBlending : THREE.AdditiveBlending; m.needsUpdate = true; });
    padMats.forEach((m, i) => { m.color.setHex(pal[i]); m.opacity = L ? 0.45 : 0.55; });
    clouds.forEach((c) => { c.mat.color.setHex(L ? 0xdfe3f6 : 0x1b1f45); c.mat.opacity = L ? 0.42 : 0.85; });
    moteMat.color.setHex(L ? 0x818cf8 : 0xc7d2fe);
    moteMat.opacity = L ? 0.4 : 0.7;
    moteMat.blending = L ? THREE.NormalBlending : THREE.AdditiveBlending;
    moteMat.needsUpdate = true;
    pings.forEach((p) => { p.m.material.blending = L ? THREE.NormalBlending : THREE.AdditiveBlending; p.m.material.needsUpdate = true; });
    droneMat.color.setHex(L ? 0x4c4f86 : 0x2a2f5a);
    hemi.color.setHex(L ? 0xffffff : 0xb9bcff);
    hemi.groundColor.setHex(L ? 0xc7c9ef : 0x1a1033);
    baseHemi = L ? 1.6 : 1.1;
  }
  let baseHemi = 1.1;
  applyTheme();
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- input: scroll and pointer ---------- */
  const K = 0.012; // world units per scrolled pixel
  let camY = -scrollY * K, camTarget = camY, lastCamY = camY;
  let px = 0, py = 0, cx = 0, cy = 0;
  let activeUntil = 0;
  addEventListener('scroll', () => { camTarget = -scrollY * K; activeUntil = performance.now() + 600; }, { passive: true });
  if (!coarse) {
    addEventListener('pointermove', (e) => {
      px = (e.clientX / W) * 2 - 1;
      py = (e.clientY / H) * 2 - 1;
      activeUntil = performance.now() + 500;
    }, { passive: true });
  }

  let lastW = W, lastH = H;
  function onResize() {
    W = innerWidth;
    H = innerHeight;
    // phones resize as the address bar shows and hides: ignore small height changes
    if (W === lastW && Math.abs(H - lastH) < 140) return;
    lastW = W;
    lastH = H;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    renderer.setSize(W, H, false);
    layoutBands();
  }
  addEventListener('resize', onResize);
  layoutBands();

  /* ---------- loop ---------- */
  let last = performance.now(), lastRender = last, skipToggle = false;
  let perfAcc = 0, perfN = 0, level = 0, alwaysHalf = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (document.hidden) return;

    // watch the frame rate and step quality down when the device struggles
    if (gap < 250) {
      perfAcc += gap;
      perfN++;
      if (perfN >= 90) {
        const avg = perfAcc / perfN;
        perfAcc = perfN = 0;
        if (avg > 24 && level < 3) {
          level++;
          if (level === 1 && dpr > 1) { dpr = 1; renderer.setPixelRatio(dpr); }
          else if (level <= 2) { dpr = 0.75; renderer.setPixelRatio(dpr); level = 2; }
          else alwaysHalf = true;
        }
      }
    }

    // when nothing is moving, draw every other frame to save battery
    const busy = now < activeUntil || flashLevel > 0.02 || Math.abs(camTarget - camY) > 0.004 || droneT >= 0;
    if (alwaysHalf || !busy) {
      skipToggle = !skipToggle;
      if (skipToggle) return;
    }

    const dt = Math.min((now - lastRender) / 1000, 0.1);
    lastRender = now;
    const t = now / 1000;
    const ease = (k) => 1 - Math.exp(-dt * k);

    camY += (camTarget - camY) * ease(7);
    const vel = (camY - lastCamY) / Math.max(dt, 1e-3);
    lastCamY = camY;
    cx += (px * 1.3 - cx) * ease(2.5);
    cy += (-py * 0.7 - cy) * ease(2.5);
    camera.position.set(cx, camY + cy, CAM_Z);
    camera.lookAt(cx * 0.25, camY + cy * 0.25, -30);

    const aspect = camera.aspect;
    const spinBoost = Math.min(Math.abs(vel) * 0.5, 3);

    for (const it of floaters) {
      const r = halfH(it.z) + 3;
      let y = it.y + Math.sin(t * 0.6 + it.phase) * it.bob;
      if (y - camY > r) { it.y -= 2 * r; y -= 2 * r; }
      else if (camY - y > r) { it.y += 2 * r; y += 2 * r; }
      if (it.drift) it.free = ((it.free + it.drift * dt * 0.02 + 1.2) % 2.4) - 1.2;
      it.obj.position.set(uOf(it) * halfH(it.z) * aspect, y, it.z);
    }

    for (const it of crystals) {
      it.crystal.m.rotation.y += (it.spin + Math.sign(it.spin) * spinBoost) * dt;
      if (it.crystal.pad) it.crystal.pad.rotation.z -= it.spin * 0.6 * dt;
    }

    // motes: three copies of the tile around the camera
    const k = Math.round(camY / TILE);
    moteTiles.forEach((p, i) => { p.position.y = (k + i - 1) * TILE; });
    moteTiles.forEach((p) => { p.rotation.y = Math.sin(t * 0.05) * 0.04; });

    // lightning
    nextStrike -= dt;
    if (nextStrike <= 0) {
      strike();
      nextStrike = range(6, 12);
    }
    flashLevel = Math.max(0, flashLevel - dt * 2.4);
    const flicker = flashLevel > 0.5 ? (Math.sin(t * 70) > 0 ? 1 : 0.45) : 1;
    hemi.intensity = baseHemi + flashLevel * flashLevel * 0.9 * flicker;
    for (const c of clouds) {
      c.flash = Math.max(0, c.flash - dt * 1.8);
      if (theme === 'light') c.mat.emissive.setRGB(c.flash * 0.35, c.flash * 0.3, c.flash * 0.6);
      else c.mat.emissive.setRGB(0.027 + c.flash * 0.5, 0.03 + c.flash * 0.5, 0.094 + c.flash * 0.8);
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.t += dt;
      const o = b.t < 0.08 ? 1 : b.t < 0.16 ? 0.25 : b.t < 0.26 ? 0.9 : Math.max(0, 1 - (b.t - 0.26) / 0.3);
      b.meshes.forEach((m) => { m.material.opacity = o; });
      if (b.t > 0.6) {
        b.meshes.forEach((m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); });
        bolts.splice(i, 1);
      }
    }

    // pings
    for (const p of pings) {
      if (p.t >= 1) continue;
      p.t = Math.min(1, p.t + dt / 1.6);
      const s = (p.base || 1) * (1 + p.t * (isSmall() ? 3 : 5));
      p.m.scale.setScalar(s);
      p.m.material.opacity = (1 - p.t) * (1 - p.t) * (theme === 'light' ? 0.55 : 0.75);
      if (p.t >= 1) p.m.visible = false;
    }

    // drone
    droneNext -= dt;
    if (droneT < 0 && droneNext <= 0) {
      droneT = 0;
      droneDir = rand() < 0.5 ? -1 : 1;
      droneZ = range(-8, 2);
      droneY = range(-0.35, 0.35) * halfH(droneZ);
      drone.visible = true;
    }
    if (droneT >= 0) {
      droneT += dt / 11;
      const hw = halfH(droneZ) * aspect + 3;
      const x = -droneDir * hw + droneDir * 2 * hw * droneT;
      drone.position.set(x, camY + droneY + Math.sin(droneT * Math.PI * 3) * 0.6, droneZ);
      drone.rotation.z = -droneDir * 0.12;
      drone.rotation.x = 0.25;
      rotors.forEach((r) => { r.rotation.y += dt * 40; });
      beacon.material.opacity = 0.5 + 0.5 * Math.max(0, Math.sin(t * 6));
      if (droneT >= 1) {
        droneT = -1;
        drone.visible = false;
        droneNext = range(16, 28);
      }
    }

    renderer.render(scene, camera);
    if (!canvas.classList.contains('is-on')) {
      canvas.classList.add('is-on');
      root.classList.add('sky-on');
    }
  }
  requestAnimationFrame(frame);
}
