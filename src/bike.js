import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, mesh, tube, rod, glow } from './util.js';

const chrome = mat(0xe8ecf2, 0.16, 1);
const steel = mat(0x8a8f99, 0.35, 0.9);
const black = mat(0x15161a, 0.45, 0.5);
const rubber = mat(0x121215, 0.85);
const leather = mat(0x3a1c10, 0.6);
const paint = mat(0xc40d18, 0.22, 0.35);
const gold = mat(0xffb52e, 0.25, 0.9);
const suit = mat(0xd01420, 0.75);
const fur = mat(0xfff6ea, 0.95);
const skin = mat(0xf0b48c, 0.7);

function wheel(x) {
  const w = new THREE.Group();
  w.add(new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.072, 14, 44), rubber));
  // tread blocks
  const block = new THREE.BoxGeometry(0.03, 0.02, 0.1);
  const tread = new THREE.InstancedMesh(block, rubber, 36);
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    q.setFromEuler(e.set(0, 0, a - Math.PI / 2));
    m.compose(new THREE.Vector3(Math.cos(a) * 0.334, Math.sin(a) * 0.334, 0), q, new THREE.Vector3(1, 1, 1));
    tread.setMatrixAt(i, m);
  }
  w.add(tread);
  w.add(new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 8, 40), chrome));
  w.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 14), chrome, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, z = i % 2 ? 0.035 : -0.035;
    w.add(rod([Math.cos(a) * 0.03, Math.sin(a) * 0.03, z], [Math.cos(a + 0.25) * 0.2, Math.sin(a + 0.25) * 0.2, 0], 0.005, 0.005, chrome));
  }
  w.add(mesh(new THREE.TorusGeometry(0.105, 0.018, 4, 28), steel, 0, 0, 0.062));
  w.position.set(x, 0.34, 0);
  return w;
}

function fender(x, from, to, r = 0.375) {
  const f = new THREE.Mesh(new THREE.TorusGeometry(r, 0.075, 8, 24, to - from), paint);
  f.scale.z = 1.05;
  f.rotation.z = from;
  const g = new THREE.Group();
  g.add(f);
  g.position.set(x, 0.34, 0);
  return g;
}

function cylinderHead(tilt) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) g.add(mesh(new RoundedBoxGeometry(0.16, 0.016, 0.17, 1, 0.006), i % 2 ? steel : chrome, 0, 0.1 + i * 0.026, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 14), black, 0, 0.17, 0));
  g.add(mesh(new RoundedBoxGeometry(0.15, 0.06, 0.15, 2, 0.02), chrome, 0, 0.3, 0));
  g.rotation.z = tilt;
  g.position.set(0.02, 0.36, 0);
  return g;
}

function santa() {
  const g = new THREE.Group();
  const belly = mesh(new THREE.SphereGeometry(0.2, 24, 18), suit, -0.2, 0.98, 0);
  belly.scale.set(1, 1.25, 1.08);
  g.add(belly);
  const belt = mesh(new THREE.TorusGeometry(0.2, 0.024, 8, 32), black, -0.2, 0.92, 0, Math.PI / 2);
  g.add(belt, mesh(new THREE.BoxGeometry(0.03, 0.06, 0.07), gold, 0.02, 0.92, 0));
  for (const s of [-1, 1]) {
    g.add(rod([-0.16, 1.12, s * 0.17], [0.1, 0.99, s * 0.27], 0.07, 0.06, suit));
    g.add(rod([0.1, 0.99, s * 0.27], [0.33, 1.03, s * 0.29], 0.06, 0.05, suit));
    g.add(mesh(new THREE.SphereGeometry(0.06, 12, 10), suit, 0.1, 0.99, s * 0.27));
    g.add(mesh(new THREE.TorusGeometry(0.05, 0.022, 8, 16), fur, 0.31, 1.027, s * 0.288, 0, Math.PI / 2));
    g.add(mesh(new THREE.SphereGeometry(0.052, 12, 10), black, 0.37, 1.035, s * 0.29));
    g.add(rod([-0.2, 0.8, s * 0.12], [0.16, 0.7, s * 0.2], 0.095, 0.075, suit));
    g.add(mesh(new THREE.SphereGeometry(0.076, 12, 10), suit, 0.16, 0.7, s * 0.2));
    g.add(rod([0.16, 0.7, s * 0.2], [0.1, 0.42, s * 0.21], 0.075, 0.06, suit));
    g.add(mesh(new THREE.TorusGeometry(0.062, 0.024, 8, 16), fur, 0.105, 0.42, s * 0.21, Math.PI / 2));
    g.add(rod([0.1, 0.4, s * 0.21], [0.11, 0.29, s * 0.21], 0.055, 0.055, black));
    g.add(mesh(new RoundedBoxGeometry(0.2, 0.07, 0.09, 2, 0.03), black, 0.15, 0.275, s * 0.21));
  }
  g.add(mesh(new THREE.SphereGeometry(0.1, 18, 14), skin, -0.09, 1.31, 0));
  // open-face helmet with goggles, beard and a santa hat on top
  const helmet = mesh(new THREE.SphereGeometry(0.145, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), paint, -0.115, 1.33, 0, 0, 0, 0.25);
  g.add(helmet);
  const stripe = mesh(new THREE.TorusGeometry(0.146, 0.012, 6, 28, Math.PI), fur, -0.115, 1.33, 0, 0, 0, 0.25);
  g.add(stripe);
  const goggles = mesh(new RoundedBoxGeometry(0.05, 0.065, 0.17, 2, 0.022), mat(0x20242c, 0.08, 0.9), 0.005, 1.335, 0);
  g.add(goggles, mesh(new THREE.SphereGeometry(0.02, 10, 8), skin, 0.02, 1.295, 0));
  const beard = mesh(new THREE.SphereGeometry(0.1, 18, 14), fur, -0.005, 1.215, 0);
  beard.scale.set(0.75, 1.15, 0.95);
  g.add(beard);
  g.add(mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 22), fur, -0.145, 1.46, 0, Math.PI / 2, 0.2));
  g.add(rod([-0.145, 1.46, 0], [-0.24, 1.57, 0], 0.072, 0.04, suit), rod([-0.235, 1.565, 0], [-0.35, 1.55, 0], 0.042, 0.018, suit));
  g.add(mesh(new THREE.SphereGeometry(0.038, 12, 10), fur, -0.37, 1.54, 0));
  // sack of presents
  const sack = mesh(new THREE.SphereGeometry(0.2, 20, 16), mat(0x8a5a2c, 0.95), -0.62, 0.99, 0);
  sack.scale.set(0.95, 1.15, 1);
  g.add(sack, mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 16), gold, -0.6, 1.22, 0, Math.PI / 2, -0.15), mesh(new THREE.ConeGeometry(0.085, 0.11, 12), mat(0x8a5a2c, 0.95), -0.595, 1.27, 0, Math.PI));
  return g;
}

/** Cruiser with Santa. Faces +x, wheels on y = 0, about 2.1 long before scaling. */
export function buildBike() {
  const bike = new THREE.Group();
  const front = wheel(0.76), rear = wheel(-0.72);
  bike.add(front, rear);
  bike.add(fender(0.76, 0.5, 2.5), fender(-0.72, 0.35, 2.75));

  // frame
  for (const s of [-1, 1]) {
    bike.add(tube([[0.44, 0.84, s * 0.02], [0.36, 0.5, s * 0.07], [0.26, 0.24, s * 0.09], [-0.22, 0.24, s * 0.09], [-0.34, 0.5, s * 0.08], [-0.3, 0.72, s * 0.07]], 0.021, black, 40));
    bike.add(rod([-0.72, 0.34, s * 0.1], [-0.26, 0.36, s * 0.09], 0.024, 0.028, steel));
    bike.add(rod([-0.7, 0.36, s * 0.115], [-0.46, 0.72, s * 0.1], 0.03, 0.03, chrome));
    // fork
    bike.add(rod([0.76, 0.34, s * 0.095], [0.6, 0.62, s * 0.095], 0.027, 0.027, chrome));
    bike.add(rod([0.6, 0.62, s * 0.095], [0.44, 0.92, s * 0.095], 0.02, 0.02, steel));
    // bars, grips, mirrors
    bike.add(tube([[0.45, 0.92, 0], [0.45, 0.95, s * 0.1], [0.43, 1.03, s * 0.18], [0.36, 1.035, s * 0.34]], 0.014, chrome, 20));
    bike.add(rod([0.385, 1.035, s * 0.25], [0.35, 1.035, s * 0.36], 0.023, 0.023, rubber));
    bike.add(rod([0.41, 1.035, s * 0.21], [0.42, 1.16, s * 0.27], 0.007, 0.007, chrome));
    bike.add(mesh(new THREE.SphereGeometry(0.042, 14, 10), chrome, 0.42, 1.18, s * 0.28));
  }
  bike.add(tube([[0.45, 0.84, 0], [0.1, 0.72, 0], [-0.3, 0.7, 0], [-0.62, 0.74, 0]], 0.026, black));
  bike.add(mesh(new RoundedBoxGeometry(0.06, 0.04, 0.26, 2, 0.015), chrome, 0.45, 0.9, 0));

  // V-twin
  bike.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.22, 26), steel, 0.02, 0.36, 0, Math.PI / 2));
  bike.add(mesh(new RoundedBoxGeometry(0.34, 0.2, 0.2, 2, 0.05), black, -0.14, 0.34, 0));
  for (const s of [-1, 1]) {
    bike.add(mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.04, 26), chrome, 0.05, 0.36, s * 0.125, s * Math.PI / 2));
    bike.add(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.035, 22), chrome, -0.2, 0.34, s * 0.115, s * Math.PI / 2));
  }
  bike.add(cylinderHead(-0.45), cylinderHead(0.42));
  bike.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 24), gold, 0.02, 0.6, 0.13, Math.PI / 2));

  // exhausts on both sides
  for (const s of [-1, 1]) {
    bike.add(tube([[0.2, 0.6, s * 0.08], [0.31, 0.5, s * 0.15], [0.25, 0.27, s * 0.17], [-0.1, 0.22, s * 0.18], [-0.5, 0.23, s * 0.185]], 0.025, chrome, 40));
    bike.add(rod([-0.36, 0.228, s * 0.185], [-1.0, 0.27, s * 0.19], 0.036, 0.048, chrome));
    bike.add(tube([[-0.1, 0.6, s * 0.08], [-0.04, 0.44, s * 0.17], [-0.2, 0.31, s * 0.185], [-0.45, 0.32, s * 0.19]], 0.022, chrome, 30));
    bike.add(rod([-0.36, 0.318, s * 0.19], [-0.88, 0.36, s * 0.195], 0.032, 0.04, chrome));
  }

  // tank, seat
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 22), paint);
  const p = tank.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getX(i) / 0.2 + 1) / 2;
    p.setXYZ(i, p.getX(i) * 1.45, p.getY(i) * (0.45 + 0.4 * t), p.getZ(i) * (0.5 + 0.36 * t));
  }
  tank.geometry.computeVertexNormals();
  tank.position.set(0.18, 0.84, 0);
  tank.rotation.z = 0.12;
  bike.add(tank, mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), chrome, 0.22, 0.985, 0, 0, 0, 0.12));
  for (const s of [-1, 1]) bike.add(mesh(new THREE.CircleGeometry(0.05, 5), gold, 0.24, 0.86, s * 0.166, s < 0 ? Math.PI : 0, 0, 0.3));
  const seat = mesh(new RoundedBoxGeometry(0.44, 0.09, 0.24, 4, 0.04), leather, -0.3, 0.77, 0, 0, 0, 0.04);
  bike.add(seat, mesh(new RoundedBoxGeometry(0.28, 0.07, 0.18, 4, 0.03), leather, -0.6, 0.81, 0));

  // lights
  bike.add(mesh(new THREE.SphereGeometry(0.092, 22, 16), chrome, 0.57, 0.84, 0));
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.5, 1.5) });
  bike.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 22), lamp, 0.635, 0.84, 0, 0, 0, Math.PI / 2));
  bike.add(mesh(new RoundedBoxGeometry(0.04, 0.05, 0.1, 2, 0.015), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.12, 0.08) }), -1.07, 0.6, 0));
  const headGlow = glow(0xffd98a, 0.7);
  headGlow.position.set(0.7, 0.84, 0);
  bike.add(headGlow);
  // headlight beam
  const beamGeo = new THREE.ConeGeometry(0.42, 1.7, 28, 1, true);
  beamGeo.translate(0, -0.85, 0);
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: 0.3 } },
    vertexShader: 'varying float d;void main(){d=-position.y/1.7;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float d;uniform float uA;void main(){gl_FragColor=vec4(vec3(1.,.8,.45)*uA*pow(clamp(1.-d,0.,1.),1.8),1.);}',
  }));
  beam.position.set(0.64, 0.84, 0);
  beam.rotation.z = Math.PI / 2 - 0.12;
  bike.add(beam);

  bike.add(santa());
  bike.userData = { front, rear, headGlow, beam, lamp };
  bike.rotation.order = 'YZX';
  return bike;
}

export function buildHelmet(color) {
  const g = new THREE.Group();
  const shell = mat(color, 0.18, 0.35);
  const s = mesh(new THREE.SphereGeometry(0.17, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.8), shell);
  s.scale.set(1, 1, 1.12);
  g.add(s);
  const jaw = mesh(new THREE.TorusGeometry(0.108, 0.05, 12, 26, Math.PI), shell, 0, -0.092, 0.035, Math.PI / 2);
  jaw.scale.set(1.05, 1.3, 1.15);
  g.add(jaw);
  const visor = mesh(new THREE.SphereGeometry(0.176, 24, 12, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.37, Math.PI * 0.2), mat(0x101828, 0.05, 1));
  visor.scale.set(1, 1, 1.12);
  g.add(visor);
  const line = mesh(new THREE.TorusGeometry(0.172, 0.014, 6, 30, Math.PI), fur, 0, 0, 0, 0, Math.PI / 2);
  line.scale.set(1.12, 1, 1);
  g.add(line);
  g.add(mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 12), gold, 0, 0.19, 0));
  return g;
}

let sprocketGeo;
export function buildSprocket(material = gold, r = 0.17) {
  if (!sprocketGeo) {
    const s = new THREE.Shape(), n = 16;
    for (let i = 0; i < n; i++) {
      for (const [f, k] of [[0, 0.84], [0.3, 1], [0.5, 1], [0.8, 0.84]]) {
        const a = ((i + f) / n) * Math.PI * 2, x = Math.cos(a) * k, y = Math.sin(a) * k;
        i + f === 0 ? s.moveTo(x, y) : s.lineTo(x, y);
      }
    }
    s.closePath();
    const hole = (x, y, q) => { const h = new THREE.Path(); h.absarc(x, y, q, 0, Math.PI * 2, true); s.holes.push(h); };
    hole(0, 0, 0.2);
    for (let i = 0; i < 6; i++) hole(Math.cos(i * 1.0472) * 0.5, Math.sin(i * 1.0472) * 0.5, 0.16);
    sprocketGeo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 });
    sprocketGeo.center();
  }
  const m = new THREE.Mesh(sprocketGeo, material);
  m.scale.setScalar(r);
  return m;
}
