// ANTIGRAVITY × IRON MAN — 3D boot animation
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createAudio } from './audio.js';
import { createHud, LOG_TIMES } from './hud.js';

// ───────────────────────── helpers ─────────────────────────
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
let seed = 1337;
const rand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * ((seed - 1) / 2147483646); };
const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += rand(); return s / 2 - 1; };

const params = new URLSearchParams(location.search);
const AUTO = params.has('auto');
const MUTE = params.has('mute');
const CAPTURE = params.has('capture');
const FREEZE = params.has('t') ? parseFloat(params.get('t')) : (CAPTURE ? 0 : null);
const GLOW_GAIN = 0.85;

// Timeline (seconds)
const T = {
  assemble: 1.2,
  powerUp: 3.6,
  boom: 6.0,
  logo: 6.3,
  logoCrisp: 7.6,
  fadeOut: 9.7,
  end: 10.7,
};

// Palette
const CYAN = new THREE.Color(0x46e6ff);
const ICE = new THREE.Color(0xc8fbff);
const GOLD = new THREE.Color(0xffb02e);
const RED = new THREE.Color(0xff2a18);

// ───────────────────────── renderer / scene ─────────────────────────
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: FREEZE !== null });
const PR = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(PR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x010308);
scene.fog = new THREE.FogExp2(0x010308, 0.018);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.16;

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 300);

scene.add(new THREE.HemisphereLight(0x6fbfff, 0x080410, 0.35));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
keyLight.position.set(-5, 6, 8);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0xff3020, 3.0); // Iron-Man red rim
rimLight.position.set(7, -3, -5);
scene.add(rimLight);
const goldLight = new THREE.DirectionalLight(0xffb040, 1.2);
goldLight.position.set(-6, -4, 3);
scene.add(goldLight);

// glow (HDR emissive) material registry
const glowMats = [];
function glowMat(color, k, opts = {}) {
  const base = new THREE.Color(color);
  const m = new THREE.MeshBasicMaterial({
    color: base.clone().multiplyScalar(k),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
    ...opts,
  });
  m.userData = { base, k, part: null };
  glowMats.push(m);
  return m;
}
const metal = (hex, rough = 0.28) => new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: rough });

function radialTexture(stops, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => grd.addColorStop(o, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
}

// ───────────────────────── rig: reactor + holo rings ─────────────────────────
const rig = new THREE.Group();
scene.add(rig);
const reactor = new THREE.Group();
rig.add(reactor);
const parts = [];

function addPart(obj, delay, spread = 1) {
  obj.userData.home = { p: obj.position.clone(), r: obj.rotation.clone() };
  const ang = rand(0, Math.PI * 2);
  const dist = rand(7, 13) * spread;
  obj.userData.from = {
    p: new THREE.Vector3(Math.cos(ang) * dist, Math.sin(ang) * dist * 0.7, rand(-9, -2)),
    r: new THREE.Euler(rand(-3, 3), rand(-3, 3), rand(-4, 4)),
  };
  obj.userData.delay = delay;
  obj.userData.dur = 1.0;
  obj.userData.arrive = T.assemble + delay + 0.55;
  obj.traverse((o) => { if (o.material && o.material.userData && 'k' in o.material.userData) o.material.userData.part = obj; });
  reactor.add(obj);
  parts.push(obj);
}

// Outer housing (lathe)
{
  const prof = [[1.95, -0.22], [1.95, 0.08], [2.05, 0.2], [2.3, 0.26], [2.55, 0.2], [2.68, 0.06], [2.68, -0.22]].map(([x, y]) => new THREE.Vector2(x, y));
  const housing = new THREE.Mesh(new THREE.LatheGeometry(prof, 160), metal(0x6d7884, 0.32));
  housing.rotation.x = Math.PI / 2;
  const grp = new THREE.Group();
  grp.add(housing);
  // bolts
  const boltGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12);
  const boltMat = metal(0xd8dde4, 0.2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const b = new THREE.Mesh(boltGeo, boltMat);
    b.rotation.x = Math.PI / 2;
    b.position.set(Math.cos(a) * 2.32, Math.sin(a) * 2.32, 0.3);
    grp.add(b);
  }
  addPart(grp, 0.0, 0.6);
}
// Outer glow ring + red accent ring
{
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.82, 0.018, 8, 200), glowMat(CYAN, 2.0));
  addPart(ring, 0.25, 1.2);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.012, 8, 160), glowMat(CYAN, 1.6));
  addPart(ring2, 0.3, 1.0);
}
// Coil segments
function arcShape(r0, r1, a0, a1) {
  const s = new THREE.Shape();
  s.moveTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
  s.absarc(0, 0, r1, a0, a1, false);
  s.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
  s.absarc(0, 0, r0, a1, a0, true);
  s.closePath();
  return s;
}
const coilGlowMats = [];
{
  const n = 10;
  const copper = new THREE.MeshStandardMaterial({ color: 0xa8612a, metalness: 1, roughness: 0.38 });
  const darkMetal = metal(0x3a4048, 0.4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = (Math.PI * 2 / n) * 0.8;
    const seg = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.ExtrudeGeometry(arcShape(1.12, 1.88, a - w / 2, a + w / 2), { depth: 0.18, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 24 }),
      darkMetal,
    );
    base.position.z = -0.12;
    seg.add(base);
    // copper windings
    const wind = new THREE.Mesh(
      new THREE.ExtrudeGeometry(arcShape(1.2, 1.8, a - w * 0.42, a + w * 0.42), { depth: 0.12, bevelEnabled: false, curveSegments: 24 }),
      copper,
    );
    wind.position.z = 0.06;
    seg.add(wind);
    // glow strip
    const gm = glowMat(CYAN, 2.2);
    coilGlowMats.push(gm);
    const strip = new THREE.Mesh(new THREE.ShapeGeometry(arcShape(1.42, 1.58, a - w * 0.38, a + w * 0.38), 24), gm);
    strip.position.z = 0.19;
    seg.add(strip);
    addPart(seg, 0.45 + i * 0.09, 1.0);
  }
}
// Inner rings
{
  const inner = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.07, 16, 128), metal(0x8c96a2, 0.26));
  addPart(inner, 1.4, 0.8);
  const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.022, 8, 128), glowMat(ICE, 2.4));
  addPart(innerGlow, 1.5, 0.8);
}
// Core disc + triangle (Mark VI style)
let coreDisc, triangle;
{
  coreDisc = new THREE.Mesh(new THREE.CircleGeometry(0.93, 96), glowMat(CYAN, 0.95));
  coreDisc.position.z = -0.05;
  addPart(coreDisc, 1.55, 0.6);
  const tri = (r) => [0, 1, 2].map((i) => { const a = Math.PI / 2 + (i * Math.PI * 2) / 3; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
  const shape = new THREE.Shape(tri(0.82));
  shape.holes.push(new THREE.Path(tri(0.5)));
  triangle = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }),
    glowMat(ICE, 2.8),
  );
  triangle.position.z = 0.1;
  addPart(triangle, 1.75, 0.5);
}

// Core sprite glow + anamorphic streak
const coreSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.12, 'rgba(180,250,255,0.9)'], [0.35, 'rgba(60,200,255,0.35)'], [1, 'rgba(0,80,160,0)']]),
  color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
}));
coreSprite.position.z = 0.35;
rig.add(coreSprite);

const streakTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 32;
  const g = c.getContext('2d');
  const gx = g.createLinearGradient(0, 0, 512, 0);
  gx.addColorStop(0, 'rgba(0,0,0,0)'); gx.addColorStop(0.5, 'rgba(255,255,255,1)'); gx.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gx; g.fillRect(0, 0, 512, 32);
  g.globalCompositeOperation = 'destination-in';
  const gy = g.createLinearGradient(0, 0, 0, 32);
  gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.5, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gy; g.fillRect(0, 0, 512, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const streak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
  map: streakTex, color: new THREE.Color(0x7fe9ff).multiplyScalar(1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
}));
streak.position.z = 0.4;
rig.add(streak);

const coreLight = new THREE.PointLight(0x5ee8ff, 0, 0, 2);
coreLight.position.z = 2.6;
rig.add(coreLight);

// Holographic HUD rings around the reactor (3D)
const holo = new THREE.Group();
rig.add(holo);
const holoMats = [];
function holoMat(color, k, op = 1) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  m.userData.op = op;
  holoMats.push(m);
  return m;
}
const holoRings = [];
{
  // tick ring
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.018, 0.16), holoMat(CYAN, 1.8, 0.9), 180);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const big = i % 15 === 0;
    p.set(Math.cos(a) * 3.35, Math.sin(a) * 3.35, 0);
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a - Math.PI / 2);
    s.set(big ? 2 : 1, big ? 2.2 : 1, 1);
    ticks.setMatrixAt(i, m4.compose(p, q, s));
  }
  const tg = new THREE.Group(); tg.add(ticks); tg.userData.speed = 0.12;
  holo.add(tg); holoRings.push(tg);

  const arcDefs = [
    [3.7, 0.05, CYAN, 1.6, 0.85, -0.3, 6],
    [4.05, 0.012, ICE, 2.0, 0.9, 0.22, 3],
    [4.5, 0.09, CYAN, 1.0, 0.5, -0.12, 4],
    [5.2, 0.02, GOLD, 2.2, 0.9, 0.08, 2],
    [5.6, 0.035, CYAN, 1.2, 0.6, -0.06, 8],
    [3.95, 0.03, RED, 2.6, 0.9, 0.4, 1],
  ];
  arcDefs.forEach(([r, w, col, k, op, speed, nArcs]) => {
    const g = new THREE.Group();
    for (let i = 0; i < nArcs; i++) {
      const start = (i / nArcs) * Math.PI * 2 + rand(0, 0.4);
      const len = (Math.PI * 2 / nArcs) * rand(0.35, 0.8);
      g.add(new THREE.Mesh(new THREE.RingGeometry(r, r + w, 96, 1, start, len), holoMat(col, k, op)));
    }
    g.userData.speed = speed;
    g.position.z = rand(-0.6, 0.3);
    holo.add(g); holoRings.push(g);
  });
  // dashed circle
  const pts = new THREE.EllipseCurve(0, 0, 4.85, 4.85, 0, Math.PI * 2).getPoints(256).map((v) => new THREE.Vector3(v.x, v.y, 0));
  const dashed = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: new THREE.Color(CYAN).multiplyScalar(2), dashSize: 0.12, gapSize: 0.1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  dashed.computeLineDistances();
  dashed.material.userData.op = 0.8;
  holoMats.push(dashed.material);
  const dg = new THREE.Group(); dg.add(dashed); dg.userData.speed = -0.05;
  holo.add(dg); holoRings.push(dg);
}
// Gyroscope rings (tilted, true 3D)
const gyros = [];
[[3.0, 0.9, 0.3, CYAN], [3.25, -0.7, 1.2, GOLD], [2.95, 1.35, -0.6, ICE]].forEach(([r, tx, ty, col], i) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 220), holoMat(col, 2.2, 0.8));
  const piv = new THREE.Group();
  piv.rotation.set(tx, ty, 0);
  piv.add(m);
  piv.userData.speed = 0.5 + i * 0.25;
  holo.add(piv);
  gyros.push(piv);
});

// Lightning arcs
const bolts = [];
{
  const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(ICE).multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 9; i++) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3));
    const l = new THREE.Line(geo, mat);
    l.frustumCulled = false;
    rig.add(l);
    bolts.push(l);
  }
}
function regenBolt(l, power, rnd) {
  const arr = l.geometry.attributes.position.array;
  const a0 = rnd() * Math.PI * 2;
  const r0 = 0.95, r1 = lerp(1.9, 3.4, rnd());
  const a1 = a0 + (rnd() - 0.5) * 1.2;
  const n = arr.length / 3;
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const a = lerp(a0, a1, f), r = lerp(r0, r1, f);
    const j = (i === 0 || i === n - 1) ? 0 : 0.18 * power;
    arr[i * 3] = Math.cos(a) * r + (rnd() - 0.5) * j;
    arr[i * 3 + 1] = Math.sin(a) * r + (rnd() - 0.5) * j;
    arr[i * 3 + 2] = 0.25 + (rnd() - 0.5) * j;
  }
  l.geometry.attributes.position.needsUpdate = true;
}

// ───────────────────────── environment: grid, hex shield, stars, shockwaves ─────────────────────────
const gridMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPulse: { value: -10 }, uColor: { value: new THREE.Color(CYAN).multiplyScalar(0.9) } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `
    uniform float uTime,uOpacity,uPulse; uniform vec3 uColor; varying vec3 vW;
    float gridLine(vec2 p, float s){ vec2 g = abs(fract(p/s-.5)-.5)/fwidth(p/s); return 1.-min(min(g.x,g.y),1.); }
    void main(){
      vec2 p = vW.xz + vec2(0., uTime*1.2);
      float l = gridLine(p, 1.0)*0.6 + gridLine(p, 5.0);
      float d = length(vW.xz);
      float fade = (1.-smoothstep(4., 60., d));
      float pulse = exp(-pow((d-uPulse)*0.35, 2.)) * step(0., uPulse);
      gl_FragColor = vec4(uColor*(l*(0.3+pulse*3.) + pulse*0.2), (l*0.55+pulse*0.3)*fade*uOpacity);
    }`,
});
const grid = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), gridMat);
grid.rotation.x = -Math.PI / 2;
grid.position.y = -4.6;
scene.add(grid);

const hexMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uRadius: { value: -5 }, uBase: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, uColor: { value: new THREE.Color(CYAN).multiplyScalar(1.6) } },
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform float uRadius,uBase,uTime,uFade; uniform vec3 uColor; varying vec2 vP;
    float hx(vec2 p){ p=abs(p); return max(dot(p, normalize(vec2(1.,1.7320508))), p.x); }
    float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){
      vec2 uv = vP*1.4; vec2 r=vec2(1.,1.7320508); vec2 h=r*.5;
      vec2 a=mod(uv,r)-h; vec2 b=mod(uv-h,r)-h; vec2 gv = dot(a,a)<dot(b,b)?a:b; vec2 id = uv-gv;
      float edge = smoothstep(0.43, 0.49, hx(gv));
      float d = length(vP);
      float wave = exp(-pow((d-uRadius)*0.7, 2.)) * step(0., uRadius);
      float trail = clamp(1. - (uRadius - d)/6., 0., 1.) * step(d, uRadius) * 0.22;
      float flick = step(0.7, h21(id + floor(uTime*8.)));
      float fade = (1.-smoothstep(3., 22., d));
      float a1 = edge*(wave*1.4 + trail + uBase*0.06) + wave*flick*0.22;
      gl_FragColor = vec4(uColor, a1*fade*uFade);
    }`,
});
const hex = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), hexMat);
hex.position.z = -2.2;
scene.add(hex);

// Starfield / deep dust
{
  const n = 2500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = rand(25, 90), th = rand(0, Math.PI * 2), ph = Math.acos(rand(-1, 1));
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
    pos[i * 3 + 2] = -Math.abs(r * Math.cos(ph)) - 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  var stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x6fd8ff, size: 0.12, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(stars);
}

const shock = [0, 1, 2].map((i) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 160), new THREE.MeshBasicMaterial({
    color: new THREE.Color(i === 1 ? GOLD : i === 2 ? RED : ICE).multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  m.visible = false;
  scene.add(m);
  return m;
});

// ───────────────────────── title text (shared layout for particles + crisp plane) ─────────────────────────
const TEXT = 'ANTIGRAVITY';
const TCW = 2048, TCH = 360;
function drawTitle(g, fill) {
  g.clearRect(0, 0, TCW, TCH);
  let fs = 250;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const setF = () => { g.font = `700 ${fs}px Bahnschrift, "Arial Black", "Segoe UI", sans-serif`; try { g.letterSpacing = `${Math.round(fs * 0.12)}px`; } catch (e) {} };
  setF();
  while (g.measureText(TEXT).width > TCW * 0.92 && fs > 40) { fs -= 6; setF(); }
  g.fillStyle = fill;
  g.fillText(TEXT, TCW / 2 + fs * 0.06, TCH / 2);
}
const textWorldW = (() => {
  const D = 12.2, vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(22.5));
  return Math.min(vh * camera.aspect * 0.74, 15.5);
})();
const textWorldH = textWorldW * (TCH / TCW);
const TEXT_Z = 1.0;
const textPoints = (() => {
  const c = document.createElement('canvas'); c.width = TCW; c.height = TCH;
  const g = c.getContext('2d');
  drawTitle(g, '#fff');
  const d = g.getImageData(0, 0, TCW, TCH).data;
  const pts = [];
  for (let y = 0; y < TCH; y += 3) for (let x = 0; x < TCW; x += 3) {
    if (d[(y * TCW + x) * 4 + 3] > 140) pts.push([(x / TCW - 0.5) * textWorldW, -(y / TCH - 0.5) * textWorldH]);
  }
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  return pts;
})();
const titleTex = (() => {
  const c = document.createElement('canvas'); c.width = TCW; c.height = TCH;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, TCH * 0.2, 0, TCH * 0.8);
  grd.addColorStop(0, '#fffaf0'); grd.addColorStop(0.45, '#ffd27a'); grd.addColorStop(0.62, '#ffad3a'); grd.addColorStop(1, '#ff3d22');
  drawTitle(g, grd);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})();
const titleMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { map: { value: titleTex }, uOpacity: { value: 0 }, uSweep: { value: -1 }, uGain: { value: 1.05 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D map; uniform float uOpacity,uSweep,uGain; varying vec2 vUv;
    void main(){
      vec4 tx = texture2D(map, vUv);
      float s = exp(-pow((vUv.x - uSweep + (vUv.y-.5)*0.12)*14., 2.));
      vec3 c = tx.rgb*uGain*(1. + s*1.8) + vec3(0.6,0.9,1.)*s*tx.a*1.1;
      gl_FragColor = vec4(c, tx.a*uOpacity);
    }`,
});
const titlePlane = new THREE.Mesh(new THREE.PlaneGeometry(textWorldW, textWorldH), titleMat);
titlePlane.position.z = TEXT_Z;
scene.add(titlePlane);

// ───────────────────────── particles ─────────────────────────
const N = 10000, TEXT_N = Math.min(6500, Math.max(3000, textPoints.length));
const P = {
  pos: new Float32Array(N * 3), col: new Float32Array(N * 3), size: new Float32Array(N), alpha: new Float32Array(N),
  S: new Float32Array(N * 3), R: new Float32Array(N), A: new Float32Array(N), W: new Float32Array(N), Hh: new Float32Array(N),
  tgt: new Float32Array(N * 3), dly: new Float32Array(N), stag: new Float32Array(N), bd: new Float32Array(N * 3), base: new Float32Array(N * 3),
};
for (let i = 0; i < N; i++) {
  const th = rand(0, Math.PI * 2), ph = Math.acos(rand(-1, 1)), r = rand(9, 32);
  P.S[i * 3] = r * Math.sin(ph) * Math.cos(th);
  P.S[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.7;
  P.S[i * 3 + 2] = r * Math.cos(ph) * 0.6 - 6;
  P.R[i] = 3.0 + Math.pow(rand(), 1.5) * 5.5;
  P.A[i] = rand(0, Math.PI * 2);
  P.W[i] = rand(0.7, 1.3);
  P.Hh[i] = gauss() * 0.06 * P.R[i];
  P.stag[i] = rand(0, 0.9);
  const bt = rand(0, Math.PI * 2), bp = Math.acos(rand(-1, 1));
  P.bd[i * 3] = Math.sin(bp) * Math.cos(bt); P.bd[i * 3 + 1] = Math.sin(bp) * Math.sin(bt); P.bd[i * 3 + 2] = Math.cos(bp);
  if (i < TEXT_N) {
    const tp = textPoints[i % textPoints.length];
    const jit = i >= textPoints.length ? 0.02 : 0;
    P.tgt[i * 3] = tp[0] + gauss() * jit; P.tgt[i * 3 + 1] = tp[1] + gauss() * jit; P.tgt[i * 3 + 2] = TEXT_Z + gauss() * 0.03;
    P.dly[i] = (tp[0] / textWorldW + 0.5) * 0.55 + rand(0, 0.25);
    P.size[i] = rand(0.035, 0.06);
  } else {
    P.size[i] = rand(0.025, 0.07) * (rand() < 0.03 ? 3 : 1);
  }
  const k = rand();
  const c = k < 0.06 ? GOLD : k < 0.09 ? RED : k < 0.4 ? ICE : CYAN;
  const inten = 0.7 + rand() * 1.0;
  P.base[i * 3] = c.r * inten; P.base[i * 3 + 1] = c.g * inten; P.base[i * 3 + 2] = c.b * inten;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(P.pos, 3));
pGeo.setAttribute('aColor', new THREE.BufferAttribute(P.col, 3));
pGeo.setAttribute('aSize', new THREE.BufferAttribute(P.size, 1));
pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(P.alpha, 1));
const pMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uScale: { value: 1 } },
  vertexShader: `
    attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uScale;
    varying vec3 vC; varying float vA;
    void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
      gl_PointSize = clamp(aSize*uScale/(-mv.z), 1., 64.); vC=aColor; vA=aAlpha; }`,
  fragmentShader: `
    varying vec3 vC; varying float vA;
    void main(){ float d = length(gl_PointCoord-.5); float a = (1.-smoothstep(0., .5, d)); a*=a; gl_FragColor = vec4(vC, a*vA); }`,
});
const particles = new THREE.Points(pGeo, pMat);
particles.frustumCulled = false;
scene.add(particles);

const TILT = 1.02, cT = Math.cos(TILT), sT = Math.sin(TILT);
function spinPhase(t) { // analytic integral of angular speed
  const a = T.powerUp, b = T.boom, L = b - a;
  let I = 0;
  if (t > a) { const x = clamp((t - a) / L); I = L * (x * x * x - x * x * x * x / 2) + Math.max(0, t - b); }
  return 0.35 * t + 2.6 * I;
}
const _q = { x: 0, y: 0, z: 0 };
function diskPos(i, ph, t) {
  const r = P.R[i] * (1 - 0.28 * sstep(4.6, 5.98, t));
  const ang = P.A[i] + ph * P.W[i] * (2.2 / Math.sqrt(P.R[i]));
  const x = Math.cos(ang) * r, z0 = Math.sin(ang) * r, y0 = P.Hh[i];
  _q.x = x; _q.y = y0 * cT - z0 * sT; _q.z = y0 * sT + z0 * cT;
  return _q;
}
function updateParticles(t, fade) {
  const ph = spinPhase(t);
  const fadeIn = sstep(0.0, 1.4, t);
  const dtB = t - T.boom;
  const ex = dtB > 0 ? 1 - Math.exp(-dtB * 3.2) : 0;
  const crisp = sstep(T.logoCrisp, T.logoCrisp + 0.8, t);
  for (let i = 0; i < N; i++) {
    const i3 = i * 3;
    const d = diskPos(i, ph, t);
    let x, y, z, a = fadeIn, cr = P.base[i3], cg = P.base[i3 + 1], cb = P.base[i3 + 2];
    if (dtB <= 0) {
      const g = easeInOutCubic(clamp((t - 0.7 - P.stag[i]) / 2.7));
      const rot = (1 - g) * 2.2 + g * 0.0;
      const sx = P.S[i3], sy = P.S[i3 + 1];
      const cs = Math.cos(rot * g * 1.5), sn = Math.sin(rot * g * 1.5);
      const rx = sx * cs - sy * sn, ry = sx * sn + sy * cs;
      x = lerp(rx + Math.sin(t * 0.3 + i) * 0.3, d.x, g);
      y = lerp(ry + Math.cos(t * 0.27 + i) * 0.3, d.y, g);
      z = lerp(P.S[i3 + 2], d.z, g);
      const heat = sstep(3.6, 5.9, t) * (1 - clamp((P.R[i] - 3.0) / 2.5));
      cr = lerp(cr, 1.6, heat); cg = lerp(cg, 1.9, heat); cb = lerp(cb, 2.2, heat);
      a *= 0.75 - 0.4 * g;
    } else {
      const bx = d.x * (1 + 3.2 * ex) + P.bd[i3] * ex * 7;
      const by = d.y * (1 + 3.2 * ex) + P.bd[i3 + 1] * ex * 7;
      const bz = d.z * (1 + 2.0 * ex) + P.bd[i3 + 2] * ex * 5;
      if (i < TEXT_N) {
        const k = easeInOutCubic(clamp((dtB - 0.35 - P.dly[i]) / 1.25));
        const sh = (1 - k) * 0 + k * 0.012;
        x = lerp(bx, P.tgt[i3] + Math.sin(t * 9 + i) * sh, k);
        y = lerp(by, P.tgt[i3 + 1] + Math.cos(t * 7 + i) * sh, k);
        z = lerp(bz, P.tgt[i3 + 2], k);
        cr = lerp(cr, 1.3, k); cg = lerp(cg, 0.85, k); cb = lerp(cb, 0.3, k);
        a *= 1 - 0.82 * crisp;
      } else {
        x = bx + Math.sin(t * 0.4 + i) * 0.4; y = by + Math.cos(t * 0.33 + i) * 0.4; z = bz;
        a *= 0.35 - 0.2 * sstep(7, 9, t);
      }
      const flash = 0.5 * Math.exp(-dtB * 6);
      cr += flash * 1.2; cg += flash * 1.2; cb += flash * 1.2;
    }
    P.pos[i3] = x; P.pos[i3 + 1] = y; P.pos[i3 + 2] = z;
    P.col[i3] = cr; P.col[i3 + 1] = cg; P.col[i3 + 2] = cb;
    P.alpha[i] = a * fade;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.aColor.needsUpdate = true;
  pGeo.attributes.aAlpha.needsUpdate = true;
}

// ───────────────────────── post processing ─────────────────────────
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.35, 0.38, 0.88);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const fx = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uAberr: { value: 0.4 }, uGlitch: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 0 },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime,uAberr,uGlitch,uFlash,uFade; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 uv = vUv;
      float sl = floor(uv.y*36.);
      float tg = floor(uTime*24.);
      float g = step(1.-uGlitch*0.45, h(vec2(sl, tg))) * uGlitch;
      uv.x += (h(vec2(sl,tg+1.))-.5)*0.09*g;
      vec2 dir = uv-.5; float d = length(dir);
      float ab = uAberr*(0.0015+0.010*d) + g*0.012;
      vec3 c;
      c.r = texture2D(tDiffuse, uv + dir*ab).r;
      c.g = texture2D(tDiffuse, uv).g;
      c.b = texture2D(tDiffuse, uv - dir*ab).b;
      c *= 1. - 0.06*(0.5+0.5*sin(vUv.y*uRes.y*1.3));
      c += (h(vUv*uRes + fract(uTime)*100.) - .5)*0.035;
      c *= (1.-smoothstep(0.3, 1.15, d));
      c += uFlash*vec3(0.75,0.93,1.);
      gl_FragColor = vec4(c*uFade, 1.);
    }`,
});
composer.addPass(fx);

// ───────────────────────── HUD + audio ─────────────────────────
const hud = createHud(document.getElementById('hud'));
const audio = createAudio(MUTE || FREEZE !== null);

function scheduleAudio(a = audio, offset = 0.03) {
  if (!a) return;
  a.begin(offset);
  a.drone(0.0, 4.5, T.boom);
  LOG_TIMES.forEach((t, i) => a.blip(t, 1500 + (i % 4) * 260, 0.045));
  const arrivals = [...new Set(parts.map((p) => Math.round(p.userData.arrive * 20) / 20))];
  arrivals.forEach((t, i) => a.clank(t, 0.8 + (i % 5) * 0.12, 0.42));
  a.whine(T.powerUp, T.boom - 0.02);
  a.suck(T.boom - 0.6, T.boom);
  a.boom(T.boom);
  a.shimmer(T.logo, T.fadeOut, T.end);
  a.logoHit(T.logoCrisp + 0.25);
  a.whoosh(T.fadeOut - 0.1, 1.0);
}

// ───────────────────────── camera path ─────────────────────────
const camKeys = [
  [0.0, [0, 0.4, 21]],
  [1.2, [0.8, 0.5, 17.0]],
  [3.6, [-1.8, 1.0, 13.0]],
  [6.0, [6.0, 2.2, 10.6]],
  [6.8, [2.6, 0.9, 14.0]],
  [8.4, [0, 0, 13.2]],
  [11.5, [0, 0, 12.0]],
];
const camCurve = new THREE.CatmullRomCurve3(camKeys.map((k) => new THREE.Vector3(...k[1])), false, 'centripetal');
function camU(t) {
  for (let i = 0; i < camKeys.length - 1; i++) {
    const [t0] = camKeys[i], [t1] = camKeys[i + 1];
    if (t <= t1 || i === camKeys.length - 2) {
      const f = clamp((t - t0) / (t1 - t0));
      return (i + f) / (camKeys.length - 1);
    }
  }
  return 1;
}
const look = new THREE.Vector3();

// ───────────────────────── frame update ─────────────────────────
const _v = new THREE.Vector3();
let skipAt = null;
let boltSeed = 1;
const boltRnd = () => { boltSeed = (boltSeed * 16807) % 2147483647; return (boltSeed - 1) / 2147483646; };

function update(t) {
  // global fade
  let fade = sstep(0, 0.6, t) * (1 - sstep(T.fadeOut, T.end, t));
  if (skipAt !== null) fade *= 1 - clamp((t - skipAt) / 0.45);

  // power curve (0..1 = 0..400%)
  let power = 0;
  if (t < T.powerUp) power = 0.08 * sstep(T.assemble + 1.0, T.powerUp, t);
  else if (t < T.boom) power = lerp(0.12, 1.0, Math.pow(sstep(T.powerUp, T.boom - 0.1, t), 1.3));
  else power = lerp(1.6, 0.55, sstep(T.boom, T.boom + 1.0, t));
  let flick = 1;
  if (t > T.powerUp && t < T.powerUp + 0.7) flick = Math.sin(t * 91) > 0.2 ? 1 : 0.25;
  const pw = power * flick;

  // reactor assembly
  for (const p of parts) {
    const { home, from, delay, dur } = p.userData;
    const k = clamp((t - T.assemble - delay) / dur);
    const e = easeOutExpo(k);
    p.position.lerpVectors(from.p, home.p, e);
    p.rotation.set(lerp(from.r.x, home.r.x, e), lerp(from.r.y, home.r.y, e), lerp(from.r.z, home.r.z, e));
    p.visible = k > 0 || FREEZE !== null ? k > 0 : false;
  }
  // glow materials
  const lgDim = 1 - 0.75 * sstep(T.logo, T.logo + 1.4, t);
  const glowLevel = (0.32 + 0.68 * clamp(pw) + 0.35 * clamp(pw - 1)) * lgDim;
  for (const m of glowMats) {
    const part = m.userData.part;
    const lit = part ? sstep(part.userData.arrive - 0.1, part.userData.arrive + 0.35, t) : 1;
    m.color.copy(m.userData.base).multiplyScalar(m.userData.k * lit * glowLevel * GLOW_GAIN);
    m.opacity = fade;
  }
  coilGlowMats.forEach((m, i) => { m.color.multiplyScalar(0.8 + 0.4 * Math.sin(t * 8 + i * 0.63 + pw * 10)); });

  coreSprite.material.opacity = (0.06 + 0.28 * clamp(pw)) * fade * lgDim;
  const cs = 1.6 + Math.min(pw, 1.4) * 1.1 + Math.sin(t * 20) * 0.05 * pw;
  coreSprite.scale.set(cs, cs, 1);
  streak.material.opacity = 0.5 * clamp(pw) * fade * lgDim;
  streak.scale.set(8 + Math.min(pw, 1.6) * 12, 0.16 + pw * 0.08, 1);
  coreLight.intensity = (2 + Math.min(pw, 1.5) * 7) * lgDim;

  triangle.rotation.z = (t > T.powerUp ? (t - T.powerUp) * 0.6 : 0) + (t > T.boom ? (t - T.boom) * 0.3 : 0);
  reactor.rotation.z = Math.sin(t * 0.4) * 0.05;

  // holo rings
  const hIn = easeOutBack(clamp((t - 2.5) / 1.0));
  const hBoom = t > T.boom ? 1 + 0.5 * easeOutExpo(clamp((t - T.boom) / 0.8)) : 1;
  holo.scale.setScalar(Math.max(0.001, hIn * hBoom));
  const hOp = clamp((t - 2.5) / 0.6) * (1 - sstep(T.boom + 0.2, T.logo + 1.3, t)) * fade;
  holoMats.forEach((m) => { m.opacity = m.userData.op * hOp; });
  const spin = 1 + 3 * sstep(T.powerUp, T.boom, t);
  holoRings.forEach((g) => { g.rotation.z = g.userData.speed * (t * spin); });
  gyros.forEach((g, i) => { g.rotation.z = t * g.userData.speed * spin; g.rotation.x += 0; g.children[0].rotation.y = t * 0.3 * (i + 1); });

  // lightning
  const boltOn = t > T.powerUp + 0.4 && t < T.boom;
  const frame = Math.floor(t * 20);
  bolts.forEach((l, i) => {
    boltSeed = (frame * 31 + i * 977) % 2147483646 + 1;
    const vis = boltOn && boltRnd() < 0.25 + 0.6 * pw;
    l.visible = vis;
    if (vis) regenBolt(l, pw, boltRnd);
  });

  // rig move for logo
  const lg = easeInOutCubic(clamp((t - T.logo) / 1.6));
  rig.position.set(0, lerp(0, 0.3, lg), lerp(0, -16, lg));
  rig.scale.setScalar(lerp(1, 1.25, lg));

  // shockwaves
  shock.forEach((m, i) => {
    const st = T.boom + i * 0.09;
    const k = (t - st) / 1.1;
    m.visible = k > 0 && k < 1;
    if (m.visible) {
      const s = 0.8 + easeOutExpo(k) * (22 + i * 6);
      m.scale.set(s, s, s);
      m.material.opacity = (1 - k) * (1 - k) * fade;
      m.rotation.x = i === 0 ? 0 : i === 1 ? 0.35 : -0.25;
    }
  });
  hexMat.uniforms.uRadius.value = t > T.boom ? (t - T.boom) * 16 : -5;
  hexMat.uniforms.uBase.value = sstep(T.powerUp, T.boom, t) * (1 - sstep(T.boom, T.boom + 2, t)) * fade;
  hexMat.uniforms.uTime.value = t;
  hexMat.uniforms.uFade.value = fade * (1 - sstep(T.boom + 0.9, T.boom + 2.0, t));

  gridMat.uniforms.uTime.value = t;
  gridMat.uniforms.uOpacity.value = sstep(0.8, 2.5, t) * (1 - 0.6 * sstep(T.logo, T.logo + 1.5, t)) * fade;
  gridMat.uniforms.uPulse.value = t > T.boom ? (t - T.boom) * 22 : -10;
  stars.material.opacity = 0.7 * sstep(0.2, 2, t) * fade;

  // title plane
  titleMat.uniforms.uOpacity.value = sstep(T.logoCrisp - 0.1, T.logoCrisp + 0.7, t) * fade;
  titleMat.uniforms.uSweep.value = lerp(-0.25, 1.25, clamp((t - (T.logoCrisp + 0.4)) / 1.4));

  updateParticles(t, fade);

  // camera
  camCurve.getPoint(camU(t), camera.position);
  let shake = 0.02 + 0.09 * sstep(T.powerUp + 0.5, T.boom, t);
  if (t > T.boom) shake += 0.9 * Math.exp(-(t - T.boom) * 3.2);
  if (t > T.logo + 1.5) shake *= 0.2;
  camera.position.x += Math.sin(t * 37.1) * shake * 0.5 + Math.sin(t * 13.7) * shake * 0.5;
  camera.position.y += Math.cos(t * 41.3) * shake * 0.5 + Math.sin(t * 17.9) * shake * 0.4;
  look.set(0, 0, lerp(0, 0.5, lg));
  camera.lookAt(look);
  camera.fov = 45 + 6 * Math.exp(-Math.pow((t - T.boom - 0.1) * 3, 2)) - 3 * sstep(T.logo, T.end, t);
  camera.updateProjectionMatrix();

  // post fx
  const u = fx.uniforms;
  u.uTime.value = t;
  u.uFade.value = fade;
  u.uFlash.value = t > T.boom ? 0.85 * Math.exp(-(t - T.boom) * 10) : 0;
  let glitch = 0;
  if (t < 0.5) glitch = 0.8 * (1 - t / 0.5);
  if (t > T.boom - 0.05 && t < T.boom + 0.45) glitch = 0.9 * (1 - (t - T.boom + 0.05) / 0.5);
  if (t > T.logoCrisp - 0.15 && t < T.logoCrisp + 0.15) glitch = Math.max(glitch, 0.5);
  if (t > T.fadeOut + 0.3) glitch = Math.max(glitch, 0.6 * sstep(T.fadeOut + 0.3, T.end, t));
  u.uGlitch.value = glitch;
  u.uAberr.value = 0.35 + Math.min(pw, 1.2) * 0.5 + glitch * 2;
  bloom.strength = (0.28 + Math.min(pw, 1.3) * 0.22) * (1 - 0.38 * sstep(T.logo, T.logoCrisp, t));

  // HUD
  _v.set(0, 0, 0.2).applyMatrix4(rig.matrixWorld);
  rig.updateMatrixWorld();
  _v.set(0, 0, 0.2).applyMatrix4(rig.matrixWorld).project(camera);
  const rx = (_v.x * 0.5 + 0.5) * window.innerWidth, ry = (-_v.y * 0.5 + 0.5) * window.innerHeight;
  const _e = new THREE.Vector3(2.7, 0, 0.2).applyMatrix4(rig.matrixWorld).project(camera);
  const rr = Math.abs((_e.x * 0.5 + 0.5) * window.innerWidth - rx);
  const _tb = new THREE.Vector3(0, -textWorldH * 0.36, TEXT_Z).project(camera);
  const hudA = sstep(0.05, 0.5, t) * (1 - 0.85 * sstep(T.logo, T.logo + 1.0, t)) * fade;
  hud.draw(t, {
    hudAlpha: hudA,
    power: Math.min(power, 1),
    boom: T.boom,
    glitch,
    reactorScreen: { x: rx, y: ry, r: rr },
    titleY: (-_tb.y * 0.5 + 0.5) * window.innerHeight,
    titleAlpha: sstep(T.logoCrisp, T.logoCrisp + 0.6, t) * fade,
  });

  composer.render();
}

// ───────────────────────── resize / input / loop ─────────────────────────
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
  fx.uniforms.uRes.value.set(w, h);
  pMat.uniforms.uScale.value = (h * PR) / (2 * Math.tan(THREE.MathUtils.degToRad(22.5)));
}
window.addEventListener('resize', onResize);
onResize();

let t0 = null;
let finished = false;
function finish() {
  if (finished) return;
  finished = true;
  if (AUTO) {
    document.title = 'AGY_BOOT_DONE';
    setTimeout(() => window.close(), 60);
  } else {
    document.getElementById('replay').classList.add('show');
  }
}
function requestSkip() {
  if (t0 === null || skipAt !== null || finished) return;
  skipAt = (performance.now() - t0) / 1000;
  if (audio) audio.fadeOut(0.4);
}
window.addEventListener('keydown', (e) => {
  if (finished && (e.key === 'r' || e.key === 'R')) { location.reload(); return; }
  if (['Escape', 'Enter', ' ', 'Spacebar'].includes(e.key)) requestSkip();
});
window.addEventListener('dblclick', requestSkip);

function loop(now) {
  const t = (now - t0) / 1000;
  update(Math.min(t, T.end));
  if (t >= T.end || (skipAt !== null && t > skipAt + 0.5)) { finish(); return; }
  requestAnimationFrame(loop);
}

function start() {
  document.getElementById('gate').classList.add('hide');
  if (audio) { audio.resume(); scheduleAudio(); }
  t0 = performance.now();
  requestAnimationFrame(loop);
}

// warm-up: compile shaders and upload buffers before starting the clock
if (CAPTURE) {
  window.__renderAt = (t) => { update(t); };
  window.__renderAudioWav = async (dur = 11.0, sr = 48000) => {
    const off = new OfflineAudioContext(2, Math.ceil(sr * dur), sr);
    const a = createAudio(false, off);
    scheduleAudio(a, 0);
    const buf = await off.startRendering();
    const ch0 = buf.getChannelData(0), ch1 = buf.getChannelData(1), n = buf.length;
    const ab = new ArrayBuffer(44 + n * 4);
    const dv = new DataView(ab);
    const wStr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    wStr(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); wStr(8, 'WAVE');
    wStr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    wStr(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0, p = 44; i < n; i++, p += 4) {
      dv.setInt16(p, Math.max(-1, Math.min(1, ch0[i])) * 32767, true);
      dv.setInt16(p + 2, Math.max(-1, Math.min(1, ch1[i])) * 32767, true);
    }
    const bytes = new Uint8Array(ab);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(bin);
  };
}
update(FREEZE !== null ? FREEZE : 0);
if (FREEZE !== null) {
  document.getElementById('gate').classList.add('hide');
} else if (AUTO) {
  // autoplay (launcher passes --autoplay-policy=no-user-gesture-required)
  requestAnimationFrame(() => requestAnimationFrame(start));
} else {
  // manual preview: click to engage (needed for browser audio policy)
  const gate = document.getElementById('gate');
  gate.classList.add('show');
  gate.addEventListener('click', start, { once: true });
  window.addEventListener('keydown', function k(e) { if (e.key === 'Enter' || e.key === ' ') { window.removeEventListener('keydown', k); if (t0 === null) start(); } });
}
