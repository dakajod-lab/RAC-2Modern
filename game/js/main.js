// The game: menus, loading a planet, the update loop, crates and nuts, the camera and the HUD.
import * as THREE from 'three';
import { LEVELS } from './levels.js';
import { Builder } from './builder.js';
import { Player, P } from './player.js';
import { makeDot, animateDot, makeCrateMesh, makeNut } from './models.js';
import { makeHero, animateHero } from './nilo.js';
import { setFurLayers } from './sculpt.js';
import { focus, focusRes } from './batch.js';
import { setSkyLight } from './lod.js';
import { LEVELS5, AutoLevel, gpuName, isSoftware, guessLevel, ratioFor, setSamples } from './graphics.js';
import { makeTextures } from './textures.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { fwd, clamp, lerp, angleDiff } from './util.js';
import { EffectComposer } from './addons/postprocessing/EffectComposer.js';
import { RenderPass } from './addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './addons/postprocessing/OutputPass.js';
import { ShaderPass } from './addons/postprocessing/ShaderPass.js';
import { makeSky, buildPlanets, setHeightFog, buildRange } from './atmos.js';
import { makeRain, makeSmoke } from './weather.js';
import { Enemies } from './enemies.js';
import { Arsenal, WEAPONS, gunPictures } from './weapons.js';
import { Wheel } from './wheel.js';

const TEST = new URLSearchParams(location.search).has('test');
const MOBILE = matchMedia('(pointer: coarse)').matches;
const $ = (id) => document.getElementById(id);

// ---------- saved progress ----------
const SAVE = 'nilo-dot-progress-v1';
let progress = { unlocked: 1, best: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE)); if (s && s.best) progress = s; } catch (e) { /* no storage */ }
const hotData = window.claude?.hot?.data;
if (hotData && hotData.progress) progress = hotData.progress;
progress.settings ||= {};
delete progress.settings.quality;
progress.settings.gfx ??= 'auto'; // or a fixed level, 0 to 4
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify(progress)); } catch (e) { /* no storage */ }
}
window.claude?.hot?.snapshot?.(() => ({ progress }));

// ---------- renderer ----------
const firstTier = progress.settings.gfx === 'auto' ? progress.settings.level : progress.settings.gfx;
const renderer = new THREE.WebGLRenderer({ antialias: !MOBILE && firstTier === 1, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
const GPU = gpuName(renderer.getContext());
let level = TEST ? 4 : firstTier ?? guessLevel(GPU, MOBILE);
const auto = new AutoLevel(level, progress.settings.failed);
let Q = LEVELS5[level];
// near to far, so that hidden pixels are never coloured
renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('game').appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(62, 1, 0.25, 2000);
function resize() {
  const w = $('game').clientWidth || innerWidth, h = $('game').clientHeight || innerHeight;
  renderer.setPixelRatio(ratioFor(w, h, Q.px)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
const pmrem = new THREE.PMREMGenerator(renderer);

// Post-processing: soft glow on bright things, then a gentle grade and vignette.
const GRADE = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.05 }, vig: { value: 0.26 }, px: { value: new THREE.Vector2(1, 1) }, smooth_: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, vig, smooth_; uniform vec2 px; varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
    // Smooths jagged edges afterwards: finds the direction of an edge and blurs along it.
    vec3 edges(vec2 uv){
      vec3 m = texture2D(tDiffuse, uv).rgb; if (smooth_ < 0.5) return m;
      float a = lum(texture2D(tDiffuse, uv + vec2(-1.0, -1.0) * px).rgb), b = lum(texture2D(tDiffuse, uv + vec2(1.0, -1.0) * px).rgb),
        c = lum(texture2D(tDiffuse, uv + vec2(-1.0, 1.0) * px).rgb), d = lum(texture2D(tDiffuse, uv + px).rgb), e = lum(m);
      float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
      if (hi - lo < max(0.04, hi * 0.1)) return m;
      vec2 dir = vec2(-((a + b) - (c + d)), (a + c) - (b + d));
      float k = 1.0 / (min(abs(dir.x), abs(dir.y)) + max((a + b + c + d) * 0.03125, 0.0078));
      dir = clamp(dir * k, -8.0, 8.0) * px;
      vec3 A = 0.5 * (texture2D(tDiffuse, uv - dir / 6.0).rgb + texture2D(tDiffuse, uv + dir / 6.0).rgb);
      vec3 B = A * 0.5 + 0.25 * (texture2D(tDiffuse, uv - dir * 0.5).rgb + texture2D(tDiffuse, uv + dir * 0.5).rgb);
      float lb = lum(B); return lb < lo || lb > hi ? A : B;
    }
    void main(){ vec4 c = vec4(edges(vUv), 1.0); float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, sat); c.rgb = (c.rgb - 0.5) * 1.05 + 0.5;
      float d = distance(vUv, vec2(0.5)); c.rgb *= 1.0 - vig * smoothstep(0.3, 0.85, d);
      gl_FragColor = c; }`,
};
const target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: Q.msaa });
const composer = new EffectComposer(renderer, target);
const renderPass = new RenderPass(new THREE.Scene(), camera);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.45, 1.25);
// the glow is soft anyway, so half as many pixels are enough
const bloomSize = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => bloomSize(w / 2, h / 2);
composer.addPass(renderPass); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(GRADE));
function resizeComposer() {
  const w = $('game').clientWidth || innerWidth, h = $('game').clientHeight || innerHeight;
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
  const g = composer.passes[3].uniforms; g.px.value.set(1 / composer.renderTarget1.width, 1 / composer.renderTarget1.height); g.smooth_.value = Q.msaa ? 0 : 1;
}
addEventListener('resize', () => { resize(); resizeComposer(); }); resize(); resizeComposer();

const tex = makeTextures();
const input = new Input(renderer.domElement);
const audio = new Audio();
const hero = makeHero();
const dot = makeDot();
const player = new Player();

// ---------- graphics level ----------
function setLevel(n) {
  level = n; Q = LEVELS5[n]; auto.level = n; auto.settle(2);
  if (progress.settings.gfx === 'auto' && !TEST) { progress.settings.level = n; progress.settings.failed = [...auto.failed]; save(); }
  setSamples(composer, Q.msaa); resize(); resizeComposer(); setFurLayers(Q.fur);
  if (G) dressScene();
  gfxLabel();
}
// Shadows, haze and distances of the loaded planet for this level.
function dressScene() {
  const { sun, scene, L } = G;
  sun.castShadow = Q.shadow > 0;
  if (Q.shadow && sun.shadow.mapSize.x !== Q.shadow) { sun.shadow.mapSize.set(Q.shadow, Q.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  const k = Math.min(1, Q.reach / L.fog.far); scene.fog.near = L.fog.near * k; scene.fog.far = L.fog.far * k;
  G.lod.update(0, player.pos, Q.full, Q.reach, true); renderer.shadowMap.needsUpdate = true;
}
function gfxLabel() {
  const g = progress.settings.gfx, s = LEVELS5[level].name;
  $('btn-gfx').textContent = g === 'auto' ? 'Grafik: auto (' + s + ')' : 'Grafik: ' + s;
}
function perfLine() { $('perf').textContent = auto.fps ? Math.round(auto.fps) + ' bilder per sekund, ' + renderer.domElement.width + ' × ' + renderer.domElement.height + ' punkter. ' + GPU.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 70) : ''; }

// ---------- game state ----------
let mode = 'title';
let PEACE = false; // tests that measure the route play it without enemies
let G = null; // the loaded planet
let time = 0;
const cam = { yaw: 0, pitch: 0.3, dist: 6.6, pos: new THREE.Vector3(), look: new THREE.Vector3(), idle: 0, shake: 0 };

const SPARK_MAT = new THREE.SpriteMaterial({ map: tex.spark, color: 0xfff2b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const DUST_MAT = new THREE.SpriteMaterial({ map: tex.cloud, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0.7 });
const debrisGeo = new THREE.BoxGeometry(0.22, 0.08, 0.5);
const debrisMats = {
  wood: new THREE.MeshStandardMaterial({ color: 0xc98a45, roughness: 0.8 }),
  metal: new THREE.MeshStandardMaterial({ color: 0x8aa0b8, metalness: 0.6, roughness: 0.4 }),
  boom: new THREE.MeshStandardMaterial({ color: 0xd7372b, roughness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffc845, metalness: 0.8, roughness: 0.3 }),
  foe0: new THREE.MeshStandardMaterial({ roughness: 0.4 }), foe1: new THREE.MeshStandardMaterial({ roughness: 0.4 }), foe2: new THREE.MeshStandardMaterial({ roughness: 0.4 }),
};
// A small heart to pick up.
const heartGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.24); s.bezierCurveTo(-0.34, 0.02, -0.26, 0.28, -0.12, 0.26); s.bezierCurveTo(-0.04, 0.25, 0, 0.19, 0, 0.14); s.bezierCurveTo(0, 0.19, 0.04, 0.25, 0.12, 0.26); s.bezierCurveTo(0.26, 0.28, 0.34, 0.02, 0, -0.24); return new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0, -0.045); })();
const heartMat = new THREE.MeshStandardMaterial({ color: 0xff4a5a, emissive: 0xb01828, emissiveIntensity: 0.7, roughness: 0.25 });
const MAX_HP = 4;
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
const tether = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x7ff4ff }));

const PARTICLES = {
  vindhem: { color: 0xfff4e0, size: 0.16, count: 160, drift: [0.4, -0.2, 0.2], kind: 'petal' },
  sandara: { color: 0xffe0b0, size: 0.08, count: 200, drift: [2, 0, 0.5], kind: 'dust' },
  mossmyr: { color: 0xffc870, size: 0.18, count: 140, drift: [0, 0.2, 0], kind: 'firefly' },
  frostheim: { color: 0xffffff, size: 0.14, count: 500, drift: [0.4, -2.2, 0.2], kind: 'snow' },
  aurelia: { color: 0xf4f0d8, size: 0.07, count: 90, drift: [0.4, 0.1, 0.1], kind: 'dust' },
  glodverket: { color: 0xff9a3a, size: 0.14, count: 260, drift: [0, 2.0, 0], kind: 'ember' },
  korallrev: { color: 0xffffff, size: 0.13, count: 160, drift: [0.1, 1.2, 0], kind: 'dust' },
  kristall: { color: 0xffd080, size: 0.16, count: 240, drift: [0, 0.5, 0], kind: 'firefly' },
  neonia: { color: 0xffffff, size: 0.07, count: 90, drift: [0.5, 0.1, 0], kind: 'dust' },
  station: { color: 0xbfe8ff, size: 0.08, count: 200, drift: [0, 0.1, 0], kind: 'dust' },
};

// ---------- sky ----------
function buildSkyExtras(scene, L) {
  const grp = new THREE.Group();
  buildPlanets(grp, L);
  if (L.stars) {
    const n = 1800, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      const y = Math.abs(u) * 0.9 + 0.05;
      pos.set([Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    grp.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 })));
  }
  if (L.aurora) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const g2 = c.getContext('2d'); const grd = g2.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(120,255,200,0)'); grd.addColorStop(0.6, 'rgba(90,255,170,0.8)'); grd.addColorStop(1, 'rgba(160,120,255,0)');
    g2.fillStyle = grd; g2.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c);
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.PlaneGeometry(700, 120, 60, 1);
      const pa = geo.attributes.position;
      for (let k = 0; k < pa.count; k++) { const x = pa.getX(k); pa.setZ(k, Math.sin(x * 0.012 + i * 2) * 60); }
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, opacity: 0.7 }));
      m.position.set((i - 1) * 120, 260 + i * 40, -500 + i * 80); m.rotation.y = i * 0.5;
      grp.add(m);
    }
  }
  grp.traverse((o) => { o.frustumCulled = false; });
  grp.userData.sky = true;
  scene.add(grp);
  return grp;
}

function makeFloor(L, y) {
  const k = L.floor.kind;
  if (k === 'void') return null;
  const geo = new THREE.PlaneGeometry(4000, 4000);
  let m;
  const map = (t) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(120, 120); c.needsUpdate = true; return c; };
  if (k === 'water') {
    const n = tex.waterNormal.clone(); n.repeat.set(220, 220); n.needsUpdate = true;
    m = new THREE.MeshStandardMaterial({ color: L.floor.color, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.14, metalness: 0.0, transparent: true, opacity: 0.94, envMapIntensity: 0.65 });
  }
  else if (k === 'lava') m = new THREE.MeshStandardMaterial({ color: 0x331008, emissive: 0xffffff, emissiveMap: map(tex.lava), emissiveIntensity: 0.95, roughness: 0.8 });
  else if (k === 'sand') m = new THREE.MeshStandardMaterial({ color: L.floor.color, map: map(tex.water), roughness: 1 });
  else if (k === 'ice') { const n = tex.waterNormal.clone(); n.repeat.set(90, 90); n.needsUpdate = true; m = new THREE.MeshStandardMaterial({ color: L.floor.color, normalMap: n, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.08, metalness: 0.2 }); }
  else m = new THREE.MeshStandardMaterial({ color: L.floor.color, map: map(tex.cloud), roughness: 1, transparent: true, opacity: 0.95 });
  const mesh = new THREE.Mesh(geo, m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = k !== 'lava';
  return mesh;
}

function makeParticles(id) {
  const P0 = PARTICLES[id];
  const n = MOBILE ? Math.floor(P0.count * 0.6) : P0.count;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = (Math.random() - 0.5) * 60;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: P0.color, size: P0.size, map: tex.spark, transparent: true, depthWrite: false, blending: P0.kind === 'snow' || P0.kind === 'petal' || P0.kind === 'dust' ? THREE.NormalBlending : THREE.AdditiveBlending });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.userData = P0;
  return pts;
}

// ---------- loading a planet ----------
function dispose(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
}

function loadLevel(i) {
  if (G) { dispose(G.scene); G.envRT?.dispose(); }
  const L = LEVELS[i];
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(L.fog.color, L.fog.near, L.fog.far);
  const sky = makeSky(L); scene.add(sky);
  setHeightFog(null);
  // Environment light from the sky, for shiny metal and glass.
  const envScene = new THREE.Scene(); envScene.add(makeSky(L));
  const envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture; scene.environmentIntensity = 0.55;
  buildSkyExtras(scene, L);
  const hemi = new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity); scene.add(hemi);
  const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow || 512, Q.shadow || 512);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.07;
  scene.add(sun); scene.add(sun.target);

  setFurLayers(Q.fur); setSkyLight(L);
  const b = new Builder(scene, L, tex, L.seed, Q.fine ? 'high' : 'low');
  b.eye = cam.pos; b.view = camera.position; b.world.hero = player;
  L.script(b);
  b.finish();
  if (b.warnings.length) console.warn(L.id, b.warnings);
  // Haze low down, measured from the route's lowest point.
  setHeightFog(L.haze, b.lowest);
  buildRange(scene, L, b);
  // Only real lights glow: sunlit ground stays crisp.
  bloom.threshold = L.bloom?.threshold ?? 1.25; bloom.strength = L.bloom?.strength ?? 0.32;
  const floor = makeFloor(L, b.floorY); if (floor) scene.add(floor);
  const out = b.out, world = b.world;

  // Crates
  const crates = out.crates.map((s) => {
    const mesh = makeCrateMesh(s.kind, tex);
    mesh.position.copy(s.pos); mesh.rotation.y = s.yaw;
    scene.add(mesh);
    const cr = { kind: s.kind, mesh, pos: s.pos.clone(), hp: s.kind === 'metal' ? 2 : 1, fuse: -1, dead: false, wob: 0 };
    cr.c = world.box(s.pos.x, s.pos.z, 0.5, 0.5, s.yaw, s.pos.y - 0.5, s.pos.y + 0.5, { crate: cr });
    return cr;
  });
  // Nuts floating along the way
  const nuts = out.nuts.map((p) => { const m = makeNut(false); m.position.copy(p); scene.add(m); return { mesh: m, pos: p.clone(), base: p.y, fixed: true, value: 5, vel: new THREE.Vector3(), age: 0 }; });
  // Windmill blades
  const spinning = b.windmills.map((p) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xf6ecd6, roughness: 0.7 });
    for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5, 0.1), mat); bl.position.y = 2.6; const arm = new THREE.Group(); arm.rotation.z = (k * Math.PI) / 2; arm.add(bl); g.add(arm); }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshStandardMaterial({ color: 0x8a6a48 })));
    g.position.copy(p); scene.add(g); return g;
  });

  for (const c of b.B.clouds || []) {
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.puff, color: c.color, transparent: true, depthWrite: false, opacity: 0.92 }));
      sp.position.set(c.x + (k - 1.5) * c.s * 3.2, c.y + Math.sin(k * 2.1) * c.s * 0.6, c.z + Math.cos(k * 1.7) * c.s * 1.5);
      sp.scale.set(c.s * 9, c.s * 5, 1);
      scene.add(sp);
    }
  }
  const particles = makeParticles(L.id); scene.add(particles);
  const rain = L.weather?.rain ? makeRain(scene, { ...L.weather.rain, count: MOBILE ? 700 : 1400 }) : null;
  const smoke = b.B.smoke?.length ? makeSmoke(scene, b.B.smoke, tex.puff, L.weather?.smoke ?? 0x5a4a4a) : null;
  scene.add(blob); scene.add(tether); tether.visible = false;
  scene.add(hero.root); scene.add(dot.root);

  player.place(out.start.pos, out.start.yaw);
  player.gravityScale = L.gravity;
  player.respawn.copy(out.start.pos); player.respawnYaw = out.start.yaw;
  player.lastSafe.copy(out.start.pos);
  player.events.length = 0;
  dot.pos.set(0, 0, 0);
  cam.yaw = out.start.yaw; cam.pitch = 0.3; cam.idle = 0;
  cam.pos.copy(out.start.pos).addScaledVector(fwd(cam.yaw), -8).add(new THREE.Vector3(0, 3.5, 0));
  cam.look.copy(out.start.pos);

  G = {
    i, L, scene, sky, sun, hemi, world, out, crates, nuts, loose: [], debris: [], sparks: [], spinning, particles, floor, envRT, rain, smoke,
    stats: { nuts: 0, crates: 0, total: crates.length, gear: false, time: 0, foes: 0, foesTotal: 0 }, hp: MAX_HP, safe: 0, peaceful: PEACE,
    hintsShown: new Set(), done: false, fade: 0, streak: 0, streakT: 0, route: b.route, city: b.city, live: b.live, spots: b.settleSpots || [], grand: b.grand, areas: b.areas, lod: b.lod, power: b.power, zone: -1, cine: null, open: !out.heart, rocket: b.rocket, capsules: b.capsules,
  };
  G.enemies = new Enemies(scene, b, L, i, {
    spark, dust, sound: (n) => audio.play(n), hurt: hurtHero,
    burst(pos, colors) { colors.forEach((c, k) => { debrisMats['foe' + k].color.set(c); debris(pos, 'foe' + k, 4); }); dust(pos, 8, 0xfff4e0); for (let k = 0; k < 8; k++) spark(pos.clone(), k % 2 ? 0xffd34a : 0xffffff, 0.8, 0.5, new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 7, (Math.random() - 0.5) * 8)); audio.play('pop'); input.rumble(0.5, 0.4, 120); cam.shake = Math.max(cam.shake, 0.15); },
    freed(e) { arms.burst(e.bubble, true); },
    drop(pos, n) { G.stats.foes++; spawnLoose(pos, n, false); if (G.hp < MAX_HP && (G.hp === 1 || Math.random() < 0.5)) spawnHeart(pos); hud(); },
  });
  G.stats.foesTotal = G.enemies.list.length; showHearts(); arms.enter(scene, G); if (wheel.on) wheel.close(); gunHud(true);
  dressScene();
  // Build every shader now, so that play doesn't stutter when a material first shows up.
  {
    const bits = new THREE.Scene(), g0 = new THREE.PlaneGeometry(0.01, 0.01);
    for (const m of b.lod.materials()) bits.add(new THREE.Mesh(g0, m));
    renderer.setRenderTarget(Q.post ? composer.renderTarget1 : null); renderer.compile(bits, camera, scene); renderer.compile(scene, camera); renderer.setRenderTarget(null);
  }
  auto.settle(2);
  audio.song(L.music);
  hud(true);
  if (out.goal && out.heart) out.goal.mesh.root.visible = false;
  $('mission').textContent = ''; $('say').classList.remove('on'); talk.length = 0; talkT = 0;
  banner(L.name, L.place.title);
  return G;
}

// ---------- effects ----------
function spark(pos, color = 0xfff2b0, size = 0.6, life = 0.5, vel) {
  const s = new THREE.Sprite(SPARK_MAT.clone()); s.material.color.set(color);
  s.position.copy(pos); s.scale.setScalar(size);
  G.scene.add(s);
  G.sparks.push({ s, life, max: life, vel: vel || new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3), size });
}
function dust(pos, n = 6, color = 0xffffff) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(DUST_MAT.clone()); s.material.color.set(color);
    s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.1, (Math.random() - 0.5) * 0.6));
    s.scale.setScalar(0.5); G.scene.add(s);
    const a = (i / n) * Math.PI * 2;
    G.sparks.push({ s, life: 0.6, max: 0.6, vel: new THREE.Vector3(Math.cos(a) * 2.5, 0.6, Math.sin(a) * 2.5), size: 0.9, grow: true });
  }
}
function debris(pos, kind, n = 10) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(debrisGeo, debrisMats[kind]);
    m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
    m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); m.castShadow = true;
    G.scene.add(m);
    G.debris.push({ m, vel: new THREE.Vector3((Math.random() - 0.5) * 7, 3 + Math.random() * 5, (Math.random() - 0.5) * 7), spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, 0), life: 1.2 + Math.random() * 0.5 });
  }
}
function spawnLoose(pos, n, gold) {
  for (let i = 0; i < n; i++) {
    const m = makeNut(gold); m.position.copy(pos); G.scene.add(m);
    const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 2.5;
    G.loose.push({ mesh: m, pos: pos.clone(), vel: new THREE.Vector3(Math.cos(a) * sp, 4 + Math.random() * 3, Math.sin(a) * sp), age: 0, value: gold ? 25 : 5 });
  }
}

function spawnHeart(pos) {
  const m = new THREE.Mesh(heartGeo, heartMat); m.position.copy(pos); G.scene.add(m);
  G.loose.push({ mesh: m, pos: pos.clone(), vel: new THREE.Vector3(0, 6, 0), age: 0, value: 0, heart: true });
}

// ---------- the place: buttons, doors, presses and the heart ----------
const talk = []; let talkT = 0;
function say(text) { if (text) talk.push(text); }
function hitSwitches(center, radius, noHeart = false) {
  const list = G.out.heart ? [...G.out.switches] : G.out.switches;
  for (const s of list) {
    if (s.done || (noHeart && s.heart) || Math.hypot(s.pos.x - center.x, s.pos.z - center.z) > radius + (s.r || 0.5) || Math.abs(s.pos.y - center.y) > 2) continue;
    s.hits++; s.wob = 0.35; cam.shake = Math.max(cam.shake, 0.2); input.rumble(0.7, 0.5, 140);
    for (let i = 0; i < 8; i++) spark(s.pos.clone().add(new THREE.Vector3(0, s.heart ? 1.9 : 1.1, 0)), i % 2 ? 0xffd34a : 0xffffff, 0.8);
    if (s.heart) { const l = s.lamps[s.hits - 1]; if (l) l.material.color.set(0x7ff4a8); }
    if (s.hits >= s.need) { s.done = true; if (s.heart) wake(s); else { s.cap.material.color.set(0x5ae08a); s.cap.material.emissive.set(0x2ac060); audio.play('door'); s.onHit(); } } else audio.play('strike', s.hits);
    if (s.done && s.heart) audio.play('power'); else if (s.heart) audio.play('strike', s.hits);
  }
}
// The heart starts. The camera shows what happens, and then the portal opens.
function wake(h) {
  G.cine = { t: 0, dur: 7.5, view: h.view }; G.enemies.calm = true; say(h.say); $('mission').textContent = '';
  for (let i = 0; i < 26; i++) spark(h.pos.clone().add(new THREE.Vector3(0, 2, 0)), [0xffd34a, 0x7ff4ff, 0xffffff][i % 3], 1.3, 1, new THREE.Vector3((Math.random() - 0.5) * 12, Math.random() * 10, (Math.random() - 0.5) * 12));
}
function updatePlace(dt) {
  for (const s of G.out.switches) if (s.wob > 0) { s.wob -= dt; const k = Math.max(0, s.wob); if (s.heart) { s.core.scale.set(1 + Math.sin(k * 40) * k * 0.3, 1 - Math.sin(k * 40) * k * 0.3, 1 + Math.sin(k * 40) * k * 0.3); } else { s.head.rotation.z = Math.sin(k * 45) * k * 0.5; s.cap.position.z = s.done ? 0.02 : 0.14 - k * 0.3; } }
  for (const d of G.out.doors) if (d.on && d.open < 1) { d.open = Math.min(1, d.open + dt * 1.1); const e = d.open < 0.12 ? Math.sin(d.open / 0.12 * 3.14) * -0.02 : 1 - (1 - (d.open - 0.12) / 0.88) ** 3; for (const l of d.leaves) l.g.position.copy(l.home).addScaledVector(d.side, l.s * (d.w + 0.1) * Math.max(-0.02, e)); }
  for (const p of G.out.presses) {
    const u = ((time + p.phase) % p.period) / p.period, d = p.c.distanceTo(player.pos); let y = p.up, sh = 0, hot = 0;
    if (u > 0.5 && u < 0.66) { sh = 1; hot = 1; } else if (u >= 0.66 && u < 0.7) { const k = (u - 0.66) / 0.04; y = p.up * (1 - k * k); hot = 1; } else if (u >= 0.7 && u < 0.82) y = 0; else if (u >= 0.82) { const k = (u - 0.82) / 0.18; y = p.up * k * k * (3 - 2 * k); }
    p.root.position.set(p.c.x + (sh ? (Math.random() - 0.5) * 0.07 : 0), p.c.y + y, p.c.z + (sh ? (Math.random() - 0.5) * 0.07 : 0)); p.lamp.material.color.set(hot ? 0xff3a20 : 0xffd070); p.root.scale.y = u >= 0.7 && u < 0.74 ? 0.94 : 1;
    const down = u >= 0.7 && (p.lastU ?? 0) < 0.7; p.lastU = u; if (down && d < 26) { audio.play('press'); if (d < 9) cam.shake = Math.max(cam.shake, 0.18); for (const s of [-1, 1]) dust(p.c.clone().add(new THREE.Vector3(Math.cos(p.yaw) * s * 2, 0.1, -Math.sin(p.yaw) * s * 2)), 2); }
    if (!G.peaceful && u >= 0.665 && u < 0.84 && d < 5) { const dx = player.pos.x - p.c.x, dz = player.pos.z - p.c.z, lx = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), lz = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw); if (Math.abs(lx) < p.hx + 0.3 && Math.abs(lz) < p.hz + 0.35 && player.pos.y + 1.5 > p.c.y + y && player.pos.y < p.c.y + y + 1.5) { const f = fwd(p.yaw), k = lz < 0 ? 1 : -1; hurtHero(player.pos.clone().addScaledVector(f, k)); player.pos.addScaledVector(f, -k * (p.hz + 1.25 - Math.abs(lz))); player.vel.x = player.vel.z = 0; /* out to the free space between two presses */ } }
  }
  // a new part of the place
  for (const z of G.out.zones) if (z.n > G.zone && Math.hypot(player.pos.x - z.pos.x, player.pos.z - z.pos.z) < 6.5 && Math.abs(player.pos.y - z.pos.y) < 4) {
    G.zone = z.n; if (z.n) banner(z.name, 'Del ' + (z.n + 1) + ' av 4'); say(z.say); $('mission').textContent = G.L.place.goal; audio.play('zone');
  }
  // the heart has been started
  if (G.cine) {
    const c = G.cine; c.t += dt; G.power.v = 0.12 + 0.88 * clamp((c.t - 0.9) / 2.6, 0, 1); if (c.t > 1 && c.t < 4 && Math.random() < dt * 5) cam.shake = Math.max(cam.shake, 0.12);
    if (c.t >= c.dur) { G.cine = null; G.power.v = 1; G.open = true; const g = G.out.goal; g.mesh.root.visible = true; g.grow = 0; audio.play('check'); cam.pos.copy(player.pos).addScaledVector(fwd(cam.yaw), -7).add(new THREE.Vector3(0, 3.5, 0)); toast('Portalen är öppen'); }
  }
  const g = G.out.goal; if (g && g.grow !== undefined && g.grow < 1) { g.grow = Math.min(1, g.grow + dt * 1.6); const e = 1 + 2.7 * (g.grow - 1) ** 3 + 1.7 * (g.grow - 1) ** 2; g.mesh.root.scale.setScalar(Math.max(0.01, e)); }
  // Dot talks
  talkT -= dt; if (talkT <= 0) { if (talk.length) { const t = talk.shift(); $('say-text').textContent = t; $('say').classList.add('on'); talkT = 2.2 + t.length * 0.055; audio.play('dot'); } else $('say').classList.remove('on'); }
}

// ---------- hearts ----------
function showHearts(pop) {
  $('hud-hearts').innerHTML = Array.from({ length: MAX_HP }, (_, i) => `<i class="${i < G.hp ? 'on' : ''}"></i>`).join('');
  $('hud-hearts').setAttribute('aria-label', G.hp + ' av ' + MAX_HP + ' hjärtan');
  if (pop) { const b = $('hud-hearts').parentNode; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}
// Hit by an enemy: loses a heart, is thrown back, and can't be hit again for a moment.
function hurtHero(from) {
  if (G.safe > 0 || G.done || G.fade > 0 || G.cine || player.state === 'slam') return false;
  G.hp--; G.safe = 1.7; showHearts(true);
  const d = player.pos.clone().sub(from); d.y = 0; if (d.lengthSq() < 0.01) d.copy(fwd(player.yaw)).negate(); d.normalize();
  player.state = 'normal'; player.vel.set(d.x * 7.5, 6.5, d.z * 7.5); player.grounded = false; player.jumps = 2; player.hurtT = 0.42; player.attackT = 0; player.gliding = false;
  audio.play('ouch'); audio.grinding(false); input.rumble(0.9, 0.6, 220); cam.shake = 0.4;
  for (let i = 0; i < 8; i++) spark(player.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), i % 2 ? 0xff6a5a : 0xffffff, 0.8);
  if (G.hp <= 0) respawn();
  return true;
}

// ---------- crates ----------
function breakCrate(cr, how = {}) {
  if (cr.dead) return;
  if (cr.kind === 'metal' && cr.hp > 1 && !how.boom && !how.slam) { cr.hp--; cr.wob = 0.3; audio.play('clank'); spark(cr.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xffffff, 0.8); input.rumble(0.3, 0.1, 80); return; }
  if (cr.kind === 'boom' && !how.boom) { if (cr.fuse < 0) { cr.fuse = 1.3; audio.play('tick'); } return; }
  cr.dead = true; cr.c.dead = true;
  G.scene.remove(cr.mesh);
  debris(cr.pos, cr.kind, cr.kind === 'metal' ? 8 : 10);
  dust(cr.pos.clone().add(new THREE.Vector3(0, -0.4, 0)), 5, 0xe8dcc8);
  const n = { wood: 3, metal: 6, boom: 4, gold: 5 }[cr.kind];
  spawnLoose(cr.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), n, cr.kind === 'gold');
  G.stats.crates++;
  audio.play('smash');
  input.rumble(0.4, 0.3, 90);
  if (cr.kind === 'boom') explode(cr.pos);
  hud();
}
function explode(pos) {
  audio.play('boom');
  input.rumble(1, 1, 300);
  cam.shake = 0.5;
  for (let i = 0; i < 16; i++) spark(pos.clone(), i % 2 ? 0xffb030 : 0xff5020, 1.6, 0.6, new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 8, (Math.random() - 0.5) * 10));
  spark(pos.clone(), 0xffa040, 7, 0.3, new THREE.Vector3());
  for (const c of G.crates) if (!c.dead && c.pos.distanceTo(pos) < 3.6) breakCrate(c, { boom: true });
  if (!G.peaceful) G.enemies.hit(pos, 3.2, 2);
  const d = player.pos.clone().add(new THREE.Vector3(0, 0.8, 0)).sub(pos);
  if (d.length() < 3.2 && player.state === 'normal') {
    d.y = 0; d.normalize();
    player.vel.set(d.x * 9, 9, d.z * 9); player.grounded = false; player.jumps = 2;
  }
}
function hitCrates(center, radius, how) {
  for (const c of G.crates) {
    if (c.dead) continue;
    const dx = c.pos.x - center.x, dz = c.pos.z - center.z, dy = c.pos.y - center.y;
    if (dx * dx + dz * dz < radius * radius && dy > -1.4 && dy < 1.9) breakCrate(c, how);
  }
}

// ---------- weapons ----------
const arms = new Arsenal(hero, {
  spark, dust, explode, breakCrate, hitButtons: (p, r) => hitSwitches(p, r, true), sound: (n) => audio.play(n), rumble: (a, b, ms) => input.rumble(a, b, ms), shake: (v) => { cam.shake = Math.max(cam.shake, v); }, note: (t) => toast(t),
});
if (arms.get(progress.settings.weapon)) { arms.pick(progress.settings.weapon); arms.out = 0; }
const pictures = gunPictures(renderer), wheel = new Wheel($('wheel'), pictures, (i) => { if (!wheel.on) return; if (i >= 0) { wheel.show(i); choose(i); } wheel.close(); });
const canPick = () => G && !G.done && !G.cine && G.fade <= 0;
function choose(i) { arms.pick(WEAPONS[i].id); audio.play('pick'); progress.settings.weapon = WEAPONS[i].id; save(); gunHud(true); }
function openWheel() { wheel.open(WEAPONS.indexOf(arms.sel), arms.ammo); input.mouse.moved = 0; audio.play('wheel'); audio.grinding(false); }
// Everything stands still while the wheel is open. A quick tap changes back to the weapon before.
function turnWheel(inp) {
  if (input.usingPad || Math.hypot(inp.moveX, inp.moveY) > 0.45) { if (wheel.aim(inp.moveX, inp.moveY)) audio.play('menu'); }
  else if (input.mouse.moved > 12) { if (wheel.aim(input.mouse.x / 60, -input.mouse.y / 60)) audio.play('menu'); }
  if (inp.pickNumber) { choose(inp.pickNumber - 1); wheel.close(); return; }
  if (inp.wheelHeld) { wheel.held = true; return; }
  if (!wheel.held) { if (inp.wheelTap) wheel.close(); return; } // opened by touch: stays until something is tapped
  wheel.held = false; choose(!wheel.moved && performance.now() - wheel.since < 260 ? WEAPONS.indexOf(arms.prev) : wheel.at); wheel.close();
}
let lastGun = '';
function gunHud(force) {
  const w = arms.sel, n = Math.floor(arms.ammo[w.id]), s = w.id + n; if (s === lastGun && !force) return; if (force || !lastGun.startsWith(w.id)) { $('gun-pic').src = pictures[w.id]; $('gun').style.setProperty('--c', '#' + w.color.toString(16).padStart(6, '0')); }
  lastGun = s; $('gun-n').textContent = n; $('gun').style.setProperty('--f', n / w.ammo); $('gun').classList.toggle('empty', n < 1);
}

// ---------- events from the hero ----------
function handleEvents() {
  for (const e of player.events) {
    switch (e.name) {
      case 'jump': audio.play('jump'); break;
      case 'djump': audio.play('djump'); dust(player.pos, 4); break;
      case 'land':
        if (e.data.slam) {
          audio.play('slam'); cam.shake = 0.35; input.rumble(0.6, 0.8, 160);
          dust(player.pos, 10); hitCrates(player.pos, 2.9, { slam: true }); hitSwitches(player.pos, 1.8); if (!G.peaceful) G.enemies.hit(player.pos, 2.7, 2);
          if (e.data.collider && e.data.collider.crate) breakCrate(e.data.collider.crate, { slam: true });
        } else if (e.data.speed > 6) { audio.play('land'); dust(player.pos, 4); }
        break;
      case 'swing': audio.play('swing'); break;
      case 'hit': {
        const f = fwd(player.yaw);
        const c = player.pos.clone().addScaledVector(f, 0.95);
        hitCrates(c, e.data.combo === 3 ? 1.9 : 1.45, {}); hitSwitches(c, 1.2);
        if (!G.peaceful && G.enemies.hit(c, e.data.combo === 3 ? 1.8 : 1.35, e.data.combo === 3 ? 2 : 1, player.pos)) { input.rumble(0.6, 0.3, 90); cam.shake = Math.max(cam.shake, 0.12); }
        break;
      }
      case 'slamStart': audio.play('swing'); break;
      case 'bounce': audio.play('bounce'); input.rumble(0.2, 0.2, 80); break;
      case 'zip': audio.play('zip'); break;
      case 'railOn': audio.grinding(true); spark(player.pos.clone(), 0x9ff6ff, 0.8); break;
      case 'railOff': audio.grinding(false); break;
      case 'fall': respawn(); break;
    }
  }
  player.events.length = 0;
}

function respawn() {
  if (G.fade > 0) return;
  audio.play('fall'); audio.grinding(false);
  G.fade = 1.0;
}

// ---------- the update ----------
const noInput = { moveX: 0, moveY: 0, camX: 0, camY: 0 };
function update(dt, inp) {
  time += dt;
  if (!G) return;
  const S = G.stats;
  if (!G.done) S.time += dt;

  // fade after a fall
  if (G.fade > 0) {
    G.fade -= dt * 1.8;
    $('fade').style.opacity = String(1 - Math.abs(G.fade * 2 - 1));
    if (G.fade <= 0.5 && !G.respawned) {
      player.place(player.respawn, player.respawnYaw);
      cam.yaw = player.respawnYaw; G.respawned = true; if (G.hp <= 0) { G.hp = MAX_HP; showHearts(true); } G.safe = 1.5;
    }
    if (G.fade <= 0) { G.respawned = false; $('fade').style.opacity = 0; }
  }

  const frozen = G.done || (G.fade > 0.5) || !!G.cine;
  const h = 1 / 120;
  const n = Math.max(1, Math.min(8, Math.round(dt / h)));
  for (let k = 0; k < n; k++) {
    G.world.update(time + (k * dt) / n, dt / n);
    for (const s of G.out.spinners) s.mesh.rotation.y += s.speed * (dt / n);
    if (!frozen) player.update(dt / n, k === 0 ? inp : { ...inp, jumpPressed: false, attackPressed: false, zipPressed: false }, cam.yaw, G.world);
    handleEvents();
  }

  updatePlace(dt);
  // enemies, and the hero blinking after a hit
  player.alive = !frozen && G.fade <= 0; G.safe -= dt;
  arms.update(dt, frozen ? noInput : inp, player, cam.yaw); gunHud();
  if (!G.peaceful) G.enemies.update(Math.min(dt, 0.05), player);
  hero.root.visible = !(G.safe > 0 && G.safe < 1.45 && Math.floor(time * 13) % 2 && G.fade <= 0);

  // crates: fuses and wobble
  for (const c of G.crates) {
    if (c.dead) continue;
    if (c.fuse > 0) {
      c.fuse -= dt;
      const f = Math.sin(time * (c.fuse < 0.5 ? 40 : 18)) > 0;
      c.mesh.material.emissive.set(f ? 0xff6030 : 0x000000);
      c.mesh.scale.setScalar(1 + (f ? 0.06 : 0));
      if (Math.floor(c.fuse * 6) !== Math.floor((c.fuse + dt) * 6)) audio.play('tick');
      if (c.fuse <= 0) breakCrate(c, { boom: true });
    }
    if (c.wob > 0) { c.wob -= dt; c.mesh.rotation.z = Math.sin(c.wob * 50) * c.wob * 0.5; c.mesh.position.y = c.pos.y + c.wob * 0.3; }
    if (c.kind === 'gold') c.mesh.material.emissiveIntensity = 0.6 + Math.sin(time * 4) * 0.4;
  }

  // nuts
  const chest = player.pos.clone().add(new THREE.Vector3(0, 0.9, 0));
  const collect = (nu) => {
    G.scene.remove(nu.mesh); nu.dead = true;
    if (nu.heart) { G.hp = Math.min(MAX_HP, G.hp + 1); showHearts(true); audio.play('heart'); return; }
    S.nuts += nu.value;
    G.streak = G.streakT > 0 ? G.streak + 1 : 0; G.streakT = 0.5;
    audio.play('nut', G.streak);
    hud();
  };
  G.streakT -= dt;
  for (const nu of G.nuts) {
    if (nu.dead) continue;
    nu.mesh.rotation.y += dt * 3;
    const d = nu.pos.distanceTo(chest);
    if (d < 4.5 && nu.age >= 0) { nu.pos.lerp(chest, Math.min(1, dt * 9)); }
    else nu.pos.y = nu.base + Math.sin(time * 2.5 + nu.pos.x) * 0.15;
    nu.mesh.position.copy(nu.pos);
    if (d < 0.9) collect(nu);
  }
  for (const nu of G.loose) {
    if (nu.dead) continue;
    nu.age += dt;
    const d = nu.pos.distanceTo(chest);
    if (nu.age > 0.35 && d < 8) {
      const to = chest.clone().sub(nu.pos).normalize();
      nu.vel.lerp(to.multiplyScalar(16), Math.min(1, dt * 6));
      nu.pos.addScaledVector(nu.vel, dt);
    } else {
      nu.vel.y -= 25 * dt;
      nu.pos.addScaledVector(nu.vel, dt);
      const [gy] = G.world.ground(nu.pos.x, nu.pos.z, nu.pos.y + 0.3, 0);
      if (nu.pos.y < gy + 0.15) { nu.pos.y = gy + 0.15; nu.vel.y = Math.abs(nu.vel.y) * 0.35; nu.vel.x *= 0.6; nu.vel.z *= 0.6; }
    }
    nu.mesh.position.copy(nu.pos); nu.mesh.rotation.y += dt * (nu.heart ? 3 : 8); if (!nu.heart) nu.mesh.rotation.x += dt * 5;
    if (d < 0.8 || (nu.age > 4 && d < 30)) collect(nu);
    if (nu.pos.y < G.world.killY - 5) { nu.dead = true; G.scene.remove(nu.mesh); }
  }
  if (G.loose.length > 60) G.loose = G.loose.filter((x) => !x.dead);

  // debris and sparks
  for (const d of G.debris) {
    d.life -= dt; d.vel.y -= 22 * dt; d.m.position.addScaledVector(d.vel, dt);
    d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt;
    const [gy] = G.world.ground(d.m.position.x, d.m.position.z, d.m.position.y + 0.3, 0);
    if (d.m.position.y < gy + 0.05) { d.m.position.y = gy + 0.05; d.vel.multiplyScalar(0.4); d.vel.y = Math.abs(d.vel.y) * 0.3; d.spin.multiplyScalar(0.5); }
    if (d.life < 0.3) d.m.scale.setScalar(Math.max(0.01, d.life / 0.3));
    if (d.life <= 0) G.scene.remove(d.m);
  }
  G.debris = G.debris.filter((d) => d.life > 0);
  for (const s of G.sparks) {
    s.life -= dt;
    const t = s.life / s.max;
    s.s.position.addScaledVector(s.vel, dt); s.vel.multiplyScalar(1 - dt * 2);
    s.s.material.opacity = t;
    s.s.scale.setScalar(s.grow ? s.size * (1.5 - t) : s.size * (0.4 + t * 0.6));
    if (s.life <= 0) G.scene.remove(s.s);
  }
  G.sparks = G.sparks.filter((s) => s.life > 0);

  // checkpoints, star gear, hints, goal
  for (const cp of G.out.checkpoints) {
    if (!cp.mesh || cp.mesh.active) continue;
    if (Math.hypot(player.pos.x - cp.trigger.x, player.pos.z - cp.trigger.z) < 2.6 && Math.abs(player.pos.y - cp.trigger.y) < 2.5) {
      cp.mesh.active = true; cp.mesh.lampMat.color.set(0x66ffcc); cp.mesh.lampMat.emissive.set(0x33ffaa); cp.mesh.light.visible = true;
      player.respawn.copy(cp.pos); player.respawnYaw = cp.yaw;
      audio.play('check'); for (let i = 0; i < 8; i++) spark(cp.trigger.clone().add(new THREE.Vector3(0, 2.4, 0)), 0x66ffcc, 0.7);
      toast('Kontrollpunkt'); if (G.hp < MAX_HP) { G.hp = MAX_HP; showHearts(true); audio.play('heart'); }
    }
  }
  const gear = G.out.gear;
  if (gear && !S.gear) {
    gear.mesh.gear.rotation.y += dt * 2; gear.mesh.halo.rotation.x = time; gear.mesh.halo.rotation.y = time * 0.7;
    gear.mesh.root.position.y = gear.pos.y + Math.sin(time * 2) * 0.2;
    if (Math.random() < dt * 6) spark(gear.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6)), 0xfff2a0, 0.4);
    if (player.pos.distanceTo(gear.pos) < 1.9) {
      S.gear = true; G.scene.remove(gear.mesh.root); audio.play('gear'); input.rumble(0.5, 0.5, 250);
      for (let i = 0; i < 24; i++) spark(gear.pos.clone(), 0xffd34a, 1, 0.9, new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 8, (Math.random() - 0.5) * 8));
      toast('Stjärnkugge hittad!'); hud();
    }
  }
  for (const h of G.out.hints) {
    if (G.hintsShown.has(h)) continue;
    if (Math.hypot(player.pos.x - h.pos.x, player.pos.z - h.pos.z) < h.r && Math.abs(player.pos.y - h.pos.y) < 3) { G.hintsShown.add(h); hint(h.text); }
  }
  const goal = G.out.goal;
  if (goal) {
    goal.mesh.swirl.rotation.z -= dt * 2.5; goal.mesh.ring.rotation.z += dt * 0.3;
    if (!G.done && G.open && Math.hypot(player.pos.x - goal.pos.x, player.pos.z - goal.pos.z) < 2.4 && Math.abs(player.pos.y - goal.pos.y) < 3) finishLevel();
  }
  for (const r of G.out.rings) { r.mesh.inner.rotation.z += dt * 3; }
  const ring = player.state === 'normal' && !G.done ? player.nearestRing(G.world) : null;
  for (const r of G.out.rings) r.mesh.glowMat.color.set(r === ring || (ring && ring.pos === r.pos) ? 0xffffff : 0x6ff7ff);
  $('prompt').classList.toggle('on', !!ring);
  for (const a of G.out.animated) if (a.kind === 'pad') a.mesh.scale.y = 1 + Math.sin(time * 6) * 0.15;
  for (const w of G.spinning) w.rotation.z += dt * 0.8;
  if (G.city) G.city.update(dt, player.pos);
  for (const l of G.live) l.update(dt);
  G.lod.update(dt, cam.pos, Q.full, Q.reach);
  G.near = (G.near || 0) - dt;
  if (G.near <= 0) { G.near = 0.25; for (const l of [G.crates, G.nuts]) for (const o of l) if (!o.dead) o.mesh.visible = o.mesh.position.distanceToSquared(player.pos) < Q.small * Q.small; }

  // floor and particles
  if (G.floor && G.floor.material.map) G.floor.material.map.offset.x += dt * 0.01;
  if (G.floor && G.floor.material.normalMap && G.L.floor.kind === 'water') { G.floor.material.normalMap.offset.x += dt * 0.004; G.floor.material.normalMap.offset.y += dt * 0.0025; }
  if (G.floor && G.floor.material.emissiveMap) { G.floor.material.emissiveMap.offset.y += dt * 0.006; G.floor.material.emissiveIntensity = 0.9 + Math.sin(time * 1.5) * 0.12; }
  const pp = G.particles.geometry.attributes.position, pd = G.particles.userData.drift;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i) + pd[0] * dt + Math.sin(time + i) * 0.2 * dt, y = pp.getY(i) + pd[1] * dt + Math.cos(time * 0.7 + i) * 0.15 * dt, z = pp.getZ(i) + pd[2] * dt;
    const cx = cam.pos.x, cy = cam.pos.y, cz = cam.pos.z;
    if (x - cx > 30) x -= 60; if (x - cx < -30) x += 60; if (y - cy > 20) y -= 40; if (y - cy < -20) y += 40; if (z - cz > 30) z -= 60; if (z - cz < -30) z += 60;
    pp.setXYZ(i, x, y, z);
  }
  pp.needsUpdate = true;
  if (G.particles.userData.kind === 'firefly') G.particles.material.opacity = 0.6 + Math.sin(time * 3) * 0.4;
  if (G.rain) { const f = G.rain.update(dt, cam.pos); G.hemi.intensity = G.L.hemi.intensity * (1 + f * 2.5); }
  if (G.smoke) G.smoke.update(dt);

  // hero and Dot
  hero.root.position.copy(player.pos);
  hero.root.rotation.y = player.yaw;
  animateHero(hero, player, dt); arms.pose(dt, player);
  animateDot(dot, hero, player, dt);
  const [gy] = G.world.ground(player.pos.x, player.pos.z, player.pos.y + 0.1, 0);
  blob.visible = gy > -Infinity && player.pos.y - gy < 25;
  if (blob.visible) { blob.position.set(player.pos.x, gy + 0.06, player.pos.z); const s = clamp(1 - (player.pos.y - gy) * 0.04, 0.4, 1); blob.scale.setScalar(s); blob.material.opacity = 0.32 * s; }
  tether.visible = player.state === 'zip';
  if (tether.visible) {
    const hand = new THREE.Vector3(); hero.arms[0].hand.getWorldPosition(hand);
    tether.geometry.setFromPoints([hand, player.zip.ring.pos]);
  }

  updateCamera(dt, inp);
  const sd = new THREE.Vector3(...G.L.sun.dir).normalize();
  G.sun.position.copy(player.pos).addScaledVector(sd, 70);
  G.sun.target.position.copy(player.pos);
  G.sky.position.copy(camera.position);
  G.sky.material.uniforms.time.value += dt;
}

const bufSize = new THREE.Vector2(), heroAt = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
function updateCamera(dt, inp) {
  const moving = Math.hypot(player.vel.x, player.vel.z) > 2;
  const manual = Math.abs(inp.camX) > 0.01 || Math.abs(inp.camY) > 0.01;
  cam.yaw -= inp.camX * dt * 1.5;
  cam.pitch = clamp(cam.pitch + inp.camY * dt * 1.2, -0.25, 1.15);
  cam.idle = manual ? 0 : cam.idle + dt;
  if (inp.camReset) { cam.yaw = player.yaw; cam.pitch = 0.32; }
  if (player.state === 'rail') {
    cam.yaw += angleDiff(cam.yaw, player.yaw) * Math.min(1, dt * 3);
  } else if (moving && cam.idle > 0.8) {
    const d = angleDiff(cam.yaw, player.yaw);
    if (Math.abs(d) < 2.4) cam.yaw += d * Math.min(1, dt * 0.9);
  }
  if (cam.idle > 1.5 && !manual) cam.pitch = lerp(cam.pitch, 0.32, dt * 0.8);
  const dist = player.state === 'rail' || player.state === 'zip' ? 9 : cam.dist;
  const target = player.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
  const back = fwd(cam.yaw).multiplyScalar(-Math.cos(cam.pitch) * dist);
  const want = target.clone().add(back).add(new THREE.Vector3(0, Math.sin(cam.pitch) * dist + 0.6, 0));
  want.y = Math.max(want.y, G.world.killY + 3);
  // Stay above the land, so the camera never ends up inside a hill.
  const land = G.world.terrain ? G.world.terrain.height(want.x, want.z) : -Infinity;
  if (want.y < land + 1.5) want.y = land + 1.5;
  // Don't put the camera inside a tower: pull it in towards the hero.
  for (let k = 0; k < 6; k++) {
    if (!G.world.colliders.some((c) => c.tower && want.y > c.bottom && want.y < c.top + 0.5 && G.world.topAt(c, want.x, want.z, 0.8) > -Infinity)) break;
    want.lerp(target, 0.3);
  }
  const k = 1 - Math.exp(-dt * 9);
  cam.pos.lerp(want, k);
  cam.look.lerp(target, 1 - Math.exp(-dt * 14));
  camera.position.copy(cam.pos);
  if (cam.shake > 0) { cam.shake -= dt; camera.position.add(new THREE.Vector3((Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake)); }
  if (G.cine?.view) { // from beside Nilo, up at what is starting
    const v = G.cine.view, k = clamp(G.cine.t / 1.6, 0, 1), e = k * k * (3 - 2 * k); camera.position.lerp(v.pos, e); const l = cam.look.clone().lerp(v.look, e); if (G.rocket && G.power.v > 0.5) l.y += Math.min(60, Math.max(0, G.rocket.position.y - G.out.heart.pos.y) * 0.8);
    if (cam.shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake, 0)); camera.lookAt(l);
  } else camera.lookAt(cam.look);
  // Tell the scenery where the hero is on screen, so that what is in the way can dissolve.
  camera.updateMatrixWorld(); renderer.getDrawingBufferSize(bufSize); heroAt.copy(player.pos); heroAt.y += 0.9;
  const away = -tmpV2.copy(heroAt).applyMatrix4(camera.matrixWorldInverse).z; heroAt.project(camera);
  focusRes.value = bufSize.y; focus.value.set((heroAt.x * 0.5 + 0.5) * bufSize.x, (heroAt.y * 0.5 + 0.5) * bufSize.y, G.cine ? 0 : away, G.cine ? 1.2 : 3.2);
}

function finishLevel() {
  G.done = true;
  audio.play('goal'); audio.grinding(false);
  input.rumble(0.6, 0.6, 400);
  player.vel.set(0, 0, 0);
  for (let i = 0; i < 30; i++) spark(G.out.goal.pos.clone().add(new THREE.Vector3(0, 3, 0)), [0x7ff4ff, 0xffd34a, 0xffffff][i % 3], 1.2, 1, new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 10, (Math.random() - 0.5) * 10));
  const S = G.stats, id = G.L.id;
  const best = progress.best[id] || {};
  progress.best[id] = { nuts: Math.max(best.nuts || 0, S.nuts), crates: Math.max(best.crates || 0, S.crates), total: S.total, gear: !!(best.gear || S.gear), time: Math.min(best.time || 1e9, S.time) };
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, G.i + 2));
  save();
  setTimeout(() => showDone(), 1300);
}

// ---------- HUD and menus ----------
let lastHud = '';
function hud(force) {
  if (!G) return;
  const S = G.stats;
  const s = `${S.nuts}|${S.crates}|${S.total}|${S.gear}`;
  if (s === lastHud && !force) return;
  lastHud = s;
  $('hud-nuts').textContent = S.nuts.toLocaleString('sv-SE');
  $('hud-crates').textContent = `${S.crates} / ${S.total}`;
  $('hud-gear').classList.toggle('got', S.gear);
  $('hud-planet').textContent = G.L.name;
  $('hud-nutbox').classList.remove('pop'); void $('hud-nutbox').offsetWidth; $('hud-nutbox').classList.add('pop');
}
let hintTimer = 0, toastTimer = 0, bannerTimer = 0;
function hint(text) { $('hint').textContent = text; $('hint').classList.add('on'); clearTimeout(hintTimer); hintTimer = setTimeout(() => $('hint').classList.remove('on'), 6000); }
function toast(text) { $('toast').textContent = text; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1800); }
function banner(name, blurb) {
  $('banner-name').textContent = name; $('banner-blurb').textContent = blurb;
  $('banner').classList.add('on'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => $('banner').classList.remove('on'), 3200);
}

function fmtTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }

function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.classList.toggle('on', el.id === id);
  document.body.dataset.mode = mode;
  focusIndex = 0; focusButtons();
}

function buildMap() {
  const grid = $('planets');
  grid.innerHTML = LEVELS.map((L, i) => {
    const locked = i >= progress.unlocked, b = progress.best[L.id];
    const c = (x) => '#' + x.toString(16).padStart(6, '0');
    return `<button class="planet btn${locked ? ' locked' : ''}" data-i="${i}" ${locked ? 'aria-disabled="true"' : ''}>
      <span class="orb" style="background: radial-gradient(circle at 32% 30%, ${c(L.sky.horizon)}, ${c(L.pal.top)} 45%, ${c(L.pal.rock2 || L.pal.rock)} 100%)"></span>
      <span class="pname">${i + 1}. ${L.name}</span>
      <span class="pblurb">${locked ? 'Låst: klara planeten före' : `<b>${L.place.title}.</b> ${L.place.goal}`}</span>
      <span class="pstats">${b ? `${b.crates}/${b.total} lådor${b.gear ? ' · stjärnkugge' : ''}` : ''}</span>
    </button>`;
  }).join('');
  for (const el of grid.querySelectorAll('.planet')) el.addEventListener('click', () => { if (!el.classList.contains('locked')) startLevel(+el.dataset.i); });
  const gears = LEVELS.filter((L) => progress.best[L.id]?.gear).length;
  $('map-gears').textContent = `${gears} av ${LEVELS.length} stjärnkuggar`;
}

function startLevel(i) {
  audio.start();
  loadLevel(i);
  mode = 'play'; show('hud');
}
function showMap() { mode = 'map'; buildMap(); show('map'); }
function showDone() {
  const S = G.stats;
  $('done-planet').textContent = G.L.name;
  $('done-nuts').textContent = S.nuts.toLocaleString('sv-SE');
  $('done-crates').textContent = `${S.crates} / ${S.total}`; $('done-foes').textContent = `${S.foes} / ${S.foesTotal}`;
  $('done-gear').textContent = S.gear ? 'Hittad' : 'Inte hittad';
  $('done-time').textContent = fmtTime(S.time);
  $('btn-next').style.display = G.i < LEVELS.length - 1 ? '' : 'none';
  $('done-title').textContent = G.i < LEVELS.length - 1 ? 'Planeten klar!' : 'Du klarade alla planeter!';
  mode = 'done'; show('done');
}
function pause(on) {
  if (!G) return;
  mode = on ? 'pause' : 'play';
  show(on ? 'pause' : 'hud');
  audio.grinding(false);
}

$('btn-start').addEventListener('click', () => { audio.start(); showMap(); });
$('btn-next').addEventListener('click', () => startLevel(G.i + 1));
$('btn-again').addEventListener('click', () => startLevel(G.i));
$('btn-map').addEventListener('click', showMap);
$('btn-resume').addEventListener('click', () => pause(false));
$('btn-restart').addEventListener('click', () => { pause(false); G.fade = 1; });
$('btn-quit').addEventListener('click', showMap);
$('btn-sound').addEventListener('click', () => { audio.start(); $('btn-sound').textContent = audio.toggle() ? 'Ljud: på' : 'Ljud: av'; });
gfxLabel();
$('btn-gfx').addEventListener('click', () => {
  const steps = ['auto', 4, 3, 2, 1, 0], s = progress.settings; s.gfx = steps[(steps.indexOf(s.gfx) + 1) % steps.length];
  if (s.gfx === 'auto') { auto.failed.clear(); auto.locked = false; auto.useless = 0; }
  setLevel(s.gfx === 'auto' ? level : s.gfx); save();
});
if (isSoftware(GPU) && !TEST) $('nogpu').hidden = false;
$('btn-unlock').addEventListener('click', () => { progress.unlocked = LEVELS.length; save(); buildMap(); focusButtons(); });
$('btn-back').addEventListener('click', () => { mode = 'title'; show('title'); });
$('pause-btn').addEventListener('click', () => pause(true));
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, () => audio.start(), { passive: true });

// Gamepad and keyboard focus for menus.
let focusIndex = 0;
function menuButtons() {
  const scr = document.querySelector('.screen.on');
  return scr ? [...scr.querySelectorAll('.btn')].filter((b) => b.offsetParent !== null && !b.classList.contains('locked')) : [];
}
function focusButtons() {
  const bs = menuButtons();
  bs.forEach((b, i) => b.classList.toggle('focus', i === focusIndex && input.usingPad));
  if (input.usingPad && bs[focusIndex]) bs[focusIndex].scrollIntoView({ block: 'nearest' });
}
function menuNav(inp) {
  const bs = menuButtons();
  if (!bs.length) return;
  let moved = false;
  const cols = mode === 'map' ? Math.max(1, Math.round($('planets').clientWidth / 230)) : 1;
  const navCool = menuNav.cool = Math.max(0, (menuNav.cool || 0) - 1 / 60);
  const sy = inp.stickY, sx = inp.stickX;
  const stick = navCool <= 0 && (Math.abs(sy) > 0.6 || Math.abs(sx) > 0.6);
  if (inp.down || (stick && sy > 0.6)) { focusIndex = Math.min(bs.length - 1, focusIndex + (mode === 'map' ? cols : 1)); moved = true; }
  if (inp.up || (stick && sy < -0.6)) { focusIndex = Math.max(0, focusIndex - (mode === 'map' ? cols : 1)); moved = true; }
  if (inp.right || (stick && sx > 0.6)) { focusIndex = Math.min(bs.length - 1, focusIndex + 1); moved = true; }
  if (inp.left || (stick && sx < -0.6)) { focusIndex = Math.max(0, focusIndex - 1); moved = true; }
  if (stick && moved) menuNav.cool = 0.22;
  if (moved) { audio.play('menu'); focusButtons(); }
  if (inp.confirm && input.usingPad) { focusButtons(); bs[focusIndex]?.click(); }
  if (inp.back) {
    if (mode === 'pause') pause(false); else if (mode === 'map') { mode = 'title'; show('title'); }
  }
}

// ---------- main loop ----------
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20);
  const inp = input.poll();
  if (input.usingPad !== frame.pad) { frame.pad = input.usingPad; document.body.classList.toggle('pad', input.usingPad); focusButtons(); }
  if (mode === 'play') {
    if (wheel.on) turnWheel(inp);
    else {
      if (inp.pausePressed) pause(true);
      if (canPick()) { if (inp.wheelPressed || inp.wheelTap) { openWheel(); wheel.held = !!inp.wheelHeld; } else if (inp.pickNumber) choose(inp.pickNumber - 1); else if (inp.scroll) choose((WEAPONS.indexOf(arms.sel) + Math.sign(inp.scroll) + WEAPONS.length) % WEAPONS.length); }
      if (!wheel.on) update(dt, inp);
    }
  } else {
    if (mode === 'pause' && inp.pausePressed) pause(false);
    else if (mode === 'title' && (inp.confirm || inp.jumpPressed) && input.usingPad) { showMap(); }
    else menuNav(inp);
    if (G) update(dt, noInput); else titleSpin(dt);
  }
  const now = performance.now(), ms = now - (frame.last ?? now); frame.last = now;
  if (!TEST && !document.hidden) { const n = auto.frame(ms); if (n !== null && progress.settings.gfx === 'auto') setLevel(n); if (mode === 'pause') perfLine(); }
  frame.n = (frame.n || 0) + 1; if (frame.n % Q.every === 0) renderer.shadowMap.needsUpdate = true;
  render();
  if (!TEST) requestAnimationFrame(frame);
}
function render() {
  const scene = G ? G.scene : titleScene;
  if (TEST) renderer.shadowMap.needsUpdate = true;
  if (Q.post) { renderPass.scene = scene; composer.render(); }
  else renderer.render(scene, camera);
}

// A planet spinning behind the title screen.
const titleScene = new THREE.Scene();
{
  const L = LEVELS[0];
  setSkyLight(L);
  const b = new Builder(titleScene, L, tex, 5, 'low');
  b.start(14, 12).ground(10, 8).corner(60, 5).ground(8, 7);
  b.finish();
  const TY = b.areas[0].y;
  // Vindhem's own sky, haze and mountains
  const sky = makeSky(L); titleScene.add(sky);
  { const e = new THREE.Scene(); e.add(makeSky(L)); titleScene.environment = pmrem.fromScene(e, 0.02).texture; titleScene.environmentIntensity = 0.6; }
  titleScene.fog = new THREE.Fog(L.fog.color, L.fog.near, L.fog.far);
  setHeightFog(L.haze, b.lowest);
  buildRange(titleScene, L, b);
  buildSkyExtras(titleScene, L);
  const fl = makeFloor(L, b.floorY); if (fl) titleScene.add(fl);
  titleScene.add(new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity));
  const s = new THREE.DirectionalLight(L.sun.color, L.sun.intensity); s.position.set(-10, TY + 22, 2); s.target.position.set(0, TY, 14); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 }); s.shadow.normalBias = 0.05; titleScene.add(s, s.target);
  const h2 = makeHero(); h2.root.position.set(0.6, TY, 14.5); h2.root.rotation.y = Math.PI * 0.85; titleScene.add(h2.root);
  const d2 = makeDot(); d2.root.position.set(1.5, TY + 1.6, 14.7); titleScene.add(d2.root);
  titleScene.userData = { h2, d2, sky, live: b.live, lod: b.lod, TY };
}
let titleT = 0;
function titleSpin(dt) {
  titleT += dt;
  const { h2, d2, sky, live, TY } = titleScene.userData, wide = clamp(camera.aspect - 0.8, 0, 1);
  // Close to Nilo, swaying slowly, with the hero to the right of the menu.
  const a = h2.root.rotation.y - 0.35 + Math.sin(titleT * 0.16) * 0.4, side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), at = h2.root.position;
  focus.value.w = 0;
  camera.position.set(at.x + Math.sin(a) * 4.4, TY + 1.05 + Math.sin(titleT * 0.23) * 0.2, at.z + Math.cos(a) * 4.4);
  camera.lookAt(new THREE.Vector3(at.x, TY + 1.15, at.z).addScaledVector(side, -1.35 * wide));
  for (const l of live) l.update(dt);
  titleScene.userData.lod.update(dt, camera.position, Q.full, Q.reach);
  sky.position.copy(camera.position); sky.material.uniforms.time.value = titleT;
  animateHero(h2, { vel: new THREE.Vector3(), grounded: true, state: 'normal', attackT: 0, flipT: 0, yaw: 0 }, dt);
  animateDot(d2, h2, { pos: h2.root.position, vel: new THREE.Vector3(), yaw: h2.root.rotation.y, state: 'normal', gliding: false, attackT: 0 }, dt);
}

show('title');
if (!TEST) requestAnimationFrame(frame);

// Hooks for automated tests: drive the game frame by frame.
window.__game = { renderer, composer, auto, setLevel, get level() { return level; }, set peaceful(v) { PEACE = v; if (G) G.peaceful = v; }, hurtHero, get Q() { return Q; }, AutoLevel,
  LEVELS, player, get G() { return G; }, P,
  load(i) { loadLevel(i); mode = 'play'; show('hud'); return G.out.crates.length; },
  step(frames = 1, inp = {}, dt = 1 / 60) { for (let i = 0; i < frames; i++) update(dt, { ...noInput, ...inp }); },
  render() { render(); },
  frame() { frame(); },
  warnings(i) { const sc = new THREE.Scene(); const b = new Builder(sc, LEVELS[i], tex, LEVELS[i].seed); LEVELS[i].script(b); b.finish(); dispose(sc); return { warnings: b.warnings, squeezed: b.squeezed.length, zones: b.zones.length, route: b.route.length, crates: b.out.crates.length, gear: !!b.out.gear, goal: !!b.out.goal, length: Math.round(b.mainLength), checkpoints: b.out.checkpoints.length }; },
  setCam(eye, target) { focus.value.w = 0; camera.position.set(...eye); camera.lookAt(...target); G.sky.position.copy(camera.position); },
  showMap, mode: () => mode, cam, arms, wheel, input,
  async bot(i, kinds, trace) { const m = await import('./bot.js'); PEACE = true; try { return await m.runBot(window.__game, i, kinds, trace); } finally { PEACE = false; } },
  // A map from straight above, with everything a map needs to mark. For the planet guide.
  hero, dot,
  mapView(i, px) {
    loadLevel(i); mode = 'play'; focus.value.w = 0;
    const G2 = G, caps = G2.route;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const r of caps) { x0 = Math.min(x0, r.p.x); x1 = Math.max(x1, r.p.x); z0 = Math.min(z0, r.p.z); z1 = Math.max(z1, r.p.z); }
    const m = 45, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = Math.max(x1 - x0, z1 - z0) / 2 + m;
    const cam2 = new THREE.OrthographicCamera(-half, half, half, -half, 1, 3000);
    cam2.position.set(cx, 1200, cz); cam2.up.set(0, 0, -1); cam2.lookAt(cx, 0, cz);
    const fog = G2.scene.fog; G2.scene.fog = null; hero.root.visible = false; dot.root.visible = false;
    G2.sun.position.set(cx + 300, 900, cz + 200); G2.sun.target.position.set(cx, 0, cz);
    Object.assign(G2.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 100, far: 2500 }); G2.sun.shadow.camera.updateProjectionMatrix();
    G2.lod.update(0, new THREE.Vector3(cx, 0, cz), 1e9, Infinity, true); G2.lod.cells.forEach((c) => { c.m.castShadow = c.cast; c.m.receiveShadow = c.receive; }); for (const o of [...G2.crates, ...G2.nuts]) o.mesh.visible = true;
    renderer.setPixelRatio(1); composer.setPixelRatio(1); renderer.setSize(px, px, false); composer.setSize(px, px); renderer.shadowMap.needsUpdate = true;
    G2.sky.visible = false;
    // over a void, show the fog colour, dimmed, instead of black
    const bg = G2.scene.background;
    if (!G2.floor) G2.scene.background = new THREE.Color(G2.L.fog.color).multiplyScalar(0.45);
    const hidden = [G2.sky]; G2.scene.traverse((o) => { if ((o.isSprite || o.isPoints || o.userData.sky) && o.visible) { o.visible = false; hidden.push(o); } });
    const grade = composer.passes[3]; const vig = grade.uniforms.vig.value; grade.uniforms.vig.value = 0;
    const scene = G2.scene; renderPass.scene = scene; renderPass.camera = cam2; composer.render(); renderPass.camera = camera;
    grade.uniforms.vig.value = vig; hidden.forEach((o) => { o.visible = true; });
    G2.scene.fog = fog; G2.scene.background = bg; hero.root.visible = true; dot.root.visible = true;
    const P2 = (v) => [+(v.x).toFixed(1), +(v.z).toFixed(1)];
    let inB = false;
    return {
      view: [cx - half, cz - half, 2 * half],
      route: caps.map((r) => { if (r.kind === 'branchStart') inB = true; if (r.kind === 'resume') inB = false; return { k: r.kind, b: inB, p: P2(r.p) }; }),
      rails: G2.world.rails.map((rl) => rl.samples.map(P2)),
      rings: G2.out.rings.map((r) => P2(r.pos)),
      checkpoints: G2.out.checkpoints.filter((c) => c.mesh).map((c) => P2(c.trigger)),
      crates: G2.out.crates.map((c) => P2(c.pos)),
      gear: G2.out.gear ? P2(G2.out.gear.pos) : null, goal: P2(G2.out.goal.pos), start: P2(G2.out.start.pos),
      length: Math.round(G2.route.reduce((s2, r, k) => (k ? s2 + r.p.distanceTo(G2.route[k - 1].p) : 0), 0)),
    };
  },
  async full(i) { const m = await import('./bot.js'); PEACE = true; try { return await m.runFull(window.__game, i); } finally { PEACE = false; } },
};
