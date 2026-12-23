import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { clamp, lerp, smooth, ease, glow, glowTex, blobShadow } from './util.js';
import { buildBike, buildSprocket } from './bike.js';
import { buildSky, buildGround, buildGarage, buildTree, buildGift, buildJerrycan, coneR, TREE_TOP } from './world.js';
import { LANGS } from './i18n.js';
import * as audio from './audio.js';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- name, language, sharing ---------- */
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const params = new URLSearchParams(location.search);
const cleanName = s => (s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
const name = cleanName(params.get('n'));
const mine = !!name && params.has('moje');
const lang = [params.get('l'), store.get('motorka_lang')].find(l => Object.hasOwn(LANGS, l)) || 'cs';
const L = LANGS[lang];

function pageUrl(changes) {
  const u = new URL(location.href), q = new URLSearchParams();
  const v = { n: name, l: lang, moje: mine ? '1' : '', ...changes };
  for (const k in v) if (v[k]) q.set(k, v[k]);
  u.search = q; u.hash = '';
  return u.href;
}

function setupText() {
  document.documentElement.lang = lang;
  document.title = L.title;
  if (name) { const b = document.createElement('b'); b.textContent = name; b.style.fontSize = `min(${Math.min(13, 150 / name.length).toFixed(1)}vw,56px)`; $('intro').append(b, L.introName); }
  else $('intro').textContent = L.intro;
  $('hinttext').textContent = L.tapBike;
  $('h1').textContent = L.h1; $('m').textContent = L.msg; $('love').textContent = L.love;
  $('ask').textContent = L.ask; $('nome').placeholder = L.ph; $('nome').setAttribute('aria-label', L.ph.replace('👉 ', '')); $('ok').textContent = L.ok;
  $('yours').textContent = L.yours; $('send').textContent = L.send;

  const quick = lang === 'cs' ? 'sk' : 'cs';
  $('quick').textContent = LANGS[quick].name; $('quick').href = pageUrl({ l: quick });
  $('globe').setAttribute('aria-label', L.langs);
  for (const k in LANGS) { const a = document.createElement('a'); a.textContent = LANGS[k].name; a.href = pageUrl({ l: k }); if (k === lang) a.setAttribute('aria-current', 'true'); $('menu').append(a); }
  $('globe').onclick = () => $('globe').setAttribute('aria-expanded', String($('menu').classList.toggle('on')));
  store.set('motorka_lang', lang);

  $('nome').value = mine ? name : cleanName(store.get('motorka_name'));
  $('form').onsubmit = e => {
    e.preventDefault();
    const n = cleanName($('nome').value);
    if (!n) { const i = $('nome'); i.classList.remove('no'); void i.offsetWidth; i.classList.add('no'); i.focus(); return; }
    store.set('motorka_name', n);
    location.href = pageUrl({ n, moje: '1' });
  };
  if (mine) {
    const link = pageUrl({ moje: '' });
    $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(L.wa + '\n' + link);
    $('fb').href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link);
    $('share').classList.add('mine', 'on');
  }
}
setupText();

/* ---------- renderer ---------- */
let W = innerWidth, H = innerHeight;
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
let dpr = Math.min(devicePixelRatio || 1, 2);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0c1434, 0.021);
const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 160);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.42, 0.55, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// small hand-made environment: night blue with a few warm and cold lamps for the chrome to reflect
{
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x0c1536);
  const lamp = (c, k, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); env.add(m); };
  lamp(0xffc27a, 9, 4, 3, 5, 0.9); lamp(0xffa050, 7, -5, 1, 4, 0.8); lamp(0x9fc0ff, 8, -3, 7, -2, 1.3); lamp(0x6fe0c0, 3, 5, 5, -5, 1.3); lamp(0xffffff, 7, 0, 8, 4, 0.9);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 24), new THREE.MeshBasicMaterial({ color: 0x39406e })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2; env.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.6;
  pm.dispose();
}
scene.add(new THREE.HemisphereLight(0x6f8fe0, 0x3a2856, 0.42));
const moonLight = new THREE.DirectionalLight(0x9db8ff, 0.62); moonLight.position.set(-6, 9, 7); scene.add(moonLight);

/* ---------- scene ---------- */
const sky = buildSky(scene);
buildGround(scene);
buildGarage(scene, L.garage);
const tree = buildTree(scene);
const treeLights = [[-2, 1.3, 3], [2.4, 2.4, 2.4], [0, 4.6, 2]].map(p => { const l = new THREE.PointLight(0xffb066, 0, 8, 1.7); l.position.set(...p); scene.add(l); return l; });
const halos = new THREE.Points(tree.halo, new THREE.PointsMaterial({ size: 0.5, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(halos);

const GIFT = new THREE.Vector3(0.82, 0, 2.95);
const gift = buildGift({ w: 0.86, h: 0.56, d: 0.78, box: 0xb80f1c, ribbon: 0xffb52e, tag: name ? [L.from, name] : [L.tag], stars: true });
gift.position.copy(GIFT); gift.rotation.y = -0.22; scene.add(gift);
const giftLight = new THREE.PointLight(0xffc060, 0, 7, 1.8); giftLight.position.set(GIFT.x, 1.15, GIFT.z + 0.9); scene.add(giftLight);
const giftBeam = glow(0xffc866, 3.4, 0); giftBeam.position.set(GIFT.x, 0.8, GIFT.z); scene.add(giftBeam);
for (const [x, z, r, o] of [[0.1, 2.75, 0.2, { w: 0.55, h: 0.6, d: 0.5, box: 0x1b2f66, ribbon: 0xd88a3a }], [-1.95, 2.55, 0.5, { w: 0.66, h: 0.42, d: 0.6, box: 0x1f5a34, ribbon: 0xe04038 }], [-1.55, 3.1, -0.25, { w: 0.42, h: 0.28, d: 0.4, box: 0xe9dcc2, ribbon: 0xe08a20 }], [2.35, 2.2, -0.4, { w: 0.5, h: 0.4, d: 0.5, box: 0x6a1a66, ribbon: 0xffd070 }]]) {
  const g = buildGift(o); g.position.set(x, 0, z); g.rotation.y = r; scene.add(g);
}
const can = buildJerrycan(); can.position.set(1.72, 0, 2.95); can.rotation.y = -0.5; scene.add(can);

// Santa's bike
const BIKE = 0.5, START = new THREE.Vector3(-0.5, 0, 4.0);
const bike = buildBike(); bike.scale.setScalar(BIKE); bike.position.copy(START); scene.add(bike);
const bikeShadow = blobShadow(1.5, 0.7, 0.8); scene.add(bikeShadow);
const bikeLight = new THREE.PointLight(0xffc66e, 2, 5, 1.8); scene.add(bikeLight);
const bikeGlow = glow(0xffa53a, 1.6, 0.3); scene.add(bikeGlow);

// glowing sprocket star + lens flare on the tree top, revealed on arrival
const TOP = new THREE.Vector3(0, TREE_TOP + 0.02, 0);
const topper = new THREE.Group(); topper.position.set(0, TOP.y + 0.42, -0.25); scene.add(topper);
const halo = buildSprocket(new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0xff9a1c, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 }), 0.78); topper.add(halo);
const flareH = glow(0xffc060, 1, 0.4), flareV = glow(0xffc060, 1, 0.4), flareC = glow(0xff8a20, 3.4, 0.2); topper.add(flareH, flareV, flareC);
topper.visible = false;

// second bike that leaps out of the present
const flyer = buildBike(); flyer.scale.setScalar(0.62); flyer.visible = false; scene.add(flyer);

/* ---------- particles ---------- */
const MAX = 3200, pPos = new Float32Array(MAX * 3).fill(-99), pCol = new Float32Array(MAX * 3), pSize = new Float32Array(MAX);
const pVel = new Float32Array(MAX * 3), pBase = new Float32Array(MAX * 3), pLife = new Float32Array(MAX), pFull = new Float32Array(MAX), pGrav = new Float32Array(MAX);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); sparkGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3)); sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
const pointScale = { value: 1 };
const sparkMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: glowTex }, uS: pointScale },
  vertexShader: 'attribute vec3 color;attribute float aSize;uniform float uS;varying vec3 c;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uS/-m.z;gl_Position=projectionMatrix*m;}',
  fragmentShader: 'uniform sampler2D map;varying vec3 c;void main(){gl_FragColor=vec4(c*texture2D(map,gl_PointCoord).a,1.);}',
});
const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; scene.add(sparks);
let pNext = 0;
const GOLD = new THREE.Color(1.8, 1.05, 0.35), WHITE = new THREE.Color(1.6, 1.5, 1.3);
function spark(x, y, z, vx, vy, vz, life, c, grav = 1, size = 0.13) {
  const i = pNext; pNext = (pNext + 1) % MAX;
  pPos.set([x, y, z], i * 3); pVel.set([vx, vy, vz], i * 3); pBase.set([c.r, c.g, c.b], i * 3);
  pLife[i] = pFull[i] = life; pGrav[i] = grav; pSize[i] = size * rand(0.7, 1.3);
}
function sphere(p, n, speed, life, c, grav, size) {
  for (let i = 0; i < n; i++) { const u = rand(-1, 1), a = rand(0, 6.283), r = Math.sqrt(1 - u * u), v = speed * rand(0.75, 1.05); spark(p.x, p.y, p.z, Math.cos(a) * r * v, u * v, Math.sin(a) * r * v, life * rand(0.7, 1.2), c, grav, size); }
}
function updateSparks(dt, t) {
  const drag = Math.exp(-dt * 1.5);
  for (let i = 0; i < MAX; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt; const k = i * 3;
    if (pLife[i] <= 0) { pCol[k] = pCol[k + 1] = pCol[k + 2] = 0; pPos[k + 1] = -99; continue; }
    pVel[k] *= drag; pVel[k + 1] = pVel[k + 1] * drag - pGrav[i] * dt; pVel[k + 2] *= drag;
    for (let j = 0; j < 3; j++) pPos[k + j] += pVel[k + j] * dt;
    const f = pLife[i] / pFull[i], b = f * f * (0.7 + 0.3 * Math.sin(t * 34 + i));
    for (let j = 0; j < 3; j++) pCol[k + j] = pBase[k + j] * b;
  }
  sparkGeo.attributes.position.needsUpdate = sparkGeo.attributes.color.needsUpdate = sparkGeo.attributes.aSize.needsUpdate = true;
}

// falling snow
const FL = 420, fPos = new Float32Array(FL * 3), fV = new Float32Array(FL);
for (let i = 0; i < FL; i++) { fPos.set([rand(-10, 10), rand(0, 13), rand(-8, 10)], i * 3); fV[i] = rand(0.3, 0.8); }
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.075, map: glowTex, color: 0xdfe9ff, transparent: true, opacity: 0.8, depthWrite: false })); snow.frustumCulled = false; scene.add(snow);

// fireworks
const FW = [[2.2, 0.35, 0.3], [2, 1.3, 0.35], [0.4, 1.7, 0.7], [0.45, 0.8, 2.2], [1.9, 0.5, 1.7], [1.8, 1.7, 1.4]].map(c => new THREE.Color(...c));
const rockets = [], flash = new THREE.PointLight(0xffffff, 0, 40, 1.2); scene.add(flash);
const rocket = (x, y, z) => rockets.push({ x, z, y: 0.5, ty: y, c: FW[Math.floor(rand(0, 6))] });

/* ---------- the name in the sky ---------- */
const sign = new THREE.Group(); scene.add(sign); sign.visible = false;
const TXT = 1100, tFrom = new THREE.Vector3(GIFT.x, 0.5, GIFT.z), tGeo = new THREE.BufferGeometry();
const tPos = new Float32Array(TXT * 3), tCol = new Float32Array(TXT * 3), tSize = new Float32Array(TXT).fill(0.13), targets = [];
tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3)); tGeo.setAttribute('aSize', new THREE.BufferAttribute(tSize, 1));
const textPts = new THREE.Points(tGeo, sparkMat); textPts.frustumCulled = false; textPts.visible = false; scene.add(textPts);
const text = name || L.sky;
const face = document.createElement('canvas'), aura = document.createElement('canvas'), cells = [];
{
  face.width = aura.width = 1024; const g0 = face.getContext('2d'), font = s => `italic 700 ${s}px Georgia, "Times New Roman", serif`;
  g0.font = font(200); const fs = Math.min(230, 200 * 920 / g0.measureText(text).width), h = Math.ceil(fs * 1.75);
  face.height = aura.height = h;
  const g = face.getContext('2d', { willReadFrequently: true }), a = aura.getContext('2d');
  for (const c of [g, a]) { c.font = font(fs); c.textAlign = 'center'; c.textBaseline = 'middle'; }
  g.fillText(text, 512, h / 2);
  const d = g.getImageData(0, 0, 1024, h).data;
  for (let y = 0; y < h; y += 3) for (let x = 0; x < 1024; x += 3) if (d[(y * 1024 + x) * 4 + 3] > 128) cells.push([x / 1024 - 0.5, 0.5 - y / h]);
  g.clearRect(0, 0, 1024, h);
  const grad = g.createLinearGradient(0, h / 2 - fs * 0.5, 0, h / 2 + fs * 0.45); grad.addColorStop(0, '#fff6cf'); grad.addColorStop(0.45, '#ffd668'); grad.addColorStop(1, '#ff9d2b');
  g.lineJoin = 'round'; g.lineWidth = fs * 0.07; g.strokeStyle = '#7a2a08'; g.strokeText(text, 512, h / 2); g.fillStyle = grad; g.fillText(text, 512, h / 2);
  a.shadowColor = '#ff8a1c'; a.shadowBlur = fs * 0.28; a.fillStyle = 'rgba(255,130,30,.8)'; a.fillText(text, 512, h / 2); a.fillText(text, 512, h / 2);
}
const plane = (c, blending, z) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, face.height / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, blending })); m.position.z = z; m.renderOrder = 20 + z; sign.add(m); return m; };
const auraMesh = plane(aura, THREE.AdditiveBlending, -0.02), faceMesh = plane(face, THREE.NormalBlending, 0);

/* ---------- camera ---------- */
const views = {};
const view = (px, py, pz, lx, ly, lz) => ({ pos: new THREE.Vector3(px, py, pz), look: new THREE.Vector3(lx, ly, lz) });
function layout() {
  const asp = W / H, narrow = Math.max(1, 0.62 / asp);           // pull back on slim phones
  views.far = view(0.6, 3.4, 15 * narrow, 0, 3, 0);
  views.intro = view(0.1, 1.35, 3.8 + 4.7 * narrow, 0.05, 1.5, 0);
  views.rise = view(-0.5, 2.6, 13.2 * narrow, 0, 3.15, 0);
  views.gift = view(0.95, 1.3, GIFT.z + 3.9 * narrow, 0.6, 0.98, GIFT.z);
  views.sky = view(0.2, 2.3, 15.5 * narrow, 0, 5.35, 0);
  // place the name in the upper part of the final view
  const c = new THREE.PerspectiveCamera(45, asp, 0.1, 100); c.position.copy(views.sky.pos); c.lookAt(views.sky.look); c.updateMatrixWorld();
  const dir = new THREE.Vector3(0, name ? 0.31 : 0.45, 0.5).unproject(c).sub(c.position).normalize();
  sign.position.copy(c.position).addScaledVector(dir, (c.position.z + 0.6) / -dir.z);
  sign.quaternion.copy(c.quaternion);
  const d = sign.position.distanceTo(c.position);
  sign.userData.w = Math.min(2 * Math.tan(Math.PI / 8) * d * asp * 0.98, 8.6);
  sign.scale.setScalar(sign.userData.w); sign.updateMatrixWorld();
  for (let i = 0; i < TXT; i++) {
    const [x, y] = cells[Math.floor(i * cells.length / TXT)], t = targets[i] || (targets[i] = { p: new THREE.Vector3(), m: new THREE.Vector3(rand(-3.5, 3.5), rand(3, 8), rand(-1, 3)), d: rand(0, 1.1), ph: rand(0, 6) });
    t.p.set(x, y * face.height / 1024, 0.004).applyMatrix4(sign.matrixWorld);
  }
}
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setPixelRatio(dpr); renderer.setSize(W, H); composer.setPixelRatio(dpr); composer.setSize(W, H);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  pointScale.value = H * dpr / (2 * Math.tan(Math.PI / 8)); layout();
}
resize();
const cam = view(0, 0, 0, 0, 0, 0); let move = null, current = 'far';
cam.pos.copy(views.far.pos); cam.look.copy(views.far.look);
const flyTo = (key, dur) => { current = key; move = { pos: cam.pos.clone(), look: cam.look.clone(), t0: now, dur }; };
addEventListener('resize', () => {
  // the on-screen keyboard also fires resize; ignore it
  if (document.activeElement === $('nome') && innerWidth === W) return;
  resize(); move = null; cam.pos.copy(views[current].pos); cam.look.copy(views[current].look);
});

/* ---------- story: 0 waiting → 1 riding up → 2 lit → 3 gift → 4 sky ---------- */
const RIDE = 4.8, TURNS = 3;
let state = 0, now = 0, last = 0, tRide = 0, tTop = 0, tOpen = 0, lit = 0, nextShow = 0;
const show = (id, on = true) => $(id).classList.toggle('on', on);

const a0 = Math.atan2(START.x, START.z), r0 = Math.hypot(START.x, START.z);
function ridePath(t, out) {
  const a = lerp(a0, Math.PI * 2 * TURNS, t), y = TOP.y * smooth(clamp((t - 0.04) / 0.96)) ** 1.05;
  const r = lerp(lerp(r0, coneR(y) + 0.42, smooth(t / 0.14)), 0, smooth((t - 0.86) / 0.14));
  out.set(Math.sin(a) * r, y, Math.cos(a) * r);
  return a;
}
const pA = new THREE.Vector3(), pB = new THREE.Vector3();

function advance() {
  if (state === 0) {
    state = 1; tRide = now; show('intro', false); show('hint', false); show('ring', false); show('menu', false); $('lang').classList.add('off');
    flyTo('rise', RIDE + 0.4); audio.start(RIDE);
  } else if (state === 3) {
    state = 4; tOpen = now; nextShow = now + 5.5; show('hint', false); show('ring', false);
    textPts.visible = sign.visible = flyer.visible = true;
    flyTo('sky', 3.6); audio.open();
    sphere(pA.set(GIFT.x, 0.6, GIFT.z), 130, 3, 1.4, GOLD, 1.5);
    for (const [d, x, y, z] of [[1, -2.6, 7.6, -5], [1.6, 2.6, 8.4, -4], [2.3, 0.2, 9.6, -6], [2.9, -3, 6.4, -3], [3.5, 3, 6.8, -5]]) setTimeout(() => rocket(x, y, z), d * 1000);
    if (name) setTimeout(() => show('msg'), 3800);
    setTimeout(() => show('share'), 5600);
  }
}


/* ---------- input: tap anywhere to continue, drag to look around ---------- */
let drag = null, yaw = 0, tilt = 0;
$('c').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, d: 0 }; show('menu', false); });
addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.d += Math.abs(dx) + Math.abs(dy);
  yaw = clamp(yaw - dx / W * 1.6, -0.7, 0.7); tilt = clamp(tilt + dy / H * 0.8, -0.1, 0.3);
});
addEventListener('pointerup', () => { if (drag && drag.d < 14) advance(); drag = null; });
addEventListener('pointercancel', () => { drag = null; });
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && (e.target === document.body)) { e.preventDefault(); advance(); } if (e.key === 'Escape') show('menu', false); });

/* ---------- frame ---------- */
const proj = new THREE.Vector3(), col = new THREE.Color();
function pin(el, p, dy = 0, half = 0) { proj.copy(p).project(camera); const x = clamp((proj.x * 0.5 + 0.5) * W, half, W - half); el.style.transform = `translate(${x.toFixed(1)}px,${((0.5 - proj.y * 0.5) * H + dy).toFixed(1)}px)`; }
const hintHalf = Math.min(125, W / 2);
let frames = 0, slow = 0, bloomOn = true;

function frame(ms) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  now = ms / 1000; const raw = now - last, dt = Math.min(0.05, raw || 0.016); last = now;
  // step quality down on slow devices
  if (++frames > 40 && frames < 400) { if (raw > 0.036) slow++; if (slow > 50) { slow = 0; if (dpr > 1) { dpr = 1; resize(); } else bloomOn = false; } }
  sky.uniforms.uTime.value = now;

  if (move) {
    const t = (now - move.t0) / move.dur, e = ease(t), v = views[current];
    cam.pos.lerpVectors(move.pos, v.pos, e); cam.look.lerpVectors(move.look, v.look, e); if (t >= 1) move = null;
  }
  if (!drag) { yaw *= Math.exp(-dt * 0.7); tilt *= Math.exp(-dt * 0.7); }
  const dx = cam.pos.x - cam.look.x, dz = cam.pos.z - cam.look.z, R = Math.hypot(dx, dz), ang = Math.atan2(dx, dz) + yaw + (calm ? 0 : Math.sin(now * 0.21) * (state === 0 ? 0.02 : 0.04));
  camera.position.set(cam.look.x + Math.sin(ang) * R, Math.max(0.3, cam.pos.y + tilt * R * 0.5), cam.look.z + Math.cos(ang) * R);
  camera.lookAt(cam.look);

  /* bike */
  const u = bike.userData, spin = v => { u.front.rotation.z -= v * dt; u.rear.rotation.z -= v * dt; };
  let litY = -1;
  if (state === 0) {
    bike.position.copy(START); bike.position.y = Math.sin(now * 38) * 0.0025;
    bike.rotation.set(0, -0.32, Math.sin(now * 31) * 0.004);
    const k = 0.5 + 0.5 * Math.sin(now * 4.2); u.headGlow.scale.setScalar(0.7 + 0.35 * k); bikeLight.intensity = 1.1 + 0.7 * k; bikeGlow.material.opacity = 0.08 + 0.08 * k;
    if (Math.random() < 0.2) spark(START.x - 0.5, 0.15, START.z - 0.05, rand(-0.5, -0.2), rand(0.05, 0.25), 0, rand(0.5, 1), col.setRGB(0.16, 0.17, 0.22), -0.2, 0.3);
  } else if (state === 1) {
    const t = clamp((now - tRide) / RIDE), e = ease(t) * 0.45 + smooth(t) * 0.55, a = ridePath(e, bike.position);
    ridePath(Math.min(1, e + 0.004), pA); ridePath(Math.max(0, e - 0.004), pB); pA.sub(pB);
    const flat = smooth((e - 0.86) / 0.14), pitch = Math.atan2(pA.y, Math.hypot(pA.x, pA.z));
    bike.rotation.set(-0.3 * smooth(e / 0.1) * (1 - flat), a - 0.32 * (1 - smooth(e / 0.08)) , lerp(pitch, 0.42, flat) + 0.45 * Math.exp(-(((t - 0.1) / 0.07) ** 2)));
    spin(24); litY = bike.position.y + 0.25; lit = 0.45 * t; bikeLight.intensity = 3; u.headGlow.scale.setScalar(0.9); bikeGlow.material.opacity = 0.22;
    // exhaust sparks
    for (let i = 0; i < 5; i++) { pA.set(-1, 0.25, rand(-0.2, 0.2)); bike.localToWorld(pA); spark(pA.x, pA.y, pA.z, rand(-0.4, 0.4), rand(-0.1, 0.5), rand(-0.4, 0.4), rand(0.6, 1.5), i % 4 ? GOLD : WHITE, 0.8); }
    if (t >= 1) {
      state = 2; tTop = now; topper.visible = true; audio.arrive();
      sphere(topper.position, 140, 3.6, 1.6, GOLD, 1.6);
      setTimeout(() => { flyTo('gift', 2.8); setTimeout(() => { state = 3; $('hinttext').textContent = L.tapGift; $('hand').hidden = false; show('hint'); show('ring'); }, 2500); }, 2000);
    }
  }
  if (state >= 2) {
    const o = now - tTop, pop = Math.max(0, 1 - o / 0.7);
    bike.position.copy(TOP); bike.position.y += 0.01;
    bike.rotation.set(0, 0, 0.42 + (calm ? 0 : Math.sin(now * 1.7) * 0.06)); bike.scale.setScalar(BIKE * (1 + 0.25 * Math.sin(clamp(o / 0.7) * Math.PI))); spin(6);
    lit = Math.max(lit, 0.45 + 0.55 * clamp(o / 0.9)); litY = 99;
    topper.scale.setScalar(ease(o / 0.5) || 0.001); halo.rotation.z = now * 0.35;
    const k = 2.7 + 0.5 * Math.sin(now * 2.3) + 4 * pop; flareH.scale.set(k * 1.5, 0.15, 1); flareV.scale.set(0.15, k * 1.6, 1); flareC.scale.setScalar(2.8 + 3 * pop);
    u.headGlow.scale.setScalar(0.5); bikeLight.intensity = 1.6 + 14 * pop; bikeGlow.material.opacity = 0;
  }
  bikeLight.position.set(bike.position.x + 0.2, bike.position.y + 0.7, bike.position.z + 0.6);
  bikeGlow.position.copy(bike.position); bikeGlow.position.y += 0.4;
  bikeShadow.position.set(bike.position.x, 0.02, bike.position.z); bikeShadow.rotation.z = bike.rotation.y; bikeShadow.material.opacity = 0.8 * clamp(1 - bike.position.y * 2);
  // a wheelie pivots on the rear wheel, not on the middle of the bike
  const w = bike.rotation.z; if (state === 2 || state > 2) { bike.position.x += 0.36 * (Math.cos(w) - 1) ; bike.position.y += 0.36 * Math.sin(w) * 0.9; }

  /* tree lights */
  if (state > 0) {
    tree.lights.forEach((l, i) => {
      if (!l.on && l.p.y <= litY) l.on = now;
      if (!l.on) return;
      const k = (0.75 + 0.25 * Math.sin(now * 2.4 + l.ph)) * (1 + 1.6 * Math.max(0, 1 - (now - l.on) / 0.45));
      tree.bulbs.setColorAt(i, col.copy(l.c).multiplyScalar(2.3 * k));
      tree.haloCol.set([l.c.r * k * 0.42, l.c.g * k * 0.42, l.c.b * k * 0.42], i * 3);
    });
    tree.bulbs.instanceColor.needsUpdate = true; tree.halo.attributes.color.needsUpdate = true;
  }
  treeLights.forEach((l, i) => { l.intensity = lit * 5.5 * (0.93 + 0.07 * Math.sin(now * 3 + i * 2)); });

  /* present */
  const { lid } = gift.userData;
  if (state === 3) {
    const k = Math.max(0, Math.sin(now * 3.4));
    gift.rotation.z = Math.sin(now * 17) * 0.05 * k; gift.position.y = 0.05 * k; lid.position.y = 0.56 + 0.03 * k; giftLight.intensity = 0.8 + 0.9 * k; giftBeam.material.opacity = 0.08 * k;
  } else if (state === 4) {
    const o = now - tOpen;
    gift.rotation.z = 0; gift.position.y = 0;
    const f = clamp(o / 1.1); // lid flies off and lands behind
    lid.position.set(0.95 * f, 0.56 + 7 * f * (1 - f) - 0.5 * f, -0.5 * f); lid.rotation.set(-6.283 * f, 0, -0.25 * f);
    giftLight.intensity = 5 * Math.max(0.25, 1 - o / 4); giftBeam.material.opacity = 0.5 * smooth(o / 0.25) * (1 - 0.7 * smooth((o - 0.9) / 1.8));
    if (o < 2.6) for (let i = 0; i < 5; i++) spark(GIFT.x + rand(-0.2, 0.2), 0.5, GIFT.z + rand(-0.2, 0.2), rand(-0.5, 0.5), rand(3, 8), rand(-0.5, 0.5), rand(0.6, 1.3), GOLD, 1.5);
    sky.uniforms.uAurora.value = 0.55 + 0.5 * smooth(o / 4);
    // the second Santa: jumps out, loops up past the moon and rides away
    const q = (o - 0.25) / 5.2;
    if (q > 0 && q < 1) {
      const P = (s, v) => v.set(GIFT.x + Math.sin(s * 5.2) * 3.4 * (0.25 + s) - s * s * 9, 0.4 + 11 * Math.sin(Math.min(1, s * 0.9) * 1.6), GIFT.z - s * 16);
      P(q, flyer.position); P(q + 0.01, pA); pA.sub(flyer.position);
      flyer.rotation.set(0, Math.atan2(-pA.z, pA.x), clamp(Math.atan2(pA.y, Math.hypot(pA.x, pA.z)), -0.6, 0.9)); flyer.scale.setScalar(0.62 * smooth(q / 0.08) + 0.001);
      for (let i = 0; i < 6; i++) spark(flyer.position.x + rand(-0.1, 0.1), flyer.position.y + rand(0, 0.2), flyer.position.z, rand(-0.3, 0.3), rand(-0.4, 0.1), rand(-0.3, 0.3), rand(0.8, 1.9), i % 3 ? GOLD : WHITE, 0.4, 0.16);
    } else if (q >= 1) flyer.visible = false;
    // sparks gather into the name
    targets.forEach((t, i) => {
      const s = (o - 1.5 - t.d) / 2, k = i * 3; let b = 0;
      if (s > 0 && s < 1) { const e = 1 - (1 - s) ** 3, m = 1 - e; for (const [j, c] of ['x', 'y', 'z'].entries()) tPos[k + j] = m * m * tFrom[c] + 2 * m * e * t.m[c] + e * e * t.p[c]; b = 1.2; }
      else if (s >= 1) { tPos[k] = t.p.x; tPos[k + 1] = t.p.y; tPos[k + 2] = t.p.z; b = Math.max(0.22, 1.2 - (s - 1) * 0.8) * (0.5 + 0.5 * Math.sin(now * 2.6 + t.ph)) ** 3; }
      tCol[k] = b; tCol[k + 1] = b * 0.72; tCol[k + 2] = b * 0.3;
    });
    tGeo.attributes.position.needsUpdate = tGeo.attributes.color.needsUpdate = true;
    const v = clamp((o - 3.7) / 0.9); faceMesh.material.opacity = v; auraMesh.material.opacity = v * (0.7 + 0.15 * Math.sin(now * 2.1));
    if (o < 75 && now > nextShow) { nextShow = now + 2.1; rocket(rand(-4, 4), rand(6.5, 10), rand(-7, -3)); }
  }

  /* fireworks */
  flash.intensity *= Math.exp(-dt * 5);
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]; r.y += 11 * dt; spark(r.x, r.y, r.z, rand(-0.15, 0.15), rand(-0.8, 0), 0, 0.55, GOLD, 0.5);
    if (r.y >= r.ty) { rockets.splice(i, 1); pA.set(r.x, r.y, r.z); sphere(pA, 150, 4.4, 2, r.c, 1, 0.19); sphere(pA, 60, 2.2, 1.6, WHITE, 1, 0.14); flash.position.copy(pA); flash.color.copy(r.c); flash.intensity = 26; audio.boom(now - tOpen > 5.5 ? 0.5 : 1); }
  }
  updateSparks(dt, now);
  for (let i = 0; i < FL; i++) { const k = i * 3; fPos[k + 1] -= fV[i] * dt; fPos[k] += Math.sin(now * 0.7 + i) * 0.14 * dt; if (fPos[k + 1] < 0) { fPos[k + 1] = 13; fPos[k] = rand(-10, 10); } }
  snowGeo.attributes.position.needsUpdate = true;

  bloom.enabled = bloomOn; composer.render();

  if (state === 0) { pA.copy(START); pA.y = 0.34; pin($('ring'), pA); pA.y = mine ? 0.95 : 0; pin($('hint'), pA, mine ? -26 : 20, hintHalf); }
  else if (state === 3) { pA.copy(GIFT); pA.y = 0.3; pA.z += 0.4; pin($('ring'), pA); pA.y = 0; pin($('hint'), pA, 18, 110); }
  if (frames === 1) {
    document.body.classList.add('go'); flyTo('intro', calm ? 0.01 : 4.5);
    setTimeout(() => { if (state === 0) { show('intro'); show('hint'); show('ring'); } }, 1400);
  }
}
window.motorka = { get state() { return state; } };
requestAnimationFrame(frame);
