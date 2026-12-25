// The sugar cube: a few thousand grains that rebuild into one shape per chapter.
import {WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, InstancedBufferGeometry,
  InstancedBufferAttribute, MeshStandardMaterial, DirectionalLight, HemisphereLight, PointLight, Color,
  NoToneMapping} from 'three';

const film = document.querySelector('.film'), canvas = document.querySelector('#sugar');
const chapters = [...film.querySelectorAll('.chapter')];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 700;
const SIDE = small ? 16 : 21, N = SIDE ** 3;
const TINT = ['#3b9dff', '#22d3ee', '#4f7dff', '#2fd6a0', '#8b7bff'];

// Shapes are drawn on a 2D canvas, then filled with grains and given depth.
const draw = {
  plane(c) { c.translate(200, 200); c.rotate(.72); c.beginPath(); c.moveTo(0, -178); c.bezierCurveTo(20, -168, 24, -130, 24, -62);
    c.lineTo(176, 42); c.lineTo(176, 78); c.lineTo(24, 34); c.lineTo(20, 116); c.lineTo(66, 152); c.lineTo(66, 178); c.lineTo(0, 160);
    c.lineTo(-66, 178); c.lineTo(-66, 152); c.lineTo(-20, 116); c.lineTo(-24, 34); c.lineTo(-176, 78); c.lineTo(-176, 42); c.lineTo(-24, -62);
    c.bezierCurveTo(-24, -130, -20, -168, 0, -178); c.fill(); },
  bag(c) { c.beginPath(); c.roundRect(28, 118, 344, 238, 34); c.fill(); c.lineWidth = 26; c.strokeStyle = '#000'; c.beginPath();
    c.roundRect(140, 58, 120, 90, 24); c.stroke(); c.globalCompositeOperation = 'destination-out'; c.fillRect(28, 226, 138, 16);
    c.fillRect(234, 226, 138, 16); c.lineWidth = 14; c.beginPath(); c.roundRect(172, 206, 56, 56, 10); c.stroke(); },
  pound(c) { c.lineWidth = 54; c.lineCap = 'butt'; c.lineJoin = 'round'; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(302, 118);
    c.bezierCurveTo(286, 34, 150, 26, 146, 142); c.bezierCurveTo(144, 200, 186, 262, 120, 336); c.stroke();
    c.fillRect(78, 318, 246, 52); c.fillRect(82, 188, 176, 46); },
  play(c) { c.beginPath(); c.roundRect(14, 74, 372, 252, 66); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineJoin = 'round';
    c.lineWidth = 16; c.beginPath(); c.moveTo(166, 146); c.lineTo(262, 200); c.lineTo(166, 254); c.closePath(); c.fill(); c.stroke(); },
};
function voxels(name, depth) {
  const c = Object.assign(document.createElement('canvas'), {width: 400, height: 400}).getContext('2d', {willReadFrequently: true});
  draw[name](c);
  const a = c.getImageData(0, 0, 400, 400).data, need = Math.floor(N / depth);
  let step = 30, cells = [];
  for (; step > 3; step -= .1) {
    cells = [];
    for (let y = step / 2; y < 400; y += step) for (let x = step / 2; x < 400; x += step)
      if (a[((y | 0) * 400 + (x | 0)) * 4 + 3] > 128) cells.push([x, y]);
    if (cells.length > need) break;
    voxels.best = {cells, step};
  }
  const b = voxels.best, u = 3.5 / 400, pts = [];
  for (const [x, y] of b.cells) for (let z = 0; z < depth; z++)
    pts.push([(x - 200) * u, (200 - y) * u, (z - (depth - 1) / 2) * b.step * u]);
  return finish(pts, b.step * u);
}
function cube() {
  const s = 2.15 / SIDE, h = (SIDE - 1) / 2, pts = [];
  for (let x = 0; x < SIDE; x++) for (let y = 0; y < SIDE; y++) for (let z = 0; z < SIDE; z++) pts.push([(x - h) * s, (y - h) * s, (z - h) * s]);
  return finish(pts, s);
}
function finish(pts, size) {
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
  const real = pts.length, out = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) out.set(pts[i % real], i * 3); // spare grains hide inside others
  return {p: out, size};
}

function start() {
  const shapes = [cube(), voxels('plane', 6), voxels('bag', 8), voxels('pound', 8), voxels('play', 6)];
  const gl = new WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  gl.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  gl.toneMapping = NoToneMapping; 
  const scene = new Scene(), cam = new PerspectiveCamera(30, 1, .1, 60), obj = new Group();
  scene.add(obj, new HemisphereLight('#dfeaff', '#1a2a5c', .9));
  const key = new DirectionalLight('#ffffff', 2.3); key.position.set(-1.2, 1.6, 6);
  const top = new DirectionalLight(TINT[0], 2.6); top.position.set(1, 8, 1);
  const rim = new PointLight(TINT[0], 90, 24); rim.position.set(5, -1, -1.5);
  scene.add(key, top, rim);

  const geo = new InstancedBufferGeometry().copy(new BoxGeometry(1, 1, 1));
  geo.instanceCount = N;
  const A = new InstancedBufferAttribute(new Float32Array(N * 3), 3), B = new InstancedBufferAttribute(new Float32Array(N * 3), 3);
  const R = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const t = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z);
    R.set([r * Math.cos(t), r * Math.sin(t), z, Math.random()], i * 4); }
  geo.setAttribute('aA', A); geo.setAttribute('aB', B); geo.setAttribute('aR', new InstancedBufferAttribute(R, 4));
  const U = {uT: {value: 0}, uA: {value: 1}, uB: {value: 1}, uTime: {value: 0}};
  const mat = new MeshStandardMaterial({color: '#f4f8ff', roughness: .38, metalness: .04});
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aA; attribute vec3 aB; attribute vec4 aR; uniform float uT, uA, uB, uTime; varying float vR;
      vec3 turn(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }`)
      .replace('#include <beginnormal_vertex>', `
      float st = aR.w * .45; float tt = smoothstep(st, st + .55, uT); float loose = sin(3.14159 * tt);
      float ang = loose * (2. + 5. * aR.w); vec3 ax = normalize(aR.xyz);
      vec3 objectNormal = turn(normal, ax, ang); vR = aR.w;`)
      .replace('#include <begin_vertex>', `
      vec3 home = mix(aA, aB, tt);
      vec3 drift = aR.xyz * (.5 + 1.5 * aR.w); drift += vec3(-home.y, home.x, 0.) * .5;
      drift.y += .16 * sin(uTime * .8 + aR.w * 40.);
      float size = mix(uA, uB, tt) * mix(.9 + .16 * fract(aR.w * 71.), .66, loose);
      vec3 transformed = turn(position * size, ax, ang) + home + drift * loose + aR.xyz * mix(uA, uB, tt) * .13 * (1. - loose);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= .84 + .22 * vR;');
  };
  const mesh = new Mesh(geo, mat); mesh.frustumCulled = false; obj.add(mesh);

  let W = 0, H = 0, wide = false, pair = -1, cur = 0, mx = 0, my = 0, seen = true, last = 0, time = 0;
  const size = () => { const r = canvas.parentElement.getBoundingClientRect(); W = r.width; H = r.height; wide = W > 820;
    gl.setSize(W, H, false); cam.aspect = W / H; cam.position.z = wide ? 9.4 : 9.4 * Math.max(1, .62 / cam.aspect); cam.updateProjectionMatrix(); };
  const target = () => Math.min(chapters.length - 1, Math.max(0, -film.getBoundingClientRect().top / chapters[0].offsetHeight));
  const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const load = i => { pair = i; const a = shapes[i], b = shapes[Math.min(i + 1, shapes.length - 1)];
    A.array.set(a.p); B.array.set(b.p); A.needsUpdate = B.needsUpdate = true; U.uA.value = a.size; U.uB.value = b.size; };
  const c1 = new Color(), c2 = new Color();
  const ROT = [[.52, .72], [.1, -.4], [.12, -.45], [.06, -.42], [.08, -.4]];

  function frame(now) {
    if (!seen) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!calm) time += dt;
    const goal = target(); cur += (goal - cur) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    if (Math.abs(goal - cur) < .0004) cur = goal;
    const i = Math.min(chapters.length - 2, Math.floor(cur)), f = cur - i, t = calm ? Math.round(f) : ease(.12, .88, f);
    if (i !== pair) load(i);
    U.uT.value = t; U.uTime.value = time;
    const s = ease(0, .8, cur), ra = ROT[i], rb = ROT[i + 1];
    const half = Math.tan(Math.PI / 12) * cam.position.z;            // half the visible height at the object
    obj.position.x = wide ? s * half * cam.aspect * .47 : 0;
    obj.position.y = wide ? -1.02 * (1 - s) : (-.95 * (1 - s) + half * .36 * s);
    obj.scale.setScalar(wide ? .74 + .2 * s : .86 + .08 * s);
    obj.rotation.x = ra[0] + (rb[0] - ra[0]) * t + my * .1;
    obj.rotation.y = ra[1] + (rb[1] - ra[1]) * t + mx * .22 + Math.sin(time * .5) * .16;
    top.color.copy(c1.set(TINT[i])).lerp(c2.set(TINT[i + 1]), t); rim.color.copy(top.color);
    film.style.setProperty('--glow', '#' + top.color.getHexString());
    chapters.forEach((el, k) => { el.style.setProperty('--o', (1 - ease(.22, .5, Math.abs(cur - k))).toFixed(3)); });
    gl.render(scene, cam);
    requestAnimationFrame(frame);
  }
  new ResizeObserver(size).observe(canvas.parentElement); size();
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) { last = performance.now(); requestAnimationFrame(frame); } }).observe(film);
  if (!small && !calm) addEventListener('pointermove', e => { mx += ((e.clientX / innerWidth * 2 - 1) - mx) * .12; my += ((e.clientY / innerHeight * 2 - 1) - my) * .12; }, {passive: true});
  film.classList.add('live');
  requestAnimationFrame(frame);
}
try { start(); } catch (e) { film.classList.add('flat'); console.warn('3D is off:', e.message); }
