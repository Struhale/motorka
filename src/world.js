import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rnd, mat, mesh, tube, canvasTex, glow, blobShadow, lerp } from './util.js';
import { buildHelmet, buildSprocket } from './bike.js';

const SNOW = 0xdfe8ff;

/* ---------- sky ---------- */
export function buildSky(scene) {
  const uniforms = { uTime: { value: 0 }, uAurora: { value: 0.55 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform float uTime,uAurora;
      float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        float y=max(p.y,0.);
        vec3 c=mix(vec3(.030,.052,.15),vec3(.004,.010,.042),smoothstep(0.,.65,y));
        c+=vec3(.035,.022,.06)*exp(-y*9.);
        float a=atan(p.x,-p.z);
        for(int i=0;i<2;i++){
          float k=float(i);
          float base=.13+.09*k+.05*sin(a*3.+uTime*.12+k*2.)+.05*n(vec2(a*4.+k*9.,uTime*.08));
          float rays=.35+.65*n(vec2(a*26.+k*30.,uTime*.25));
          float v=smoothstep(base,base+.03,y)*exp(-(y-base)*(6.5+k*2.));
          float m=smoothstep(.05,.5,n(vec2(a*1.7+k*4.+3.,uTime*.03)));
          c+=mix(vec3(.05,.75,.45),vec3(.25,.25,.75),smoothstep(0.,.35,y-base))*v*rays*m*uAurora*.3;
        }
        vec2 g=vec2(a*46.,p.y*60.),id=floor(g);float r=h(id);
        if(r>.955){vec2 o=fract(g)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.6;
          c+=vec3(.8,.88,1.)*smoothstep(.11,0.,length(o))*(.45+.55*sin(uTime*(1.+r*2.)+r*900.))*smoothstep(.04,.25,y);}
        c+=(h(gl_FragCoord.xy)-.5)/200.;
        gl_FragColor=vec4(c,1.);
      }`,
  }));
  sky.renderOrder = -10;
  scene.add(sky);

  const moon = new THREE.Group();
  const face = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#fdf8e8'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(190,190,205,${rnd(0.1, 0.32)})`; g.beginPath(); g.arc(rnd(0, w), rnd(0, w), rnd(6, 34), 0, 7); g.fill(); }
  });
  moon.add(new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.MeshBasicMaterial({ map: face, fog: false, color: new THREE.Color(0.95, 0.95, 0.9) })));
  const halo = glow(0x5f80d0, 12, 0.3); halo.position.z = -0.1; moon.add(halo);
  moon.position.set(-9.6, 15.5, -38);
  moon.lookAt(0, 2, 12);
  scene.add(moon);
  return { uniforms, moon };
}

/* ---------- ground, hills, pines, tyre tracks ---------- */
const hill = (x, z) => {
  const r = Math.hypot(x, z);
  return Math.max(0, r - 11) * 0.05 * (1 + Math.sin(x * 0.35 + 1) * 0.6 + Math.sin(z * 0.28 + x * 0.12) * 0.6);
};
export function buildGround(scene) {
  const geo = new THREE.PlaneGeometry(110, 110, 110, 110);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const bump = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 1500; i++) { const v = Math.floor(rnd(90, 170)); g.fillStyle = `rgba(${v},${v},${v},.3)`; g.beginPath(); g.arc(rnd(0, w), rnd(0, w), rnd(1, 7), 0, 7); g.fill(); }
  }, false);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(26, 26);
  scene.add(new THREE.Mesh(geo, mat(SNOW, 0.92, 0, { bumpMap: bump, bumpScale: 1.6 })));

  // tyre track: ribbon with a tread texture, from the garage to the start position
  const tex = canvasTex(64, 128, (g, w, h) => {
    const e = g.createLinearGradient(0, 0, w, 0);
    e.addColorStop(0, 'rgba(38,44,82,0)'); e.addColorStop(0.2, 'rgba(38,44,82,.6)'); e.addColorStop(0.8, 'rgba(38,44,82,.6)'); e.addColorStop(1, 'rgba(38,44,82,0)');
    g.fillStyle = e; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(20,24,52,.85)'; g.lineWidth = 9;
    for (let y = -32; y < h + 32; y += 32) { g.beginPath(); g.moveTo(12, y); g.lineTo(32, y + 14); g.lineTo(52, y); g.stroke(); }
  });
  tex.wrapT = THREE.RepeatWrapping;
  const track = pts => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const n = 90, pos = [], uv = [], idx = [], len = curve.getLength();
    for (let i = 0; i <= n; i++) {
      const c = curve.getPointAt(i / n), t = curve.getTangentAt(i / n), w = 0.075;
      pos.push(c.x - t.z * w, 0.015 + hill(c.x, c.z), c.z + t.x * w, c.x + t.z * w, 0.015 + hill(c.x, c.z), c.z - t.x * w);
      uv.push(0, (i / n) * len * 2.2, 1, (i / n) * len * 2.2);
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 1;
    scene.add(m);
  };
  track([[-5.2, -1.6], [-4.8, 1], [-3.6, 3], [-1.9, 4.1], [-0.6, 4.05]]);
  track([[-5.6, -1.6], [-5.4, 2], [-3.5, 5], [0, 6.3], [4, 5.6], [8, 2], [13, -2]]);

  // pines
  const layers = [];
  for (let l = 0; l < 7; l++) {
    const r = 1.35 * (1 - l / 7.6), h = 1.25, g = new THREE.ConeGeometry(r, h, 22, 1, true), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) {
      const a = Math.atan2(q.getZ(i), q.getX(i)), k = 0.72 + 0.4 * Math.abs(Math.sin(a * 5.5 + l * 1.7));
      q.setXYZ(i, q.getX(i) * k, q.getY(i) - (k - 0.8) * 0.5, q.getZ(i) * k);
    }
    g.translate(0, 0.9 + l * 0.62, 0);
    layers.push(g.toNonIndexed());
  }
  const trunk = new THREE.CylinderGeometry(0.12, 0.17, 1, 7); trunk.translate(0, 0.4, 0); layers.push(trunk.toNonIndexed());
  const pineGeo = mergeGeometries(layers); pineGeo.computeVertexNormals();
  const cols = [], pp = pineGeo.attributes.position, dark = new THREE.Color(0x0d2230), frost = new THREE.Color(0x40597e), cc = new THREE.Color();
  for (let i = 0; i < pp.count; i++) { cc.copy(dark).lerp(frost, rnd() < 0.24 ? 0.85 : 0.08); cols.push(cc.r, cc.g, cc.b); }
  pineGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const spots = [[-4.6, -8, 1.5], [5.3, -5.4, 1.6], [7.6, -8, 1.9], [3.4, -10, 1.3], [-9.5, -7, 1.7], [9.6, -3, 1.4], [-2.2, -12, 1.2], [-11, -2, 1.7]];
  for (let i = 0; i < 46; i++) { const a = rnd(-1.5, 1.5) + Math.PI, r = rnd(14, 30); spots.push([Math.sin(a) * r, Math.cos(a) * r, rnd(0.9, 2)]); }
  const pines = new THREE.InstancedMesh(pineGeo, mat(0xffffff, 0.95, 0, { vertexColors: true, side: THREE.DoubleSide }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, z, s], i) => pines.setMatrixAt(i, m.compose(new THREE.Vector3(x, hill(x, z) - 0.05, z), q.setFromAxisAngle(up, rnd(0, 6)), new THREE.Vector3(s, s * rnd(0.95, 1.2), s))));
  pines.frustumCulled = false;
  scene.add(pines);
}

/* ---------- garage ---------- */
export function buildGarage(scene, label) {
  const g = new THREE.Group();
  const wood = mat(0x4a2c22, 0.9), trim = mat(0x20151a, 0.8), snow = mat(SNOW, 0.9);
  g.add(mesh(new THREE.BoxGeometry(4.2, 2.2, 3), wood, 0, 1.1, 0));
  const tri = new THREE.Shape([new THREE.Vector2(-2.1, 0), new THREE.Vector2(2.1, 0), new THREE.Vector2(0, 1.25)]);
  g.add(mesh(new THREE.ExtrudeGeometry(tri, { depth: 3, bevelEnabled: false }), wood, 0, 2.2, -1.5));
  for (const s of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(2.75, 0.24, 3.6, 3, 0.1), snow, s * 1.14, 2.92, 0, 0, 0, -s * 0.537));
  const door = canvasTex(256, 256, (c, w, h) => {
    const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#ffcf73'); l.addColorStop(1, '#ff9b35');
    c.fillStyle = l; c.fillRect(0, 0, w, h);
    // silhouettes inside: workbench, tools and a motorcycle
    c.fillStyle = '#5b2c12'; c.fillRect(0, 118, 74, 8); c.fillRect(8, 126, 7, 70);
    for (let i = 0; i < 5; i++) c.fillRect(150 + i * 19, 68, 5, 22 + (i % 3) * 9);
    c.strokeStyle = c.fillStyle = '#3a1a0c'; c.lineWidth = 9;
    for (const x of [82, 184]) { c.beginPath(); c.arc(x, 204, 27, 0, 7); c.stroke(); }
    c.beginPath(); c.moveTo(82, 204); c.lineTo(112, 168); c.lineTo(160, 160); c.lineTo(184, 204); c.moveTo(166, 172); c.lineTo(152, 134); c.lineTo(138, 134); c.stroke();
    c.beginPath(); c.ellipse(140, 163, 28, 13, -0.15, 0, 7); c.fill(); c.fillRect(106, 176, 58, 30); c.fillRect(82, 164, 42, 9);
    // half-raised roller door
    c.fillStyle = '#7d8494'; c.fillRect(0, 0, w, 52);
    c.fillStyle = '#4c5264'; for (let y = 8; y < 52; y += 11) c.fillRect(0, y, w, 3);
  });
  g.add(mesh(new THREE.PlaneGeometry(2.1, 1.75), new THREE.MeshBasicMaterial({ map: door, color: new THREE.Color(1.25, 1.2, 1.1) }), -0.7, 0.9, 1.51));
  const win = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.35, 0.6) });
  g.add(mesh(new THREE.PlaneGeometry(0.8, 0.7), win, 1.3, 1.2, 1.51), mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), trim, 1.3, 1.2, 1.53), mesh(new THREE.BoxGeometry(0.85, 0.05, 0.05), trim, 1.3, 1.2, 1.53));
  const sign = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#160d14'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff5a3c'; c.lineWidth = 7; c.strokeRect(9, 9, w - 18, h - 18);
    c.fillStyle = '#ffd9a0'; c.font = '700 62px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, w / 2, h / 2 + 4, w - 50);
  });
  g.add(mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: sign, color: new THREE.Color(1.5, 1.4, 1.4) }), 0, 2.32, 1.56));
  const lamp = new THREE.PointLight(0xffa04a, 14, 9, 1.8); lamp.position.set(-0.6, 1.3, 3); g.add(lamp);
  g.position.set(-5.6, 0, -4.2);
  g.rotation.y = 0.42;
  scene.add(g);
}

/* ---------- the tyre tree ---------- */
const TIERS = 10, tiers = [];
for (let i = 0, y = 0.02; i < TIERS; i++) {
  const t = i / (TIERS - 1), tb = lerp(0.42, 0.18, t), outer = lerp(2.3, 0.5, t ** 0.94);
  y += tb * 0.86; tiers.push({ y, tb, outer, R: outer - tb }); y += tb * 0.86;
}
export const TREE_TOP = tiers[TIERS - 1].y + tiers[TIERS - 1].tb;
export function coneR(y) {
  if (y <= tiers[0].y) return tiers[0].outer;
  for (let i = 1; i < TIERS; i++) if (y <= tiers[i].y) return lerp(tiers[i - 1].outer, tiers[i].outer, (y - tiers[i - 1].y) / (tiers[i].y - tiers[i - 1].y));
  return tiers[TIERS - 1].outer * 0.95;
}

const BULBS = [0xffb347, 0xff4a3d, 0x59e08a, 0x5aa8ff, 0xff86d0, 0xfff0c4];
export function buildTree(scene) {
  const tree = new THREE.Group();
  const treadBump = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#777'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#222'; // sidewall rings
    for (const v of [0.21, 0.3, 0.7, 0.79]) g.fillRect(0, v * h, w, 5);
    const zone = (a, b) => { g.fillStyle = '#111'; g.fillRect(0, a, w, b - a); };
    zone(0, h * 0.17); zone(h * 0.83, h);
    g.fillStyle = '#fff';
    for (let i = -1; i < 5; i++) for (const s of [0, 1]) {
      const x = i * 64 + (s ? 32 : 0), Y = v => (s ? h - v : v);
      for (const [a, b, k] of [[5, 38, 0], [46, 84, 22]]) { g.beginPath(); g.moveTo(x + k, Y(a)); g.lineTo(x + k + 44, Y(a)); g.lineTo(x + k + 62, Y(b)); g.lineTo(x + k + 18, Y(b)); g.fill(); }
    }
  }, false);
  treadBump.wrapS = treadBump.wrapT = THREE.RepeatWrapping;
  const snowMat = mat(0xeaf1ff, 0.85);
  for (const { y, tb, outer, R } of tiers) {
    const b = treadBump.clone(); b.repeat.set(Math.max(3, Math.round(outer * 5)), 1); b.needsUpdate = true;
    const t = new THREE.Mesh(new THREE.TorusGeometry(R, tb, 26, 100), mat(0x25262d, 0.62, 0.1, { bumpMap: b, bumpScale: 7 }));
    t.rotation.x = Math.PI / 2; t.position.y = y; t.rotation.z = rnd(0, 6);
    tree.add(t);
    // snow lying on the upper shoulder, with a drippy lower edge
    const nu = 130, nv = 9, pos = [], idx = [], ph = [rnd(0, 6), rnd(0, 6), rnd(0, 6)];
    for (let i = 0; i <= nu; i++) {
      const a = (i / nu) * Math.PI * 2, f = 5 + Math.round(outer * 4);
      const lo = 0.8 - 0.22 * Math.sin(a * f + ph[0]) - 0.17 * Math.sin(a * (f * 2 + 1) + ph[1]) - 0.1 * Math.sin(a * 3 + ph[2]);
      for (let j = 0; j <= nv; j++) {
        const v = j / nv, th = lerp(lo, 2.1, v), th2 = tb * (0.99 + 0.17 * Math.sin(Math.min(1, v * 2.4) * Math.PI / 2)), rr = R + Math.cos(th) * th2;
        pos.push(Math.cos(a) * rr, y + Math.sin(th) * th2, Math.sin(a) * rr);
        if (i < nu && j < nv) { const k = i * (nv + 1) + j; idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); }
      }
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.computeVertexNormals();
    tree.add(new THREE.Mesh(sg, snowMat));
  }

  // fir sprigs tucked between the tyres
  const needles = [];
  for (let i = 0; i < 26; i++) {
    const n = new THREE.ConeGeometry(0.0085, 0.15, 3, 1, true); n.translate(0, 0.075, 0);
    n.rotateX(0.85); n.rotateZ((i * 2.4) % 6.283); // splay around the stem (z)
    const e = new THREE.Matrix4().makeRotationZ(i * 2.4); n.applyMatrix4(e); n.translate(0, 0, 0.02 + i * 0.0125); needles.push(n);
  }
  const sprig = mergeGeometries(needles), spots = [];
  for (let i = 0; i < TIERS; i++) {
    const { y, tb, outer } = tiers[i], n = Math.round(outer * 34);
    for (let k = 0; k < n; k++) spots.push([(k / n) * 6.283 + rnd(-0.06, 0.06), y - tb * 0.86 + rnd(-0.03, 0.04), outer - tb * 0.95 + rnd(-0.05, 0.03)]);
  }
  for (let k = 0; k < 26; k++) spots.push([rnd(0, 6.283), TREE_TOP - 0.06, rnd(0.05, 0.25)]);
  const sprigs = new THREE.InstancedMesh(sprig, mat(0xffffff, 0.8), spots.length);
  const o = new THREE.Object3D(), col = new THREE.Color();
  o.rotation.order = 'YXZ';
  spots.forEach(([a, y, r], i) => {
    o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); o.rotation.set(rnd(-0.35, 0.5), a + rnd(-0.6, 0.6), 0); o.scale.setScalar(rnd(0.9, 1.45)); o.updateMatrix();
    sprigs.setMatrixAt(i, o.matrix); sprigs.setColorAt(i, col.setHSL(rnd(0.33, 0.4), rnd(0.45, 0.65), rnd(0.12, 0.24)));
  });
  tree.add(sprigs);

  // garland of bulbs along a spiral
  const lights = [], N = 190, turns = 7, wire = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), y = lerp(0.35, TREE_TOP - 0.1, t ** 0.86), a = turns * Math.PI * 2 * t, r = coneR(y) + 0.045 + 0.02 * Math.sin(i * 1.9);
    const p = new THREE.Vector3(Math.sin(a) * r, y + Math.sin(i * 0.8) * 0.045, Math.cos(a) * r);
    wire.push(p); lights.push({ p, c: new THREE.Color(BULBS[i % BULBS.length]), on: 0, ph: rnd(0, 6) });
  }
  tree.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 700, 0.011, 5), mat(0x0c2415, 0.8)));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.048, 12, 9), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  const halo = new THREE.BufferGeometry(), haloPos = [], haloCol = new Float32Array(N * 3), mm = new THREE.Matrix4();
  lights.forEach((l, i) => { bulbs.setMatrixAt(i, mm.makeTranslation(l.p.x, l.p.y, l.p.z)); bulbs.setColorAt(i, col.copy(l.c).multiplyScalar(0.12)); const k = 1 + 0.06 / Math.hypot(l.p.x, l.p.z); haloPos.push(l.p.x * k, l.p.y, l.p.z * k); });
  halo.setAttribute('position', new THREE.Float32BufferAttribute(haloPos, 3));
  halo.setAttribute('color', new THREE.BufferAttribute(haloCol, 3));
  tree.add(bulbs);

  // ornaments: baubles, helmets, sprockets
  const palette = [0xc9101f, 0xf0a020, 0x1f4fd0, 0xb01878, 0xd8dde8, 0x159060];
  const balls = palette.map(c => mat(c, 0.12, 0.75));
  const ballGeo = new THREE.SphereGeometry(0.145, 28, 20), cap = new THREE.CylinderGeometry(0.035, 0.04, 0.05, 12), capMat = mat(0xffc04a, 0.3, 0.9);
  let n = 0;
  for (let i = 0; i < TIERS - 1; i++) {
    const { y, tb, outer } = tiers[i], count = Math.max(3, Math.round(outer * 4.6));
    for (let k = 0; k < count; k++, n++) {
      const a = ((k + (i % 2) * 0.5) / count) * 6.283 + rnd(-0.12, 0.12), h = new THREE.Group(), size = lerp(1.08, 0.66, i / TIERS);
      const kind = n % 5;
      if (kind === 0 || kind === 3) h.add(buildHelmet(palette[(n * 2 + i) % palette.length]));
      else if (kind === 1) h.add(buildSprocket(n % 2 ? undefined : mat(0xd5dae4, 0.2, 1)));
      else { h.add(new THREE.Mesh(ballGeo, balls[(n + i) % balls.length])); h.add(mesh(cap, capMat, 0, 0.155, 0)); }
      const r = outer + 0.11 * size;
      h.position.set(Math.sin(a) * r, y - tb * 0.15 + rnd(-0.06, 0.06), Math.cos(a) * r);
      h.rotation.set(rnd(-0.1, 0.1), a + rnd(-0.35, 0.35), rnd(-0.15, 0.15)); h.scale.setScalar(size);
      tree.add(h);
    }
  }
  tree.add(blobShadow(7.4, 7.4, 0.8));
  scene.add(tree);
  return { lights, bulbs, halo, haloCol };
}

/* ---------- presents ---------- */
export function buildGift({ w, h, d, box, ribbon, lidColor = box, tag, stars }) {
  const g = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group();
  const paper = c => stars ? mat(0xffffff, 0.5, 0.05, { map: canvasTex(256, 256, (x, W) => {
    x.fillStyle = '#' + new THREE.Color(c).getHexString(); x.fillRect(0, 0, W, W); x.strokeStyle = x.fillStyle = '#ffce5c'; x.lineWidth = 3.5;
    // little wheels as wrapping-paper print
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const X = 32 + i * 64, Y = 32 + j * 64; if ((i + j) % 2) continue;
      x.beginPath(); x.arc(X, Y, 13, 0, 7); x.stroke();
      for (let k = 0; k < 3; k++) { const a = k * 1.047; x.beginPath(); x.moveTo(X - Math.cos(a) * 12, Y - Math.sin(a) * 12); x.lineTo(X + Math.cos(a) * 12, Y + Math.sin(a) * 12); x.stroke(); }
    }
  }) }) : mat(c, 0.55, 0.05);
  const rib = mat(ribbon, 0.3, 0.55);
  body.add(mesh(new RoundedBoxGeometry(w, h, d, 3, 0.02), paper(box), 0, h / 2, 0));
  body.add(mesh(new THREE.BoxGeometry(w * 0.17, h, d + 0.012), rib, 0, h / 2 + 0.002, 0), mesh(new THREE.BoxGeometry(w + 0.012, h, d * 0.17), rib, 0, h / 2 + 0.002, 0));
  const lh = h * 0.24;
  lid.add(mesh(new RoundedBoxGeometry(w * 1.09, lh, d * 1.09, 3, 0.02), paper(lidColor), 0, lh / 2, 0));
  lid.add(mesh(new THREE.BoxGeometry(w * 0.17, lh + 0.012, d * 1.09 + 0.014), rib, 0, lh / 2, 0), mesh(new THREE.BoxGeometry(w * 1.09 + 0.014, lh + 0.012, d * 0.17), rib, 0, lh / 2, 0));
  const bow = new THREE.Group();
  if (tag) for (const s of [-1, 1]) { // the bow is a pair of little chain-link loops
    const r = mesh(new THREE.TorusGeometry(w * 0.15, w * 0.036, 12, 32), rib, s * w * 0.16, w * 0.14, 0, 0, s * 0.45, 0); r.scale.y = 0.85; bow.add(r);
  } else for (const s of [-1, 1]) { const r = mesh(new THREE.TorusGeometry(w * 0.13, w * 0.035, 8, 24), rib, s * w * 0.13, w * 0.1, 0, 0, s * 0.5, 0); r.scale.y = 0.75; bow.add(r); }
  bow.add(mesh(new THREE.SphereGeometry(w * 0.055, 14, 10), rib, 0, w * 0.06, 0));
  bow.position.y = lh; lid.add(bow); lid.position.y = h;
  if (tag) {
    const t = canvasTex(512, 300, (c, W, H) => {
      c.fillStyle = '#7d1016'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffe9c2'; c.beginPath(); c.roundRect(14, 14, W - 28, H - 28, 26); c.fill();
      c.fillStyle = '#a3131c'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const L = tag.length; tag.forEach((s, i) => { c.font = `italic 700 ${L > 1 ? 88 : 108}px Georgia, "Times New Roman", serif`; c.fillText(s, W / 2, L > 1 ? 96 + i * 108 : H / 2 + 4, W - 70); });
    });
    body.add(mesh(new THREE.PlaneGeometry(w * 0.64, w * 0.375), mat(0xffffff, 0.7, 0, { map: t }), 0, h * 0.5, d / 2 + 0.012));
  }
  g.add(body, lid, blobShadow(w * 2, d * 2, 0.7));
  g.userData = { lid, body };
  return g;
}

export function buildJerrycan() {
  const g = new THREE.Group(), m = mat(0x1d6b3a, 0.4, 0.4), rib = mat(0xffb52e, 0.3, 0.6);
  g.add(mesh(new RoundedBoxGeometry(0.46, 0.6, 0.22, 4, 0.05), m, 0, 0.3, 0));
  for (const s of [-1, 1]) for (const z of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(0.52, 0.03, 0.02, 1, 0.008), m, 0, 0.3, z * 0.112, 0, 0, s * 0.85));
  for (const z of [-0.06, 0, 0.06]) g.add(tube([[-0.14, 0.58, z], [-0.12, 0.67, z], [0.08, 0.67, z], [0.1, 0.58, z]], 0.014, m, 12));
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.09, 14), rib, 0.18, 0.62, 0, 0, 0, -0.5));
  g.add(mesh(new THREE.BoxGeometry(0.075, 0.61, 0.235), rib, 0, 0.3, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 20), rib, s * 0.065, 0.36, 0.13, 0, s * 0.4));
  g.add(blobShadow(1, 0.7, 0.6));
  return g;
}
