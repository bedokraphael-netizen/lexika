/**
 * Offline renderer for the 3D type badges (run headless, see tools/render-icons.py).
 * Every type gets a small modelled object — clapperboard, atom, ball, leaf… — rendered with
 * physically based materials in a studio light room, in three finishes (enamel, gold, prism),
 * at 9 angles so the badge can turn with the card's tilt.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TYPES, TYPE_IDS, type CardType } from '../src/domain/cardType';

const SIZE = 320, FRAMES = 9;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(SIZE, SIZE); renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const pm = new THREE.PMREMGenerator(renderer);
const env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
camera.position.set(0, 0.25, 5.2); camera.lookAt(0, 0, 0);

type Finish = 'std' | 'gold' | 'prism';
interface Mats { main: THREE.Material; accent: THREE.Material; dark: THREE.Material; light: THREE.Material; tint: (hex: string) => THREE.Material; map: (tex: THREE.Texture) => THREE.Material }

function mats(type: CardType, f: Finish): Mats {
  const t = TYPES[type];
  const P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial({ envMap: env, envMapIntensity: 1.25, ...o });
  if (f === 'gold') {
    const g = (c: string, r = 0.18) => P({ color: c, metalness: 1, roughness: r, clearcoat: 0.6, clearcoatRoughness: 0.08 });
    return { main: g('#ffcf5a'), accent: g('#fff1c4', 0.1), dark: g('#9a6a10', 0.3), light: g('#fff6dc', 0.12), tint: () => g('#ffd977'), map: (m) => P({ map: m, color: '#ffd977', metalness: 1, roughness: 0.2 }) };
  }
  if (f === 'prism') {
    const p = (c: string, lo: number, hi: number, r = 0.08) => P({ color: c, metalness: 1, roughness: r, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [lo, hi], clearcoat: 1, clearcoatRoughness: 0.04 });
    return { main: p('#ffffff', 220, 900), accent: p('#f4eaff', 120, 600), dark: p('#7a6aa8', 300, 800, 0.18), light: p('#ffffff', 80, 400), tint: () => p('#ffe6fb', 200, 700), map: (m) => P({ map: m, metalness: 0.9, roughness: 0.1, iridescence: 1, iridescenceThicknessRange: [150, 750] }) };
  }
  const enamel = (c: string, r = 0.24) => P({ color: c, metalness: 0.05, roughness: r, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.75 });
  return {
    main: enamel(t.color), dark: enamel('#1c1f2a', 0.25), light: enamel('#f6f3ee', 0.2), tint: (hex) => enamel(hex),
    accent: P({ color: '#e9edf3', metalness: 1, roughness: 0.12 }), map: (m) => P({ map: m, metalness: 0.15, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 }),
  };
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s?: [number, number, number]) => {
  const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); if (s) o.scale.set(...s); return o;
};
const extrude = (shape: THREE.Shape, depth: number, bevel = 0.04) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 32 });
  g.center(); return g;
};
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

const MODELS: Record<CardType | 'emblem', (m: Mats, type: CardType) => THREE.Object3D> = {
  cinema(m, type) {
    const g = new THREE.Group();
    const stripes = canvasTex(512, 96, (c) => { c.fillStyle = '#16171d'; c.fillRect(0, 0, 512, 96); c.fillStyle = '#f6f6f6'; for (let x = -96; x < 600; x += 96) { c.beginPath(); c.moveTo(x, 96); c.lineTo(x + 48, 0); c.lineTo(x + 96, 0); c.lineTo(x + 48, 96); c.fill(); } c.fillStyle = TYPES[type].color; c.fillRect(0, 88, 512, 8); });
    g.add(mesh(new RoundedBoxGeometry(1.7, 1.15, 0.2, 4, 0.06), m.dark, [0, -0.32, 0]));
    // chalk lines on the slate
    for (let k = 0; k < 3; k++) g.add(mesh(new THREE.BoxGeometry(1.4, 0.03, 0.01), m.light, [0, -0.15 - k * 0.28, 0.105]));
    g.add(mesh(new RoundedBoxGeometry(1.72, 0.26, 0.22, 3, 0.04), m.map(stripes), [0, 0.38, 0]));
    const top = new THREE.Group(); top.position.set(-0.86, 0.52, 0); top.rotation.z = 0.32;
    top.add(mesh(new RoundedBoxGeometry(1.72, 0.26, 0.22, 3, 0.04), m.map(stripes), [0.86, 0.13, 0]));
    g.add(top);
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 24), m.accent, [-0.86, 0.52, 0], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.BoxGeometry(1.72, 0.06, 0.05), m.main, [0, -0.92, 0.1]));
    return g;
  },
  musique(m) {
    const g = new THREE.Group();
    const head = new THREE.SphereGeometry(0.3, 48, 32);
    g.add(mesh(head, m.main, [-0.5, -0.62, 0], [0, 0, -0.45], [1.25, 0.88, 0.75]));
    g.add(mesh(head, m.main, [0.55, -0.42, 0], [0, 0, -0.45], [1.25, 0.88, 0.75]));
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.32, 20), m.accent, [-0.17, 0.02, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.32, 20), m.accent, [0.88, 0.22, 0]));
    g.add(mesh(new RoundedBoxGeometry(1.2, 0.24, 0.16, 3, 0.05), m.main, [0.36, 0.78, 0], [0, 0, 0.18]));
    g.add(mesh(new RoundedBoxGeometry(1.15, 0.12, 0.14, 3, 0.04), m.main, [0.36, 0.5, 0], [0, 0, 0.18]));
    return g;
  },
  arts(m) {
    const g = new THREE.Group();
    const s = new THREE.Shape();
    s.absellipse(0, 0, 1.0, 0.78, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path(); hole.absellipse(-0.45, -0.3, 0.16, 0.13, 0, Math.PI * 2, true, 0); s.holes.push(hole);
    g.add(mesh(extrude(s, 0.08, 0.05), m.main, [0, 0, 0], [0, 0, 0.15]));
    const paint = ['#ff4d5e', '#ffd23f', '#3d7bff', '#3fcf6b', '#ffffff'];
    paint.forEach((c, i) => { const a = 0.6 + i * 0.55; g.add(mesh(new THREE.SphereGeometry(0.17, 32, 20), m.tint(c), [Math.cos(a) * 0.6 + 0.1, Math.sin(a) * 0.45 + 0.05, 0.1], [0, 0, 0], [1, 1, 0.45])); });
    const brush = new THREE.Group(); brush.rotation.z = -0.75; brush.position.set(0.35, 0.05, 0.25);
    brush.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.3, 24), m.dark, [0, -0.25, 0]));
    brush.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.22, 24), m.accent, [0, 0.5, 0]));
    brush.add(mesh(new THREE.ConeGeometry(0.1, 0.34, 24), m.tint('#ff4d5e'), [0, 0.78, 0]));
    g.add(brush);
    return g;
  },
  jeux(m) {
    const g = new THREE.Group();
    g.add(mesh(new RoundedBoxGeometry(1.75, 0.8, 0.36, 5, 0.32), m.main, [0, 0.12, 0]));
    g.add(mesh(new THREE.CapsuleGeometry(0.3, 0.42, 8, 24), m.main, [-0.66, -0.28, 0], [0, 0, 0.55]));
    g.add(mesh(new THREE.CapsuleGeometry(0.3, 0.42, 8, 24), m.main, [0.66, -0.28, 0], [0, 0, -0.55]));
    g.add(mesh(new RoundedBoxGeometry(0.42, 0.13, 0.08, 2, 0.03), m.dark, [-0.52, 0.12, 0.2]));
    g.add(mesh(new RoundedBoxGeometry(0.13, 0.42, 0.08, 2, 0.03), m.dark, [-0.52, 0.12, 0.2]));
    [['#ff4d5e', 0.62, 0.28], ['#3fcf6b', 0.8, 0.12], ['#3d7bff', 0.44, 0.12], ['#ffd23f', 0.62, -0.04]].forEach(([c, x, y]) =>
      g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 24), m.tint(c as string), [x as number, y as number, 0.2], [Math.PI / 2, 0, 0])));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 24), m.accent, [-0.2, -0.18, 0.2], [Math.PI / 2, 0, 0]));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 24), m.accent, [0.2, -0.18, 0.2], [Math.PI / 2, 0, 0]));
    return g;
  },
  sport(m) {
    const ico = new THREE.IcosahedronGeometry(1, 0).attributes.position;
    const pent: THREE.Vector3[] = [], hex: THREE.Vector3[] = [];
    for (let i = 0; i < ico.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize(); if (!pent.some((w) => w.distanceTo(v) < 1e-3)) pent.push(v); }
    for (let i = 0; i < ico.count; i += 3) hex.push(new THREE.Vector3().fromBufferAttribute(ico, i).add(new THREE.Vector3().fromBufferAttribute(ico, i + 1)).add(new THREE.Vector3().fromBufferAttribute(ico, i + 2)).normalize());
    const cells = [...pent.map((v) => [v, 1] as const), ...hex.map((v) => [v, 0] as const)];
    const tex = canvasTex(1024, 512, (c) => {
      const img = c.createImageData(1024, 512); const d = new THREE.Vector3();
      for (let y = 0; y < 512; y++) for (let x = 0; x < 1024; x++) {
        const u = (x / 1024) * Math.PI * 2, v = (y / 512) * Math.PI;
        d.set(-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v));
        let b1 = -2, b2 = -2, kind = 0;
        for (const [w, k] of cells) { const dt = d.dot(w); if (dt > b1) { b2 = b1; b1 = dt; kind = k; } else if (dt > b2) b2 = dt; }
        const seam = Math.acos(Math.min(1, b2)) - Math.acos(Math.min(1, b1)) < 0.018;
        const k = (y * 1024 + x) * 4;
        const val = seam ? [70, 74, 86] : kind ? [24, 26, 34] : [248, 248, 246];
        img.data[k] = val[0]; img.data[k + 1] = val[1]; img.data[k + 2] = val[2]; img.data[k + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    });
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.98, 96, 64), m.map(tex), [0, 0, 0], [0.35, 0.5, 0]));
    return g;
  },
  gastronomie(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(1.0, 0.86, 0.1, 64), m.light, [0, -0.15, 0], [1.2, 0, 0]));
    g.add(mesh(new THREE.TorusGeometry(0.93, 0.035, 12, 64), m.main, [0, -0.13, 0.02], [1.2 - Math.PI / 2, 0, 0]));
    const fork = new THREE.Group(); fork.rotation.z = 0.5; fork.position.set(-0.2, 0.05, 0.35);
    fork.add(mesh(new RoundedBoxGeometry(0.14, 0.9, 0.06, 2, 0.03), m.accent, [0, -0.35, 0]));
    fork.add(mesh(new RoundedBoxGeometry(0.3, 0.16, 0.06, 2, 0.03), m.accent, [0, 0.16, 0]));
    for (let k = 0; k < 4; k++) fork.add(mesh(new RoundedBoxGeometry(0.05, 0.42, 0.05, 2, 0.02), m.accent, [-0.11 + k * 0.073, 0.42, 0]));
    const knife = new THREE.Group(); knife.rotation.z = -0.5; knife.position.set(0.25, 0.05, 0.42);
    knife.add(mesh(new RoundedBoxGeometry(0.15, 0.8, 0.08, 2, 0.04), m.main, [0, -0.38, 0]));
    const blade = new THREE.Shape(); blade.moveTo(-0.08, 0); blade.lineTo(0.09, 0); blade.lineTo(0.09, 0.62); blade.quadraticCurveTo(0.09, 0.9, -0.08, 0.95); blade.lineTo(-0.08, 0);
    knife.add(mesh(extrude(blade, 0.02, 0.012), m.accent, [0, 0.47, 0]));
    g.add(fork, knife);
    return g;
  },
  science(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.27, 48, 32), m.main));
    [0, Math.PI / 3, -Math.PI / 3].forEach((a, i) => {
      const o = new THREE.Group(); o.rotation.z = a;
      o.add(mesh(new THREE.TorusGeometry(1.0, 0.045, 16, 128), m.accent, [0, 0, 0], [0, 0, 0], [1, 0.36, 1]));
      o.add(mesh(new THREE.SphereGeometry(0.1, 24, 16), m.tint(['#7fd3ff', '#ff8fd0', '#b3ff8a'][i]), [Math.cos(0.8 + i * 2) * 1.0, Math.sin(0.8 + i * 2) * 0.36, 0]));
      g.add(o);
    });
    g.rotation.x = 0.25;
    return g;
  },
  nature(m) {
    const g = new THREE.Group();
    const s = new THREE.Shape(); s.moveTo(0, -1); s.quadraticCurveTo(0.95, -0.2, 0, 1); s.quadraticCurveTo(-0.95, -0.2, 0, -1);
    const geo = extrude(s, 0.05, 0.035);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + x * x * 0.35 - y * 0.12); }
    geo.computeVertexNormals();
    g.add(mesh(geo, m.main, [0, 0.05, 0], [0, 0, -0.35]));
    const rib = new THREE.Group(); rib.rotation.z = -0.35;
    rib.add(mesh(new THREE.CylinderGeometry(0.025, 0.045, 2.1, 12), m.accent, [0, -0.05, 0.09]));
    for (let k = 0; k < 4; k++) for (const sgn of [1, -1]) rib.add(mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.5, 8), m.accent, [sgn * 0.17, -0.45 + k * 0.32, 0.09 + 0.03], [0, 0, sgn * -0.9]));
    g.add(rib);
    return g;
  },
  histoire(m) {
    const g = new THREE.Group();
    g.add(mesh(new RoundedBoxGeometry(1.8, 0.14, 0.7, 2, 0.03), m.main, [0, -0.82, 0]));
    g.add(mesh(new RoundedBoxGeometry(1.6, 0.12, 0.62, 2, 0.03), m.main, [0, -0.69, 0]));
    for (let k = 0; k < 4; k++) g.add(mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.02, 20), m.light, [-0.6 + k * 0.4, -0.12, 0]));
    g.add(mesh(new RoundedBoxGeometry(1.66, 0.16, 0.62, 2, 0.03), m.main, [0, 0.46, 0]));
    const tri = new THREE.Shape(); tri.moveTo(-0.86, 0); tri.lineTo(0.86, 0); tri.lineTo(0, 0.48); tri.lineTo(-0.86, 0);
    g.add(mesh(extrude(tri, 0.5, 0.03), m.main, [0, 0.75, 0]));
    g.add(mesh(new THREE.BoxGeometry(1.72, 0.04, 0.66), m.accent, [0, 0.55, 0]));
    return g;
  },
  lieu(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.62, 64, 48), m.main, [0, 0.38, 0]));
    g.add(mesh(new THREE.ConeGeometry(0.54, 1.15, 64, 1, true), m.main, [0, -0.42, 0], [Math.PI, 0, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.24, 32, 24), m.light, [0, 0.42, 0.5], [0, 0, 0], [1, 1, 0.45]));
    g.add(mesh(new THREE.TorusGeometry(0.42, 0.035, 12, 64), m.accent, [0, -1.0, 0], [Math.PI / 2, 0, 0], [1, 1, 1]));
    return g;
  },
  personne(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.4, 48, 32), m.main, [0, 0.4, 0]));
    g.add(mesh(new THREE.SphereGeometry(0.85, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), m.main, [0, -0.85, 0], [0, 0, 0], [1, 0.82, 0.62]));
    g.add(mesh(new THREE.TorusGeometry(0.2, 0.05, 12, 48), m.accent, [0, -0.08, 0.38], [0, 0, 0], [1, 0.7, 1]));
    g.add(mesh(new THREE.SphereGeometry(0.1, 24, 16), m.accent, [0, -0.25, 0.5]));
    return g;
  },
  savoir(m) {
    const g = new THREE.Group();
    const page = (side: 1 | -1, mat: THREE.Material, w: number, z: number) => {
      const geo = new THREE.BoxGeometry(w, 1.25, 0.05, 16, 1, 1);
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i) + w / 2; p.setZ(i, p.getZ(i) + Math.sin((x / w) * Math.PI * 0.7) * 0.18); }
      geo.computeVertexNormals(); geo.translate(w / 2, 0, 0);
      const o = mesh(geo, mat, [0, 0, z], [0, side === 1 ? -0.42 : Math.PI + 0.42, 0]);
      return o;
    };
    g.add(page(1, m.main, 0.92, -0.06), page(-1, m.main, 0.92, -0.06));
    for (let k = 0; k < 3; k++) g.add(page(1, m.light, 0.86 - k * 0.02, k * 0.025), page(-1, m.light, 0.86 - k * 0.02, k * 0.025));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.28, 16), m.accent, [0, 0, 0.02]));
    g.rotation.x = -0.35;
    return g;
  },
  emblem(m) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(0.95, 0.09, 24, 128), m.accent));
    g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 96), m.tint('#1d2f9e'), [0, 0, -0.02], [Math.PI / 2, 0, 0]));
    const star = (long: number, short: number, inner: number) => {
      const s = new THREE.Shape();
      for (let i = 0; i < 16; i++) { const a = (Math.PI * 2 * i) / 16 + Math.PI / 2; const r = i % 4 === 0 ? long : i % 2 === 0 ? short : inner; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
      return s;
    };
    g.add(mesh(extrude(star(0.82, 0.45, 0.16), 0.08, 0.03), m.accent, [0, 0, 0.06]));
    g.add(mesh(extrude(star(0.55, 0.3, 0.11), 0.06, 0.02), m.tint('#21309c'), [0, 0, 0.13]));
    g.add(mesh(new THREE.SphereGeometry(0.26, 48, 32), m.main, [0, 0, 0.16], [0, 0, 0], [1, 1, 0.55]));
    return g;
  },
};

async function render(name: CardType | 'emblem', finish: Finish): Promise<string[]> {
  const scene = new THREE.Scene(); scene.environment = env;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-2.5, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 1.2); rim.position.set(3, -1, -2); scene.add(rim);
  const type: CardType = name === 'emblem' ? 'science' : name;
  let m = mats(type, finish);
  if (name === 'emblem') { const silver = mats('savoir', 'std'); m = { ...silver, main: mats('gastronomie', 'gold').main }; if (finish === 'gold') m = mats('gastronomie', 'gold'); }
  const obj = MODELS[name](m, type);
  const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3()); const c = box.getCenter(new THREE.Vector3());
  const pivot = new THREE.Group(); obj.position.sub(c); pivot.add(obj);
  pivot.scale.setScalar(2.05 / Math.max(size.x, size.y, size.z));
  scene.add(pivot);
  const out: string[] = [];
  for (let f = 0; f < FRAMES; f++) {
    const a = -0.6 + (f / (FRAMES - 1)) * 1.2;
    pivot.rotation.set(-0.12, a, 0);
    renderer.render(scene, camera);
    out.push(renderer.domElement.toDataURL('image/png'));
  }
  return out;
}

async function appIcon(): Promise<string> {
  renderer.setSize(1024, 1024);
  const scene = new THREE.Scene(); scene.environment = env;
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(-2.5, 3, 4); scene.add(key);
  const gold = mats('gastronomie', 'gold'), silver = mats('savoir', 'std');
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(0.95, 0.075, 32, 160), gold.main));
  g.add(mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.08, 128), silver.tint('#1a2a8e'), [0, 0, -0.03], [Math.PI / 2, 0, 0]));
  const star = (long: number, short: number, inner: number) => {
    const sh = new THREE.Shape();
    for (let i = 0; i < 16; i++) { const a = (Math.PI * 2 * i) / 16 + Math.PI / 2; const r = i % 4 === 0 ? long : i % 2 === 0 ? short : inner; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
    return sh;
  };
  g.add(mesh(extrude(star(0.9, 0.5, 0.2), 0.06, 0.025), silver.accent, [0, 0, 0.04]));
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 96), silver.tint('#14208a'), [0, 0, 0.1], [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.TorusGeometry(0.42, 0.035, 16, 96), gold.main, [0, 0, 0.15]));
  const L = new THREE.Shape();
  L.moveTo(-0.2, 0.3); L.lineTo(-0.05, 0.3); L.lineTo(-0.05, -0.15); L.lineTo(0.22, -0.15); L.lineTo(0.22, -0.3); L.lineTo(-0.2, -0.3); L.lineTo(-0.2, 0.3);
  g.add(mesh(extrude(L, 0.08, 0.035), gold.main, [0.01, 0, 0.22]));
  g.rotation.set(-0.12, 0.18, 0);
  g.scale.setScalar(1.18);
  scene.add(g);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

(async () => {
  if (location.search.includes('app')) { (window as unknown as { __app: string }).__app = await appIcon(); return; }
  const result: Record<string, string[]> = {};
  for (const t of [...TYPE_IDS, 'emblem'] as const) for (const f of ['std', 'gold', 'prism'] as Finish[]) {
    if (t === 'emblem' && f === 'prism') continue;
    result[`${t}-${f}`] = await render(t, f);
  }
  (window as unknown as { __sprites: unknown }).__sprites = result;
})();
