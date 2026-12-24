/* =====================================================================
   Riya Kumari — 3D sensor island (world.html)
   A night-time floating island: a sensor tower streams data pulses to
   one glowing station per project, storm clouds throw lightning, and a
   drone flies to the station you pick. Project details are read from
   experience.html, so there is one place to edit them.
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s, c = document) => c.querySelector(s);
const body = document.body;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function showFallback(msg) {
  if (msg) $('#fallbackMsg').textContent = msg;
  $('#fallback').hidden = false;
  $('#intro').hidden = true;
  $('#introShade').hidden = true;
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

/* ---------- Small helpers ---------- */
let seed = 20251;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // same island every visit
const range = (a, b) => a + rand() * (b - a);
const hash3 = (x, y, z) => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const r2 = (n) => Math.round(n * 100) / 100;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const glow = (hex, k) => new THREE.Color(hex).multiplyScalar(k); // colours above 1 feed the bloom

const PALETTE = [0x818cf8, 0xa78bfa, 0xc084fc, 0xe879f9, 0xf472b6, 0x60a5fa, 0x8b5cf6, 0xf0abfc];

/* ---------- Project data from experience.html ---------- */
async function loadProjects() {
  const res = await fetch('experience.html');
  if (!res.ok) throw new Error('Could not load projects');
  const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
  const list = [];
  doc.querySelectorAll('.role').forEach((role) => {
    const org = (role.querySelector('.xp__org')?.textContent || '').replace(/^\s*@\s*/, '').trim();
    role.querySelectorAll('.xp-project').forEach((card) => {
      const title = card.querySelector('.xp-project__title');
      const name = (title?.childNodes[0]?.textContent || 'Project').trim();
      list.push({
        name,
        short: name.replace(/^Advanced\s+/i, '').replace(/\s+System$/i, ''),
        cat: (card.querySelector('.project__cat')?.textContent || '').split('·')[0].trim(),
        year: (card.querySelector('.project__year')?.textContent || '').trim(),
        org,
        html: card.outerHTML
      });
    });
  });
  if (!list.length) throw new Error('No projects found');
  return list;
}

/* =====================================================================
   Scene
   ===================================================================== */
function start(projects) {
  const canvas = $('#scene');
  const W = () => window.innerWidth;
  const H = () => window.innerHeight;
  const isNarrow = () => W() <= 860;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(W(), H(), false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const BG = new THREE.Color(0x070b1a);
  const BG_FLASH = new THREE.Color(0x1e2558);
  const scene = new THREE.Scene();
  scene.background = BG.clone();
  scene.fog = new THREE.FogExp2(0x070b1a, 0.0115);

  const camera = new THREE.PerspectiveCamera(42, W() / H(), 0.1, 500);
  camera.position.set(31, 19, 31);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 11;
  controls.maxDistance = 58;
  controls.minPolarAngle = 0.32;
  controls.maxPolarAngle = 1.45;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.7;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.45;
  controls.enabled = false;
  controls.target.set(0, 1.5, 0);
  controls.update();

  /* ---------- Post-processing: soft bloom on everything that glows ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), 0.7, 0.5, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let useBloom = true;

  /* ---------- Lights ---------- */
  const hemi = new THREE.HemisphereLight(0x7b86ff, 0x1a1033, 0.9);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xc7d0ff, 1.6);
  moon.position.set(-24, 34, 14);
  scene.add(moon);
  const flash = new THREE.PointLight(0xd6e0ff, 0, 140, 1.2);
  scene.add(flash);

  /* ---------- Island ---------- */
  const island = new THREE.Group();
  scene.add(island);
  {
    const profile = [[0, 1.15], [4, 1.3], [8, 1.18], [10.7, 0.9], [12, 0.25], [11.7, -0.9], [10.2, -2.7],
      [7.8, -5.3], [5.2, -8.1], [2.8, -10.9], [0.7, -13.3], [0, -14]].map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(profile, 48);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();
    const cols = [];
    const cTop = new THREE.Color(0x1b3657), cTop2 = new THREE.Color(0x24507a);
    const cRim = new THREE.Color(0x2c2f6a), cLow = new THREE.Color(0x1c1546), cTip = new THREE.Color(0x0b0820);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = hash3(r2(v.x), r2(v.y), r2(v.z));
      const m = hash3(r2(v.z), r2(v.x), r2(v.y));
      const rad = Math.hypot(v.x, v.z);
      if (v.y > 0.6 && rad < 10.8) {
        v.y += (n - 0.5) * 0.24;
      } else {
        const k = 1 + (n - 0.5) * 0.13;
        v.x *= k; v.z *= k;
        v.y += (m - 0.5) * 0.8;
      }
      pos.setXYZ(i, v.x, v.y, v.z);
      if (v.y > 0.55) c.copy(cTop).lerp(cTop2, n);
      else if (v.y > -1.6) c.copy(cRim).lerp(cTop, m * 0.3);
      else c.copy(cLow).lerp(cTip, clamp((-v.y - 1.6) / 12, 0, 1));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
    island.add(rock);

    // neon edge along the rim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(11.95, 0.05, 6, 120),
      new THREE.MeshBasicMaterial({ color: glow(0x6366f1, 2.2) })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.35;
    island.add(rim);

    // glowing shards hanging under the island
    const shardGeo = new THREE.OctahedronGeometry(0.35, 0);
    for (let i = 0; i < 9; i++) {
      const a = range(0, Math.PI * 2), r = range(2, 8);
      const shard = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ color: glow(PALETTE[i % PALETTE.length], 1.8) }));
      shard.position.set(Math.cos(a) * r, -range(4, 10) + r * 0.3, Math.sin(a) * r);
      shard.scale.set(1, range(1.6, 2.6), 1);
      island.add(shard);
    }
  }

  /* ---------- Station positions (one per project) ---------- */
  const N = projects.length;
  const OVERVIEW_R = 33, OVERVIEW_Y = 19;
  const RING = 7.4;
  const stationAngle = (i) => (i / N) * Math.PI * 2 + 0.35;
  const stationXZ = (i) => new THREE.Vector2(Math.cos(stationAngle(i)) * RING, Math.sin(stationAngle(i)) * RING);

  /* ---------- Trees and rocks ---------- */
  {
    const trunkGeo = new THREE.CylinderGeometry(0.07, 0.1, 0.5, 5);
    const coneGeo = new THREE.ConeGeometry(0.55, 1.6, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2a55, flatShading: true });
    const leafMats = [0x1f5566, 0x1b4a63, 0x245e6e].map((c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 }));
    const rockGeo = new THREE.DodecahedronGeometry(0.4, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x353b6e, flatShading: true });
    const spots = [];
    let tries = 0;
    while (spots.length < 22 && tries++ < 800) {
      const a = range(0, Math.PI * 2), r = range(2.6, 10.2);
      const p = new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
      let ok = true;
      for (let i = 0; i < N && ok; i++) if (p.distanceTo(stationXZ(i)) < 2.1) ok = false;
      for (const s of spots) if (p.distanceTo(s) < 1.1) ok = false;
      if (ok) spots.push(p);
    }
    spots.forEach((p, i) => {
      if (i % 4 === 3) {
        const rk = new THREE.Mesh(rockGeo, rockMat);
        rk.position.set(p.x, 1.25, p.y);
        rk.scale.setScalar(range(0.7, 1.5));
        rk.rotation.set(rand() * 3, rand() * 3, 0);
        island.add(rk);
        return;
      }
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.25;
      const cone = new THREE.Mesh(coneGeo, leafMats[i % 3]);
      cone.position.y = 1.2;
      t.add(trunk, cone);
      const s = range(0.75, 1.35);
      t.scale.set(s, s * range(0.9, 1.3), s);
      t.position.set(p.x, 1.15, p.y);
      t.rotation.y = rand() * 3;
      island.add(t);
    });
  }

  /* ---------- Sensor tower in the middle ---------- */
  const towerHead = new THREE.Vector3(0, 7.4, 0);
  const pulses = [];
  {
    const steel = new THREE.MeshStandardMaterial({ color: 0x3b4392, metalness: 0.55, roughness: 0.4, flatShading: true });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.6, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0x2a2f6e, flatShading: true }));
    base.position.y = 1.55;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 5.4, 8), steel);
    mast.position.y = 1.9 + 2.7;
    scene.add(base, mast);
    [3.2, 4.6, 5.9].forEach((y, i) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4 - i * 0.3, 0.06, 0.06), steel);
      arm.position.y = y;
      arm.rotation.y = i * 1.1;
      scene.add(arm);
    });
    const head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xc084fc, emissiveIntensity: 3.2, flatShading: true })
    );
    head.position.copy(towerHead);
    scene.add(head);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.035, 6, 64), new THREE.MeshBasicMaterial({ color: glow(0xa78bfa, 2.5) }));
    halo.position.copy(towerHead);
    scene.add(halo);
    const towerLight = new THREE.PointLight(0xa855f7, 60, 30, 1.6);
    towerLight.position.copy(towerHead);
    scene.add(towerLight);
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 64);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color: glow(0xa78bfa, 2), transparent: true, opacity: 0, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending
      }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(towerHead);
      scene.add(ring);
      pulses.push({ ring, offset: i / 3 });
    }
    scene.userData.tower = { head, halo };
  }

  /* ---------- Stations ---------- */
  const stations = [];
  const hitMeshes = [];
  const hitGeo = new THREE.CylinderGeometry(1.3, 1.3, 4, 8);
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
  const baseGeo = new THREE.CylinderGeometry(0.95, 1.1, 0.45, 6);
  const pillarGeo = new THREE.CylinderGeometry(0.1, 0.15, 1.3, 6);
  const crystalGeo = new THREE.OctahedronGeometry(0.55, 0);
  const padGeo = new THREE.RingGeometry(1.2, 1.38, 6);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x2a3168, flatShading: true, metalness: 0.3, roughness: 0.6 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x404a9a, flatShading: true, metalness: 0.5 });
  const labelsBox = $('#labels');

  projects.forEach((p, i) => {
    const color = PALETTE[i % PALETTE.length];
    const xz = stationXZ(i);
    const g = new THREE.Group();
    g.position.set(xz.x, 1.2, xz.y);
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.2;
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.y = 1.0;
    const crystalMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.85, flatShading: true, roughness: 0.3, metalness: 0.1 });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.scale.set(1, 1.55, 1);
    crystal.position.y = 2.25;
    const pad = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ color: glow(color, 1.6), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.46;
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.y = 1.6;
    hit.userData.index = i;
    g.add(base, pillar, crystal, pad, hit);
    scene.add(g);
    hitMeshes.push(hit);

    // data link: a glowing arc from the station up to the tower, with pulses riding it
    const from = new THREE.Vector3(xz.x, 3.45, xz.y);
    const mid = from.clone().lerp(towerHead, 0.5);
    mid.y += 2.6;
    const curve = new THREE.QuadraticBezierCurve3(from, mid, towerHead.clone());
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)),
      new THREE.LineBasicMaterial({ color: glow(color, 1.2), transparent: true, opacity: 0.32 })
    );
    scene.add(line);
    const dots = [0, 0.5].map(() => {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: glow(color, 3) }));
      scene.add(d);
      return d;
    });

    // HTML label that follows the station on screen
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'label';
    btn.style.setProperty('--c', '#' + new THREE.Color(color).getHexString());
    btn.innerHTML = '<span class="label__cat"></span><span class="label__name"></span>';
    btn.querySelector('.label__cat').textContent = p.cat;
    btn.querySelector('.label__name').textContent = p.short;
    btn.setAttribute('aria-label', p.name + ': open project');
    btn.tabIndex = -1;
    btn.addEventListener('click', () => select(i));
    btn.addEventListener('pointerenter', () => setHover(i));
    btn.addEventListener('pointerleave', () => setHover(-1));
    labelsBox.appendChild(btn);

    stations.push({ group: g, crystal, crystalMat, pad, curve, dots, line, label: btn, color, phase: rand() * 6, hover: 0 });
  });

  /* ---------- Sky: stars, clouds, data ocean, drifting motes ---------- */
  {
    const n = 1400, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rand(), th = rand() * Math.PI * 2, phi = Math.acos(1 - u * 1.15);
      const r = range(110, 170);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(th);
      arr[i * 3 + 1] = r * Math.cos(phi) - 10;
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(th);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc7d2fe, size: 0.9, sizeAttenuation: true, fog: false, transparent: true, opacity: 0.85, depthWrite: false })));

    const grid = new THREE.GridHelper(520, 104, 0x6366f1, 0x2e3380);
    grid.material.transparent = true;
    grid.material.opacity = 0.45;
    grid.position.y = -18;
    scene.add(grid);
  }

  const motes = (() => {
    const n = 220, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, r = range(3, 20);
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = range(-16, 10);
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: glow(0xa78bfa, 1.6), size: 0.11, transparent: true, opacity: 0.8, depthWrite: false }));
    scene.add(pts);
    return pts;
  })();

  const sky = new THREE.Group();
  scene.add(sky);
  const clouds = [];
  {
    const puff = new THREE.IcosahedronGeometry(1.25, 0);
    for (let i = 0; i < 7; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x1b1f45, emissive: 0x070818, flatShading: true, roughness: 1, transparent: true, opacity: 0.9 });
      const cg = new THREE.Group();
      const parts = 7 + Math.floor(rand() * 5);
      for (let k = 0; k < parts; k++) {
        const m = new THREE.Mesh(puff, mat);
        m.position.set(range(-2.8, 2.8), range(-0.3, 0.6), range(-1.4, 1.4));
        m.scale.setScalar(range(0.5, 1.15));
        m.rotation.set(rand() * 3, rand() * 3, 0);
        cg.add(m);
      }
      const a = (i / 7) * Math.PI * 2 + range(-0.3, 0.3), r = range(9, 19);
      cg.position.set(Math.cos(a) * r, range(16, 20), Math.sin(a) * r);
      cg.rotation.y = rand() * 3;
      sky.add(cg);
      clouds.push({ group: cg, mat, bob: rand() * 6, flash: 0 });
    }
  }

  /* ---------- Skills orbiting the island ---------- */
  const SKILLS = ['Python', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'XGBoost', 'ConvLSTM', 'OpenCV', 'YOLO',
    'Transformers', 'Whisper', 'FastAPI', 'MQTT', 'Docker', 'PostgreSQL', 'Raspberry Pi', 'ONNX Runtime'];
  const skillRing = new THREE.Group();
  skillRing.position.y = 8;
  scene.add(skillRing);
  function buildSkills() {
    SKILLS.forEach((name, i) => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.font = '600 52px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const grad = ctx.createLinearGradient(80, 0, 432, 0);
      grad.addColorStop(0, '#a5b4fc');
      grad.addColorStop(0.5, '#d8b4fe');
      grad.addColorStop(1, '#f9a8d4');
      ctx.shadowColor = 'rgba(168, 85, 247, 0.9)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = grad;
      ctx.fillText(name, 256, 64);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 }));
      const a = (i / SKILLS.length) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 18.5, Math.sin(i * 1.7) * 1.4, Math.sin(a) * 18.5);
      sp.scale.set(3.6, 0.9, 1);
      skillRing.add(sp);
    });
  }
  (document.fonts && document.fonts.load ? document.fonts.load('600 52px "JetBrains Mono"') : Promise.resolve())
    .catch(() => {}).then(buildSkills);

  /* ---------- Drone ---------- */
  const drone = new THREE.Group();
  const rotors = [];
  {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d2147, metalness: 0.6, roughness: 0.35, flatShading: true });
    const bodyM = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), dark);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 1.2 }));
    dome.position.y = 0.08;
    drone.add(bodyM, dome);
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0xc7d2fe, transparent: true, opacity: 0.35, depthWrite: false });
    const rotorGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.015, 18);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz], k) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.07), dark);
      arm.position.set(sx * 0.42, 0, sz * 0.42);
      arm.rotation.y = sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4;
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.set(sx * 0.62, 0.08, sz * 0.62);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: glow(k < 2 ? 0x60a5fa : 0xf472b6, 3) }));
      led.position.set(sx * 0.62, -0.05, sz * 0.62);
      drone.add(arm, rotor, led);
      rotors.push(rotor);
    });
    drone.scale.setScalar(1.1);
    scene.add(drone);
  }
  const droneState = { mode: 'idle', angle: 0, curve: null, t0: 0, dur: 1.6, hoverAt: new THREE.Vector3() };
  const dronePrev = new THREE.Vector3();

  function idlePoint(angle, time) {
    return new THREE.Vector3(Math.cos(angle) * 3.4, 5.4 + Math.sin(time * 2) * 0.15, Math.sin(angle) * 3.4);
  }
  function flyDrone(to, mode) {
    const from = drone.position.clone();
    const mid = from.clone().lerp(to, 0.5);
    mid.y = Math.max(from.y, to.y) + 2.2;
    droneState.curve = new THREE.CatmullRomCurve3([from, mid, to]);
    droneState.t0 = clock.elapsedTime;
    droneState.dur = clamp(from.distanceTo(to) / 7, 0.9, 1.8);
    droneState.mode = 'flying';
    droneState.next = mode;
    droneState.hoverAt.copy(to);
  }

  /* =====================================================================
     Interaction
     ===================================================================== */
  const intro = $('#intro');
  const panel = $('#panel');
  const panelBody = $('#panelBody');
  const panelOrg = $('#panelOrg');
  const dock = $('#dock');
  const hint = $('#hint');
  let current = -1;
  let hovered = -1;
  let exploring = false;
  let lastInteraction = 0;

  // camera tween
  let camTween = null;
  function flyCamera(pos, target, dur = 1.4) {
    camTween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, start: clock.elapsedTime, dur };
    controls.enabled = false;
    controls.autoRotate = false;
  }

  // screen offset so the island isn't hidden behind the intro or the panel
  const view = { x: 0, y: 0, tx: 0, ty: 0 };
  function updateViewTarget() {
    if (!exploring) {
      view.tx = isNarrow() ? 0 : -W() * 0.17;
      view.ty = isNarrow() ? H() * 0.2 : 0;
    } else if (current >= 0) {
      view.tx = isNarrow() ? 0 : Math.min(460, W() * 0.34) / 2;
      view.ty = isNarrow() ? Math.min(H() * 0.6, panel.offsetHeight || H() * 0.5) / 2 : 0;
    } else {
      view.tx = 0;
      view.ty = 0;
    }
  }

  // dock buttons
  const dockBtns = [];
  {
    const add = (label, i, color) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dock__btn';
      b.innerHTML = (color ? '<i style="--c:#' + new THREE.Color(color).getHexString() + '"></i>' : '') + '<span></span>';
      b.querySelector('span').textContent = label;
      b.addEventListener('click', () => (i < 0 ? overview() : select(i)));
      dock.appendChild(b);
      dockBtns.push(b);
    };
    add('Whole island', -1);
    projects.forEach((p, i) => add(p.short, i, stations[i].color));
  }
  function syncUI() {
    dockBtns.forEach((b, k) => b.setAttribute('aria-current', String(k - 1 === current)));
    stations.forEach((s, k) => s.label.classList.toggle('is-active', k === current));
    const active = dockBtns[current + 1];
    if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function select(i) {
    if (!exploring) beginExplore(true);
    i = (i + N) % N;
    current = i;
    const s = stations[i];
    const p = s.group.position;
    const dir = new THREE.Vector3(p.x, 0, p.z).normalize();
    const camPos = new THREE.Vector3(p.x + dir.x * 11.5, 7.6, p.z + dir.z * 11.5);
    flyCamera(camPos, new THREE.Vector3(p.x - dir.x * 1.2, 2.4, p.z - dir.z * 1.2), 1.5);
    flyDrone(new THREE.Vector3(p.x - dir.x * 0.6, 5.9, p.z - dir.z * 0.6), 'hover');
    openPanel(i);
    syncUI();
    lastInteraction = clock.elapsedTime;
  }

  function overview() {
    current = -1;
    closePanel();
    const az = Math.atan2(camera.position.z, camera.position.x);
    flyCamera(new THREE.Vector3(Math.cos(az) * OVERVIEW_R, OVERVIEW_Y, Math.sin(az) * OVERVIEW_R), new THREE.Vector3(0, 1.5, 0), 1.4);
    flyDrone(idlePoint(droneState.angle, clock.elapsedTime), 'idle');
    syncUI();
    lastInteraction = clock.elapsedTime;
  }

  function openPanel(i) {
    const p = projects[i];
    panelOrg.textContent = p.org + (p.year ? ' · ' + p.year : '');
    panelBody.innerHTML = p.html;
    const card = panelBody.firstElementChild;
    if (card) {
      card.querySelectorAll('details').forEach((d) => { d.open = true; });
      const t = card.querySelector('.xp-project__title');
      if (t) t.id = 'panelTitle';
    }
    const more = document.createElement('a');
    more.className = 'panel__more';
    more.href = 'experience.html';
    more.textContent = 'See it with the rest of my experience →';
    panelBody.appendChild(more);
    panelBody.scrollTop = 0;
    panelBody.classList.remove('is-in');
    void panelBody.offsetWidth;
    panelBody.classList.add('is-in');
    panel.setAttribute('aria-labelledby', 'panelTitle');
    if (panel.hidden) {
      panel.hidden = false;
      requestAnimationFrame(() => panel.classList.add('is-open'));
    }
    body.classList.add('has-panel');
    setTimeout(updateViewTarget, 60);
    updateViewTarget();
  }
  function closePanel() {
    panel.classList.remove('is-open');
    body.classList.remove('has-panel');
    setTimeout(() => { if (current < 0) panel.hidden = true; }, 420);
    updateViewTarget();
  }

  $('#panelPrev').addEventListener('click', () => select(current - 1));
  $('#panelNext').addEventListener('click', () => select(current + 1));
  $('#panelClose').addEventListener('click', () => { overview(); dockBtns[0].focus(); });

  function beginExplore(skipCamera) {
    if (exploring) return;
    exploring = true;
    body.classList.add('is-exploring');
    $('#labels').classList.remove('is-hidden');
    dock.hidden = false;
    hint.hidden = false;
    stations.forEach((s) => { s.label.tabIndex = 0; });
    setTimeout(() => { intro.hidden = true; }, 800);
    updateViewTarget();
    if (!skipCamera) {
      const az = Math.atan2(camera.position.z, camera.position.x);
      flyCamera(new THREE.Vector3(Math.cos(az) * OVERVIEW_R, OVERVIEW_Y, Math.sin(az) * OVERVIEW_R), new THREE.Vector3(0, 1.5, 0), 1.8);
    }
    lastInteraction = clock.elapsedTime;
    setTimeout(() => hint.classList.add('is-gone'), 9000);
  }
  const startBtn = $('#startBtn');
  startBtn.addEventListener('click', () => {
    beginExplore(false);
    setTimeout(() => dockBtns[0] && dockBtns[0].focus({ preventScroll: true }), 900);
  });

  // picking with the pointer (a tap or click that is not a drag)
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(hitMeshes, false)[0];
    return hit ? hit.object.userData.index : -1;
  }
  function setHover(i) {
    if (i === hovered) return;
    hovered = i;
    stations.forEach((s, k) => s.label.classList.toggle('is-hover', k === i));
    body.classList.toggle('is-hovering', i >= 0);
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    lastInteraction = clock.elapsedTime;
    hint.classList.add('is-gone');
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved > 6 || !quick || !exploring) return;
    const i = pick(e.clientX, e.clientY);
    if (i >= 0) select(i);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !exploring || down) return;
    setHover(pick(e.clientX, e.clientY));
  });
  canvas.addEventListener('pointerleave', () => setHover(-1));
  controls.addEventListener('start', () => { lastInteraction = clock.elapsedTime; controls.autoRotate = false; });

  document.addEventListener('keydown', (e) => {
    if (!exploring || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape' && current >= 0) { e.preventDefault(); overview(); dockBtns[0].focus(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); select(current + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); select(current < 0 ? N - 1 : current - 1); }
  });

  /* ---------- Lightning ---------- */
  const bolts = [];
  let nextStrike = 1.6;
  let flashLevel = 0;
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.9, 1.05, 48);
  function boltPath(a, b, rough) {
    let pts = [a.clone(), b.clone()];
    for (let it = 0; it < 5; it++) {
      const next = [];
      for (let k = 0; k < pts.length - 1; k++) {
        const p = pts[k], q = pts[k + 1];
        const m = p.clone().lerp(q, 0.5);
        const len = p.distanceTo(q);
        m.x += (Math.random() - 0.5) * len * rough;
        m.z += (Math.random() - 0.5) * len * rough;
        m.y += (Math.random() - 0.5) * len * 0.12;
        next.push(p, m);
      }
      next.push(pts[pts.length - 1]);
      pts = next;
    }
    return pts;
  }
  function addBoltMesh(pts, radius, group) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05);
    const geo = new THREE.TubeGeometry(curve, pts.length * 2, radius, 4, false);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: glow(0xdbe4ff, 7), transparent: true, opacity: 1, fog: false }));
    group.add(mesh);
  }
  function strike() {
    const c = clouds[Math.floor(Math.random() * clouds.length)];
    const from = new THREE.Vector3();
    c.group.getWorldPosition(from);
    from.y -= 0.8;
    const roll = Math.random();
    let to;
    let detected = false;
    if (roll < 0.25) { to = towerHead.clone().add(new THREE.Vector3(0, 0.5, 0)); detected = true; }
    else if (roll < 0.6) {
      const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 7.5;
      to = new THREE.Vector3(Math.cos(a) * r, 1.3, Math.sin(a) * r);
      detected = true;
    } else {
      const a = Math.atan2(from.z, from.x) + (Math.random() - 0.5) * 1.2, r = 14 + Math.random() * 9;
      to = new THREE.Vector3(Math.cos(a) * r, -6 - Math.random() * 8, Math.sin(a) * r);
    }
    const group = new THREE.Group();
    const main = boltPath(from, to, 0.32);
    addBoltMesh(main, 0.07, group);
    const branches = 1 + Math.floor(Math.random() * 2);
    for (let k = 0; k < branches; k++) {
      const start = main[Math.floor(main.length * (0.2 + Math.random() * 0.4))];
      const end = start.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, -2 - Math.random() * 4, (Math.random() - 0.5) * 6));
      addBoltMesh(boltPath(start, end, 0.4).slice(0, 14), 0.035, group);
    }
    scene.add(group);
    bolts.push({ group, born: clock.elapsedTime });
    flash.position.copy(from);
    flashLevel = 1;
    c.flash = 1;
    if (detected) {
      const rp = new THREE.Mesh(rippleGeo, new THREE.MeshBasicMaterial({ color: glow(0x93c5fd, 2.5), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      rp.rotation.x = -Math.PI / 2;
      rp.position.set(to.x, Math.max(1.35, to.y - 0.4), to.z);
      scene.add(rp);
      ripples.push({ mesh: rp, born: clock.elapsedTime });
    }
  }

  /* =====================================================================
     Loop
     ===================================================================== */
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();
  const labelPos = new THREE.Vector3();
  let frames = 0, fpsT0 = 0, qualityChecks = 0, running = true;

  function resize() {
    const w = W(), h = H();
    camera.aspect = w / h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    updateViewTarget();
  }
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); requestAnimationFrame(loop); }
  });

  function loop() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // camera tween
    if (camTween) {
      const k = easeInOut(clamp((t - camTween.start) / camTween.dur, 0, 1));
      camera.position.lerpVectors(camTween.p0, camTween.p1, k);
      controls.target.lerpVectors(camTween.t0, camTween.t1, k);
      if (k >= 1) { camTween = null; controls.enabled = exploring; }
    }
    if (exploring && !camTween && current < 0 && !reduceMotion && t - lastInteraction > 5) controls.autoRotate = true;
    controls.update();

    // keep the island clear of the intro text / the open panel
    view.x += (view.tx - view.x) * Math.min(1, dt * 4);
    view.y += (view.ty - view.y) * Math.min(1, dt * 4);
    if (Math.abs(view.x) > 0.5 || Math.abs(view.y) > 0.5) camera.setViewOffset(W(), H(), view.x, view.y, W(), H());
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();

    // tower: pulsing broadcast rings
    const tw = scene.userData.tower;
    tw.halo.rotation.x = t * 0.7;
    tw.halo.rotation.y = t * 0.45;
    tw.head.rotation.y = t * 0.6;
    pulses.forEach((pl) => {
      const k = (t / 3 + pl.offset) % 1;
      pl.ring.scale.setScalar(1 + k * 5.5);
      pl.ring.material.opacity = (1 - k) * (1 - k) * 0.4;
    });

    // stations: floating crystals, data pulses, hover/selected glow
    stations.forEach((s, i) => {
      const target = i === current ? 1 : i === hovered ? 0.7 : 0;
      s.hover += (target - s.hover) * Math.min(1, dt * 6);
      s.crystal.position.y = 2.25 + Math.sin(t * 1.6 + s.phase) * 0.16;
      s.crystal.rotation.y = t * 0.8 + s.phase;
      s.crystal.scale.set(1 + s.hover * 0.2, 1.55 + s.hover * 0.3, 1 + s.hover * 0.2);
      s.crystalMat.emissiveIntensity = 0.85 + s.hover * 0.55 + (i === current ? Math.sin(t * 4) * 0.2 : 0);
      s.pad.material.opacity = 0.55 + s.hover * 0.45;
      s.pad.rotation.z = t * 0.3;
      s.line.material.opacity = 0.26 + s.hover * 0.5;
      s.dots.forEach((d, k) => {
        const u = (t * 0.32 + k * 0.5 + s.phase * 0.1) % 1;
        s.curve.getPoint(u, d.position);
      });
      // label on screen
      labelPos.set(s.group.position.x, 4.05, s.group.position.z);
      tmp.copy(labelPos).project(camera);
      const el = s.label;
      if (tmp.z > 1 || !exploring) { el.style.opacity = '0'; return; }
      const x = (tmp.x * 0.5 + 0.5) * W();
      const y = (-tmp.y * 0.5 + 0.5) * H();
      const dist = camera.position.distanceTo(labelPos);
      const near = clamp(1.25 - (dist - 10) / 40, 0.45, 1);
      el.style.opacity = String(i === current || i === hovered ? 1 : near);
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)';
      el.style.zIndex = String(1000 - Math.round(dist * 10));
    });

    // drone
    rotors.forEach((r, k) => { r.rotation.y += dt * (k % 2 ? 38 : -38); });
    dronePrev.copy(drone.position);
    if (droneState.mode === 'flying') {
      const k = clamp((t - droneState.t0) / droneState.dur, 0, 1);
      droneState.curve.getPoint(easeInOut(k), drone.position);
      if (k >= 1) droneState.mode = droneState.next;
    } else if (droneState.mode === 'hover') {
      drone.position.set(droneState.hoverAt.x, droneState.hoverAt.y + Math.sin(t * 2.2) * 0.12, droneState.hoverAt.z);
    } else {
      droneState.angle += dt * 0.45;
      drone.position.copy(idlePoint(droneState.angle, t));
    }
    const vx = drone.position.x - dronePrev.x, vz = drone.position.z - dronePrev.z;
    const speed = Math.hypot(vx, vz) / Math.max(dt, 1e-3);
    if (speed > 0.05) {
      const yaw = Math.atan2(vx, vz);
      let d = yaw - drone.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      drone.rotation.y += d * Math.min(1, dt * 6);
    }
    drone.rotation.x += (clamp(speed * 0.04, 0, 0.35) - drone.rotation.x) * Math.min(1, dt * 5);

    // sky
    sky.rotation.y = t * 0.012;
    clouds.forEach((c) => {
      c.group.position.y += Math.sin(t * 0.5 + c.bob) * 0.002;
      c.flash = Math.max(0, c.flash - dt * 3);
      c.mat.emissive.setRGB(0.03 + c.flash * 0.5, 0.03 + c.flash * 0.55, 0.09 + c.flash * 0.8);
    });
    skillRing.rotation.y = -t * 0.05;
    skillRing.children.forEach((sp) => {
      sp.getWorldPosition(tmp);
      sp.material.opacity = clamp((camera.position.distanceTo(tmp) - 9) / 16, 0, 0.85);
    });
    const mp = motes.geometry.attributes.position;
    for (let k = 0; k < mp.count; k++) {
      let yy = mp.getY(k) + dt * 0.35;
      if (yy > 10) yy = -16;
      mp.setY(k, yy);
    }
    mp.needsUpdate = true;

    // lightning
    if (!reduceMotion) {
      nextStrike -= dt;
      if (nextStrike <= 0) { strike(); nextStrike = 2.8 + Math.random() * 5; }
    }
    for (let k = bolts.length - 1; k >= 0; k--) {
      const b = bolts[k], age = t - b.born;
      const on = age < 0.07 || (age > 0.11 && age < 0.22) || (age > 0.26 && age < 0.42);
      b.group.visible = on;
      b.group.children.forEach((m) => { m.material.opacity = clamp(1 - age / 0.5, 0, 1); });
      if (age > 0.5) {
        b.group.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
        scene.remove(b.group);
        bolts.splice(k, 1);
      }
    }
    for (let k = ripples.length - 1; k >= 0; k--) {
      const r = ripples[k], age = t - r.born;
      r.mesh.scale.setScalar(1 + age * 6);
      r.mesh.material.opacity = clamp(0.9 - age * 0.75, 0, 1);
      if (age > 1.2) { r.mesh.material.dispose(); scene.remove(r.mesh); ripples.splice(k, 1); }
    }
    flashLevel = Math.max(0, flashLevel - dt * 2.6);
    const flicker = bolts.length ? (Math.random() * 0.5 + 0.5) : 1;
    flash.intensity = flashLevel * flashLevel * 420 * flicker;
    scene.background.copy(BG).lerp(BG_FLASH, flashLevel * 0.4);
    scene.fog.color.copy(scene.background);
    hemi.intensity = 0.9 + flashLevel * 0.5;

    if (useBloom) composer.render();
    else renderer.render(scene, camera);

    // adaptive quality: lower the cost on slow devices
    frames++;
    if (t - fpsT0 > 3 && qualityChecks < 2) {
      const fps = frames / (t - fpsT0);
      if (fps < 28) {
        if (dpr > 1) { dpr = 1; renderer.setPixelRatio(1); composer.setPixelRatio(1); resize(); }
        else if (useBloom) useBloom = false;
      }
      qualityChecks++;
      frames = 0;
      fpsT0 = t;
    }
    requestAnimationFrame(loop);
  }

  resize();
  requestAnimationFrame(loop);
  return { ready: true };
}

/* =====================================================================
   Boot
   ===================================================================== */
/* "Classic site" goes back to the classic page the visitor came from */
(function classicBack() {
  try {
    if (!document.referrer) return;
    const r = new URL(document.referrer);
    if (r.origin !== location.origin) return;
    const dir = location.pathname.replace(/[^/]*$/, '');
    const m = /^(index|about|skills|experience|projects|education|contact)\.html$/.exec(r.pathname.slice(dir.length));
    if (!m || m[1] === 'index') return;
    document.querySelectorAll('a[data-classic]').forEach((a) => { a.href = m[0]; });
  } catch (e) { /* keep the default link */ }
})();

(async function boot() {
  if (reduceMotion) {
    showFallback('Your device is set to reduce motion, so the 3D island stays off. Everything is on the classic site.');
    return;
  }
  if (!webglAvailable()) {
    showFallback("This browser or device can't show 3D (WebGL is off). Everything is on the classic site.");
    return;
  }
  try {
    const projects = await loadProjects();
    start(projects);
    const btn = $('#startBtn');
    $('#startLabel').textContent = 'Explore the island';
    btn.disabled = false;
  } catch (err) {
    console.error(err);
    showFallback("The 3D island couldn't load here. Everything is on the classic site.");
  }
})();
