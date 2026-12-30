// The air and the sky. Height haze: fog that is thick low down and thin higher up, so towers fade
// into the haze below and valleys fill with it. A painted sky with drifting clouds, and planets with
// bands or craters.
import * as THREE from 'three';

// Height haze, shared by every built-in material: density at the base height, how fast it thins
// with height, the base height, and the most it may cover; its colour, and the distance where it
// starts, so things close by stay clear. Set per planet with setHeightFog.
const HF = new Float32Array(4), HFC = new Float32Array(4);
for (const k of Object.keys(THREE.ShaderLib)) {
  const u = THREE.ShaderLib[k].uniforms;
  if (u && u.fogColor) { u.hfParams = { value: HF }; u.hfColor = { value: HFC }; }
}
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogWorld = cameraPosition + transpose( mat3( viewMatrix ) ) * mvPosition.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform vec4 hfParams;
  uniform vec4 hfColor;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  if ( hfParams.x > 0.0 ) {
    float hfB = hfParams.y;
    float hfC = max( cameraPosition.y - hfParams.z, -30.0 / hfB );
    float hfP = max( vFogWorld.y - hfParams.z, -30.0 / hfB );
    float hfDy = hfP - hfC;
    float hfE1 = exp( - hfB * hfC ), hfE2 = exp( - hfB * hfP );
    float hfI = abs( hfDy ) > 0.01 ? ( hfE1 - hfE2 ) / ( hfB * hfDy ) : hfE1;
    float hfD = length( vFogWorld - cameraPosition );
    float hfAmt = ( 1.0 - exp( - hfParams.x * hfD * hfI ) ) * smoothstep( hfColor.w, hfColor.w * 2.5 + 1.0, hfD );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, hfColor.rgb, min( hfAmt, hfParams.w ) );
  }
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

const tmpC = new THREE.Color();
export function setHeightFog(h, baseY) {
  if (!h) { HF[0] = 0; return; }
  HF[0] = h.density ?? 0.02; HF[1] = h.falloff ?? 0.05; HF[2] = baseY + (h.offset ?? 0); HF[3] = h.max ?? 0.9;
  tmpC.set(h.color); HFC[0] = tmpC.r; HFC[1] = tmpC.g; HFC[2] = tmpC.b; HFC[3] = h.start ?? 50;
}

// ---------- sky ----------
const NOISE = `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += vnoise(p) * a; p = p * 2.03 + 17.1; a *= 0.5; } return s; }`;

export function makeSky(L) {
  const cl = L.sky.clouds || {};
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(L.sky.top) }, hor: { value: new THREE.Color(L.sky.horizon) }, bot: { value: new THREE.Color(L.sky.bottom) },
      sunCol: { value: new THREE.Color(L.sky.sun) }, sunDir: { value: new THREE.Vector3(...L.sun.dir).normalize() },
      cLit: { value: new THREE.Color(cl.lit ?? 0xffffff) }, cShade: { value: new THREE.Color(cl.shade ?? L.sky.horizon) },
      cCover: { value: cl.cover ?? 0.5 }, cAlpha: { value: cl.alpha ?? 0.85 }, cScale: { value: cl.scale ?? 1 },
      band: { value: new THREE.Color(cl.band ?? L.sky.horizon) }, bandAlpha: { value: cl.bandAlpha ?? 0.5 },
      neb: { value: new THREE.Color(cl.nebula ?? 0x000000) }, time: { value: 0 },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 top, hor, bot, sunCol, sunDir, cLit, cShade, band, neb; uniform float cCover, cAlpha, cScale, bandAlpha, time; varying vec3 vP;
      ${NOISE}
      void main(){ vec3 d = normalize(vP); float h = d.y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h, 0.0, 1.0), 0.6)) : mix(hor, bot, pow(clamp(-h * 2.5, 0.0, 1.0), 0.7));
        vec3 sd = normalize(sunDir); float s = max(dot(d, sd), 0.0);
        // a nebula across the sky, for space
        if (neb.r + neb.g + neb.b > 0.0) {
          float n = fbm(normalize(d.xz) * 1.8 + d.y * vec2(2.4, -1.9) + 5.0);
          float n2 = fbm(normalize(d.xz) * 3.6 + d.y * vec2(4.6, -3.8) + 9.0);
          c += neb * smoothstep(0.45, 0.85, n) * (0.6 + 0.6 * n2) * (1.0 - abs(d.y) * 0.6);
        }
        // long thin clouds low along the horizon
        if (bandAlpha > 0.0) {
          vec2 dn = normalize(d.xz);
          float bn = fbm(dn * 5.0 + vec2(h * 38.0, h * -31.0) + time * 0.002);
          float bm = smoothstep(0.42, 0.75, bn) * exp(-pow((h - 0.06) * 14.0, 2.0));
          c = mix(c, mix(band, sunCol, pow(s, 4.0) * 0.6), bm * bandAlpha);
        }
        // clouds on a layer above
        if (cAlpha > 0.0 && h > 0.0) {
          vec2 uv = d.xz / (h + 0.18) * 1.6 * cScale + vec2(time * 0.006, time * 0.002);
          float n = fbm(uv);
          float cov = smoothstep(cCover, cCover + 0.22, n);
          float lit = clamp(fbm(uv + sd.xz * 0.18) - n + 0.55, 0.0, 1.0);
          vec3 cc = mix(cShade, cLit, lit);
          cc += sunCol * pow(s, 8.0) * 0.5 * (1.0 - cov * 0.5);
          c = mix(c, cc, cov * cAlpha * smoothstep(0.0, 0.18, h));
        }
        c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 40.0) * 0.4 + pow(s, 6.0) * 0.15);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), m);
  sky.frustumCulled = false; sky.renderOrder = 10; // last, so only where nothing stands in front
  return sky;
}

// Planets: a gas giant with bands, or a rock with craters. Lit by the sun, so they show a dark side.
function planetTex(color, kind, seed) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const base = new THREE.Color(color);
  let a = seed * 9301 + 49297;
  const rnd = () => { a = (a * 9301 + 49297) % 233280; return a / 233280; };
  const css = (col, l = 0) => { const k = col.clone().offsetHSL(0, 0, l); return `rgb(${k.r * 255 | 0},${k.g * 255 | 0},${k.b * 255 | 0})`; };
  if (kind === 'rock') {
    g.fillStyle = css(base); g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = css(base, (rnd() - 0.5) * 0.12); g.globalAlpha = 0.5; g.fillRect(rnd() * 512, rnd() * 256, 6, 6); }
    g.globalAlpha = 1;
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 512, y = 20 + rnd() * 216, r = 3 + rnd() * rnd() * 26;
      g.fillStyle = css(base, -0.12); g.beginPath(); g.ellipse(x, y, r, r * 0.9, 0, 0, 7); g.fill();
      g.strokeStyle = css(base, 0.12); g.lineWidth = Math.max(1, r * 0.18); g.beginPath(); g.ellipse(x - r * 0.1, y - r * 0.1, r, r * 0.9, 0, 3.6, 6.0); g.stroke();
    }
  } else {
    for (let y = 0; y < 256; y++) {
      const t = y / 256;
      const v = Math.sin(t * 22 + Math.sin(t * 7 + seed) * 2) * 0.5 + Math.sin(t * 51 + seed) * 0.25;
      g.fillStyle = css(base.clone().offsetHSL(v * 0.03, 0, v * 0.12));
      g.fillRect(0, y, 512, 1);
    }
    // a storm spot and some swirls
    g.globalAlpha = 0.5;
    for (let i = 0; i < 40; i++) { const y = rnd() * 256; g.fillStyle = css(base, (rnd() - 0.5) * 0.25); g.beginPath(); g.ellipse(rnd() * 512, y, 20 + rnd() * 60, 2 + rnd() * 4, 0, 0, 7); g.fill(); }
    g.globalAlpha = 0.85; g.fillStyle = css(base.clone().offsetHSL(0.02, 0.1, -0.1)); g.beginPath(); g.ellipse(170, 160, 26, 12, 0, 0, 7); g.fill();
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildPlanets(grp, L) {
  (L.planets || []).forEach((p, i) => {
    const d = new THREE.Vector3(Math.cos(p.el) * Math.sin(p.az), Math.sin(p.el), Math.cos(p.el) * Math.cos(p.az)).multiplyScalar(1500);
    p = { ...p, size: p.size * 1.97 };
    const kind = p.kind || (p.ring || p.size > 30 ? 'gas' : 'rock');
    const mat = new THREE.MeshStandardMaterial({ map: planetTex(p.color, kind, i + (L.seed || 1)), roughness: 1, fog: false, emissive: p.color, emissiveIntensity: 0.12 });
    const planet = new THREE.Mesh(new THREE.SphereGeometry(p.size, 48, 24), mat);
    planet.position.copy(d); planet.rotation.set(0.3, i * 1.3, 0.25); grp.add(planet);
    // a soft halo of air around it
    const halo = new THREE.Mesh(new THREE.SphereGeometry(p.size * 1.08, 48, 24), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.BackSide,
      uniforms: { col: { value: new THREE.Color(p.halo ?? p.color) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 col; varying vec3 vN; varying vec3 vV; void main(){ float r = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(col * pow(r, 3.0) * 0.9, 1.0); }',
    }));
    halo.position.copy(d); grp.add(halo);
    if (p.ring) {
      const rg = new THREE.RingGeometry(p.size * 1.35, p.size * 2.2, 96, 3);
      const rc = document.createElement('canvas'); rc.width = 256; rc.height = 4;
      const g = rc.getContext('2d');
      for (let x = 0; x < 256; x++) { const v = 0.35 + 0.65 * Math.abs(Math.sin(x * 0.21) * Math.sin(x * 0.047 + 1)); g.fillStyle = `rgba(255,255,255,${v * (x < 8 || x > 248 ? 0.2 : 1)})`; g.fillRect(x, 0, 1, 4); }
      const rt = new THREE.CanvasTexture(rc); rt.colorSpace = THREE.SRGBColorSpace;
      const uv = rg.attributes.uv, pos = rg.attributes.position;
      for (let k = 0; k < uv.count; k++) { const r = Math.hypot(pos.getX(k), pos.getY(k)); uv.setXY(k, (r - p.size * 1.35) / (p.size * 0.85), 0.5); }
      const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: rt, color: p.ringColor ?? p.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, fog: false, depthWrite: false }));
      ring.position.copy(d); ring.rotation.set(1.2, 0.3, 0.4); grp.add(ring);
    }
  });
}

// Far mountains: rings of jagged peaks beyond the edge of the land, paler with distance, like the
// painted ranges at the back of a stage.
export function buildRange(scene, L, b) {
  const r = L.range; if (!r || !b.bounds) return null;
  const c = b.bounds.getCenter(new THREE.Vector3()), size = b.bounds.getSize(new THREE.Vector3());
  const R0 = Math.hypot(size.x, size.z) / 2 + 170 + 140;
  const fog = new THREE.Color(L.fog.color), haze = new THREE.Color(L.haze?.color ?? L.fog.color);
  const grp = new THREE.Group();
  const layers = r.layers ?? 2;
  for (let k = 0; k < layers; k++) {
    const rad = R0 * (1 + k * 0.38), segs = 180, base = b.lowest - 60;
    const top = new THREE.Color(r.color).lerp(fog, 0.42 + k * 0.22), bot = top.clone().lerp(haze, 0.6);
    const snow = r.snow ? new THREE.Color(r.snow).lerp(fog, 0.3 + k * 0.2) : null;
    const pos = [], col = [];
    let seed = (L.seed || 1) * 13 + k * 101;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const hs = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const n = Math.sin(a * 3 + k) * 0.25 + Math.sin(a * 7 + 2 * k) * 0.2 + Math.sin(a * 17 + k * 5) * 0.12;
      hs.push((r.height ?? 120) * (1 + k * 0.4) * Math.max(0.15, 0.55 + n + (rnd() - 0.5) * 0.35));
    }
    hs[segs] = hs[0];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [c.x + Math.cos(a0) * rad, c.z + Math.sin(a0) * rad], p1 = [c.x + Math.cos(a1) * rad, c.z + Math.sin(a1) * rad];
      const y0 = b.lowest + hs[i], y1 = b.lowest + hs[i + 1];
      const quad = [[p0, base, bot], [p1, base, bot], [p1, y1, top], [p0, base, bot], [p1, y1, top], [p0, y0, top]];
      for (const [p, y, cc] of quad) {
        pos.push(p[0], y, p[1]);
        const cs = snow && y > b.lowest + (r.height ?? 120) * 0.75 ? snow : cc;
        col.push(cs.r, cs.g, cs.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    m.renderOrder = -5 + k; m.frustumCulled = false;
    grp.add(m);
  }
  grp.userData.sky = true;
  scene.add(grp);
  return grp;
}
