import {
  WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute,
  ShaderMaterial, Points, AdditiveBlending, Color, Vector3, Group,
} from 'three';

const INK = new Color('#e8e8e3');
const ACCENT = new Color('#bfb21a');

/* ---------- shape generators (world units, roughly radius 2) ---------- */
function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}

function brain(n) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    let x, y, z;
    {
      const hemi = i % 2 ? 1 : -1;
      const inner = Math.random() < 0.08;
      let dx, dy, dz, g;
      // rejection sampling: leave the grooves empty so the folds read
      for (let k = 0; k < 12; k++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        dx = Math.abs(s * Math.cos(th)) * hemi; dy = u; dz = s * Math.sin(th);
        g = Math.sin(7 * dy + 2.5 * dz + dx) * Math.sin(8 * dz - 3 * dx + 1.3) + 0.6 * Math.sin(15 * dx + 11 * dy - 6 * dz);
        if (inner || g > -0.15) break;
      }
      const r = inner ? 0.3 + Math.random() * 0.5 : 1 + 0.07 * g;
      x = dx * r * 0.88 + hemi * 0.1;
      y = dy * r * 0.8;
      z = dz * r * 1.25;
      if (y < -0.3) y = -0.3 + (y + 0.3) * 0.5; // flatter underside
      if (z > 0.6 && y < 0) y *= 0.8; // frontal lobe tucks in
    }
    a[i * 3] = x * 1.55;
    a[i * 3 + 1] = y * 1.55 + 0.15;
    a[i * 3 + 2] = z * 1.55;
  }
  return a;
}

// a vector store: blocks of points on a lattice, one block per chunk
function chunks(n, blocks = 40) {
  const a = new Float32Array(n * 3);
  const cols = 8, rows = 5;
  const sp = 0.62;
  for (let i = 0; i < n; i++) {
    const b = i % blocks;
    const cx = (b % cols) - (cols - 1) / 2;
    const cy = Math.floor(b / cols) - (rows - 1) / 2;
    const cz = Math.sin(b * 1.7) * 0.6;
    a[i * 3] = cx * sp + (Math.random() - 0.5) * 0.3;
    a[i * 3 + 1] = cy * sp + (Math.random() - 0.5) * 0.3;
    a[i * 3 + 2] = cz + (Math.random() - 0.5) * 0.3;
  }
  return a;
}

function galaxy(n) {
  const a = new Float32Array(n * 3);
  const tilt = 1.05, ct = Math.cos(tilt), st = Math.sin(tilt);
  for (let i = 0; i < n; i++) {
    const r = Math.pow(Math.random(), 0.7) * 3.4 + 0.08;
    const arm = (i % 3) * (Math.PI * 2 / 3);
    const ang = r * 1.5 + arm + gauss() * 0.35 / (r * 0.6 + 0.3);
    const x = Math.cos(ang) * r;
    const z = Math.sin(ang) * r;
    const y = gauss() * 0.14 * (3.6 - r) * 0.4;
    a[i * 3] = x;
    a[i * 3 + 1] = y * ct - z * st * 0.55;
    a[i * 3 + 2] = y * st + z * ct;
  }
  return a;
}

function scatter(n, radius = 9) {
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = radius * (0.35 + Math.random() * 0.65);
    a[i * 3] = s * Math.cos(th) * r;
    a[i * 3 + 1] = u * r * 0.7;
    a[i * 3 + 2] = s * Math.sin(th) * r - 2;
  }
  return a;
}

function textShape(n, word) {
  const W = 1400, H = 420;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  let size = 340;
  const setFont = () => { g.font = `${size}px Anton, Impact, "Arial Narrow", sans-serif`; };
  setFont();
  while (g.measureText(word).width > W * 0.94 && size > 40) { size -= 8; setFont(); }
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, W / 2, H / 2 + size * 0.04);
  const d = g.getImageData(0, 0, W, H).data;
  const pts = [];
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
  const a = new Float32Array(n * 3);
  const count = pts.length / 2;
  const scale = 5.2 / W;
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * count) * 2;
    a[i * 3] = (pts[k] - W / 2 + Math.random() * 2) * scale;
    a[i * 3 + 1] = -(pts[k + 1] - H / 2 + Math.random() * 2) * scale;
    a[i * 3 + 2] = gauss() * 0.16;
  }
  return a;
}

/* ---------- shaders ---------- */
const vertex = /* glsl */`
uniform float uTime;
uniform float uMix;
uniform float uSize;
uniform float uPixel;
uniform float uDim;
uniform vec3 uMouse;
uniform float uMouseStr;
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec4 aRand;
varying float vAlpha;
varying float vTone;

void main() {
  float t = clamp(uMix * 1.45 - aRand.x * 0.45, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 p = mix(aFrom, aTo, t);
  float fly = sin(t * 3.14159);
  p += fly * vec3(
    sin(aRand.y * 6.2831 + uTime * 1.3),
    cos(aRand.z * 6.2831 + uTime * 1.1),
    sin(aRand.w * 6.2831 + uTime)
  ) * 0.85;
  p += 0.03 * vec3(
    sin(uTime * 0.9 + aRand.y * 20.0 + p.y * 2.0),
    cos(uTime * 0.7 + aRand.z * 20.0 + p.x * 2.0),
    sin(uTime * 0.8 + aRand.w * 20.0)
  );
  vec4 world = modelMatrix * vec4(p, 1.0);
  vec2 d = world.xy - uMouse.xy;
  float dist = length(d);
  float f = smoothstep(1.25, 0.0, dist) * uMouseStr;
  world.xy += normalize(d + 1e-4) * f * 0.55;
  world.z += f * 0.9;
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.45 + aRand.w * 0.9) * uPixel / -mv.z;
  vAlpha = uDim * (0.5 + 0.5 * aRand.z) + f * 0.6;
  vTone = step(0.86, aRand.y) + f * 1.4;
}`;

const fragment = /* glsl */`
uniform vec3 uInk;
uniform vec3 uAccent;
varying float vAlpha;
varying float vTone;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.05, d);
  vec3 col = mix(uInk, uAccent, clamp(vTone, 0.0, 1.0));
  gl_FragColor = vec4(col, a * vAlpha);
}`;

/* ---------- scene ---------- */
export function createScene(canvas, { reduced = false } = {}) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  if (!renderer.getContext()) return null;

  const small = Math.min(innerWidth, innerHeight) < 700;
  const N = small ? 9000 : 20000;
  const dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x181715, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  const shapes = {
    brain: brain(N),
    chunks: chunks(N),
    galaxy: galaxy(N),
    scatter: scatter(N),
    cloud: scatter(N, 4.5),
  };
  const offsets = { brain: [0, -0.35], chunks: [0, -0.4], galaxy: [0.6, 0.4], scatter: [0, 0], cloud: [0, 0] };
  if (innerWidth < 700) offsets.brain = [0, -1.25];
  const spinning = { brain: true, galaxy: true, chunks: false, scatter: true, cloud: true };

  const rand = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) rand[i] = Math.random();
  const from = new Float32Array(shapes.scatter);
  const to = new Float32Array(shapes.scatter);

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aFrom', new BufferAttribute(from, 3));
  geo.setAttribute('aTo', new BufferAttribute(to, 3));
  geo.setAttribute('aRand', new BufferAttribute(rand, 4));
  geo.boundingSphere = null;

  const uniforms = {
    uTime: { value: 0 },
    uMix: { value: 1 },
    uSize: { value: small ? 34 : 30 },
    uPixel: { value: dpr },
    uDim: { value: 0.9 },
    uMouse: { value: new Vector3(99, 99, 0) },
    uMouseStr: { value: 0 },
    uInk: { value: INK },
    uAccent: { value: ACCENT },
  };
  const mat = new ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, uniforms,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  const group = new Group();
  group.add(points);
  scene.add(group);

  let current = 'scatter';
  let mixTween = null;
  let rotY = 0, rotTarget = null;
  const offset = { x: 0, y: 0 };
  const offsetTarget = { x: 0, y: 0 };
  let fitScale = 1;

  function snapshot() {
    // where each particle is right now, so a new morph starts from it
    const m = uniforms.uMix.value;
    for (let i = 0; i < N; i++) {
      let t = Math.min(1, Math.max(0, m * 1.45 - rand[i * 4] * 0.45));
      t = t * t * (3 - 2 * t);
      const k = i * 3;
      from[k] = from[k] + (to[k] - from[k]) * t;
      from[k + 1] = from[k + 1] + (to[k + 1] - from[k + 1]) * t;
      from[k + 2] = from[k + 2] + (to[k + 2] - from[k + 2]) * t;
    }
  }

  function setShape(name, { word, duration = 2.2 } = {}) {
    const key = word ? 'text:' + word : name;
    if (key === current) return;
    let target;
    if (word) {
      if (!shapes[key]) shapes[key] = textShape(N, word);
      target = shapes[key];
      offsets[key] = [0, -1.65];
      spinning[key] = false;
    } else {
      target = shapes[name];
    }
    if (!target) return;
    snapshot();
    to.set(target);
    geo.attributes.aFrom.needsUpdate = true;
    geo.attributes.aTo.needsUpdate = true;
    current = key;
    const off = offsets[key] || [0, 0];
    offsetTarget.x = off[0]; offsetTarget.y = off[1];
    if (!spinning[key]) {
      // turn to face the camera the short way round
      const twoPi = Math.PI * 2;
      rotTarget = Math.round(rotY / twoPi) * twoPi;
    } else {
      rotTarget = null;
    }
    if (reduced) { uniforms.uMix.value = 1; return; }
    uniforms.uMix.value = 0;
    const start = performance.now();
    const ms = duration * 1000;
    mixTween = (now) => {
      const p = Math.min(1, (now - start) / ms);
      uniforms.uMix.value = p;
      if (p >= 1) mixTween = null;
    };
  }

  /* pointer */
  const ndc = { x: 0, y: 0 }, mouseWorld = new Vector3(99, 99, 0);
  let lastMove = 0;
  const tmp = new Vector3();
  function onPointer(e) {
    ndc.x = (e.clientX / innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / innerHeight) * 2 + 1;
    lastMove = performance.now();
  }
  addEventListener('pointermove', onPointer, { passive: true });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fitScale = Math.min(1, camera.aspect / 1.25) * (w < 700 ? 1.15 : 1);
  }
  resize();
  addEventListener('resize', resize);

  let dimTarget = 0.9;
  let running = true, visible = true, last = performance.now(), elapsed = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!running || !visible) return;
    if (!reduced) elapsed += dt;
    uniforms.uTime.value = elapsed;
    if (mixTween) mixTween(now);
    uniforms.uDim.value += (dimTarget - uniforms.uDim.value) * 0.05;

    // pointer to world (plane z = 0)
    tmp.set(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
    const dist = -camera.position.z / tmp.z;
    const mx = camera.position.x + tmp.x * dist, my = camera.position.y + tmp.y * dist;
    mouseWorld.x += (mx - mouseWorld.x) * 0.15;
    mouseWorld.y += (my - mouseWorld.y) * 0.15;
    uniforms.uMouse.value.copy(mouseWorld);
    const active = performance.now() - lastMove < 1600 ? 1 : 0;
    uniforms.uMouseStr.value += ((reduced ? 0 : active) - uniforms.uMouseStr.value) * 0.06;

    if (rotTarget === null) rotY += dt * 0.16;
    else rotY += (rotTarget - rotY) * 0.06;
    offset.x += (offsetTarget.x - offset.x) * 0.05;
    offset.y += (offsetTarget.y - offset.y) * 0.05;
    group.rotation.y = rotY + ndc.x * 0.18;
    group.rotation.x = -ndc.y * 0.12;
    group.position.set(offset.x * fitScale, offset.y, 0);
    group.scale.setScalar(fitScale);

    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  return {
    setShape,
    setDim(v) { dimTarget = v; },
    setVisible(v) { visible = v; },
    pause() { running = false; },
    resume() { running = true; last = performance.now(); },
    get current() { return current; },
  };
}
