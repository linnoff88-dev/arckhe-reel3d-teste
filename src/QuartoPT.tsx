// Teste B (realismo): quarto de 8 m² montado peça por peça, luz por path tracing na GPU (three-gpu-pathtracer).
// three puro (sem R3F). Cada quadro: posiciona as peças → reconstrói o BVH → acumula SPP amostras → captura.
import {AbsoluteFill, continueRender, delayRender, Easing, getInputProps, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {WebGLPathTracer} from 'three-gpu-pathtracer';

const props = getInputProps() as {spp?: number; bounces?: number; legenda?: boolean; debug?: boolean; envRot?: number; hdri?: string; img?: boolean};
const SPP = props.spp ?? 64;
const FPS = 30;

// ---------- medidas (m) ----------
const W = 2.6, D = 3.1, H = 2.6;
const X0 = -W / 2, X1 = W / 2, Z0 = -D / 2, Z1 = D / 2;

// ---------- tempos (quadro em que cada peça entra) ----------
export const T = {wardrobe: 24, cab: 66, shelf: 100, books: 120, desk: 138, deskItems: 158, frame: 176, panels: 204, mattress: 224, pillow: 236, head: 244, steps: 256, lamp: 266};

const sp = (f: number, start: number, damping = 12) =>
  f < start ? 0 : spring({frame: f - start, fps: FPS, config: {damping, stiffness: 140, mass: 0.7}});

// ---------- materiais ----------
type MatSet = Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
const tl = new THREE.TextureLoader();
const loadTex = (name: string, srgb: boolean) =>
  new Promise<THREE.Texture>((res, rej) =>
    tl.load(staticFile(`ph/tex/${name}.jpg`), (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      res(t);
    }, undefined, rej),
  );
async function pbr(slug: string, opts: THREE.MeshStandardMaterialParameters = {}, semCor = false) {
  const [map, normalMap, roughnessMap] = await Promise.all([loadTex(`${slug}_diff`, true), loadTex(`${slug}_nor_gl`, false), loadTex(`${slug}_rough`, false)]);
  // tecidos: só o relevo e a rugosidade; a cor é nossa
  return new THREE.MeshStandardMaterial({map: semCor ? null : map, normalMap, roughnessMap, roughness: 1, ...opts});
}

// UV em escala real (metros / tile): projeçêo pela normal dominante. Mantém o veio coerente entre peças.
function worldUV(geo: THREE.BufferGeometry, tile: number, rotate = false) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    if (rotate) [u, v] = [v, u];
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
  return geo;
}

// caixa arredondada em escala real; posiçêo = centro
function box(s: [number, number, number], p: [number, number, number], mat: THREE.Material, r = 0.006, tile = 1, rot = false) {
  const g = new RoundedBoxGeometry(s[0], s[1], s[2], 3, Math.min(r, Math.min(...s) / 2.01));
  g.translate(p[0], p[1], p[2]); // UV usa a posiçêo absoluta → veio contínuo
  worldUV(g, tile, rot);
  g.translate(-p[0], -p[1], -p[2]);
  const m = new THREE.Mesh(g, mat);
  m.position.set(...p);
  return m;
}

// ---------- estado do motor (um por aba do Chromium) ----------
type Anim = (f: number) => void;
type Motor = {canvas: HTMLCanvasElement; renderer: THREE.WebGLRenderer; pt: WebGLPathTracer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; anims: Anim[]; lastKey: string};
let motor: Motor | null = null;
let iniciando: Promise<Motor> | null = null;
let montagens = 0;

const gltf = new GLTFLoader();
async function modelo(slug: string, alvoAltura: number, pos: [number, number, number], rotY = 0, porLargura = false) {
  const g = await gltf.loadAsync(staticFile(`ph/models/${slug}/${slug}_1k.gltf`));
  const o = g.scene;
  const b = new THREE.Box3().setFromObject(o);
  const sz = b.getSize(new THREE.Vector3());
  const k = alvoAltura / (porLargura ? Math.max(sz.x, sz.z) : sz.y);
  o.scale.setScalar(k);
  const c = b.getCenter(new THREE.Vector3());
  const wrap = new THREE.Group();
  o.position.set(-c.x * k, -b.min.y * k, -c.z * k);
  wrap.add(o);
  wrap.position.set(...pos);
  wrap.rotation.y = rotY;
  return wrap;
}

async function montar(canvas: HTMLCanvasElement, width: number, height: number): Promise<Motor> {
  montagens++;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true});
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.7;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(74, width / height, 0.05, 50);

  const hdr = await new HDRLoader().loadAsync(staticFile(`ph/hdri/${props.hdri ?? 'kloofendal_48d_partly_cloudy_puresky'}.hdr`));
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = hdr;
  scene.environment = hdr;
  scene.environmentIntensity = 1.0;
  scene.backgroundRotation.y = props.envRot ?? 0;
  scene.environmentRotation.y = props.envRot ?? 0;

  const [floor, oak, plaster, linen, velvet, jersey] = await Promise.all([
    pbr('laminate_floor_02'),
    pbr('oak_veneer_01'),
    pbr('white_plaster_02', {color: '#f1ede6', normalScale: new THREE.Vector2(0.3, 0.3)}, true),
    pbr('rough_linen', {color: '#f2efe9'}, true),
    pbr('velour_velvet', {color: '#8f9f62'}, true),
    pbr('cotton_jersey', {color: '#6b3a22'}, true),
  ]);
  const M: MatSet = {
    floor, oak, plaster, linen, velvet, throwM: jersey,
    white: new THREE.MeshPhysicalMaterial({color: '#f4f2ee', roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.4}),
    steel: new THREE.MeshStandardMaterial({color: '#c3c7cc', metalness: 1, roughness: 0.28}),
    dark: new THREE.MeshStandardMaterial({color: '#222226', roughness: 0.4, metalness: 0.2}),
    frameM: new THREE.MeshStandardMaterial({color: '#e9e7e2', roughness: 0.4}),
    lamp: new THREE.MeshStandardMaterial({color: '#fff3d6', emissive: '#ffd08a', emissiveIntensity: 0}),
  };
  const anims: Anim[] = [];
  const add = (o: THREE.Object3D, anim?: Anim) => { scene.add(o); if (anim) anims.push(anim); return o; };

  // ---------- casca ----------
  const wx0 = -0.85, wx1 = 0.85, wy0 = 0.95, wy1 = 2.25, t = 0.12;
  add(box([W, 0.04, D], [0, -0.02, 0], M.floor, 0.001, 2.2));
  add(box([W + 0.3, 0.1, D + 0.3], [0, H + 0.05, 0], M.plaster, 0.001, 2));
  add(box([wx0 - X0, H, t], [(X0 + wx0) / 2, H / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([X1 - wx1, H, t], [(wx1 + X1) / 2, H / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([wx1 - wx0, wy0, t], [0, wy0 / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([wx1 - wx0, H - wy1, t], [0, (wy1 + H) / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([t, H, D + 0.3], [X0 - t / 2, H / 2, 0], M.plaster, 0.001, 2));
  add(box([t, H, D + 0.3], [X1 + t / 2, H / 2, 0], M.plaster, 0.001, 2));
  add(box([W + 0.3, H, t], [0, H / 2, Z1 + t / 2], M.plaster, 0.001, 2));
  // caixilho + peitoril
  add(box([wx1 - wx0 + 0.06, 0.035, 0.2], [0, wy0 + 0.0175, Z0 - 0.06], M.frameM, 0.004));
  add(box([wx1 - wx0, 0.04, 0.06], [0, wy1 - 0.02, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.04, wy1 - wy0, 0.06], [0, (wy0 + wy1) / 2, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.04, wy1 - wy0, 0.06], [wx0 + 0.02, (wy0 + wy1) / 2, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.04, wy1 - wy0, 0.06], [wx1 - 0.02, (wy0 + wy1) / 2, Z0 - 0.06], M.frameM, 0.004));
  // rodapés
  add(box([0.012, 0.08, D], [X0 + 0.006, 0.04, 0], M.white, 0.002));
  add(box([0.012, 0.08, D], [X1 - 0.006, 0.04, 0], M.white, 0.002));
  add(box([W, 0.08, 0.012], [0, 0.04, Z1 - 0.006], M.white, 0.002));

  // ---------- luzes: sol pela janela + luz de portal na janela + plafon ----------
  const sun = new THREE.DirectionalLight('#fff1dc', 5);
  sun.position.set(1.2, 3.6, -5.5);
  sun.target.position.set(-0.2, 0, 0.6);
  scene.add(sun, sun.target);
  const portal = new THREE.RectAreaLight('#eef4ff', 6, wx1 - wx0, wy1 - wy0);
  portal.position.set(0, (wy0 + wy1) / 2, Z0 - 0.13);
  portal.lookAt(0, (wy0 + wy1) / 2, 2);
  scene.add(portal);
  const teto = new THREE.RectAreaLight('#fff4e6', 5, 0.6, 0.6);
  teto.position.set(0, H - 0.005, 0.2);
  teto.lookAt(0, 0, 0.2);
  scene.add(teto);

  // helpers de animaçêo
  const drop = (g: THREE.Object3D, start: number, h: number, damping = 10) => (f: number) => {
    const k = sp(f, start, damping);
    g.visible = k > 0.001;
    g.position.y = (1 - k) * h;
  };
  const grp = (...objs: THREE.Object3D[]) => { const g = new THREE.Group(); objs.forEach((o) => g.add(o)); return g; };

  // ---------- guarda-roupa + divisória ----------
  {
    const x = X0 + 0.3, z0 = 0.55, z1 = Z1, hh = 2.35, zc = (z0 + z1) / 2, dz = z1 - z0;
    const g = grp(
      box([0.6, hh, dz], [x, hh / 2, zc], M.white, 0.01),
      box([0.008, hh - 0.04, dz / 2 - 0.006], [x + 0.304, hh / 2, z0 + dz / 4], M.white, 0.003),
      box([0.008, hh - 0.04, dz / 2 - 0.006], [x + 0.304, hh / 2, z0 + (3 * dz) / 4], M.white, 0.003),
      box([0.02, 0.6, 0.025], [x + 0.318, 1.1, zc - 0.03], M.oak, 0.008, 0.5, true),
      box([0.02, 0.6, 0.025], [x + 0.318, 1.1, zc + 0.03], M.oak, 0.008, 0.5, true),
    );
    add(g, drop(g, T.wardrobe, 2.8));
    const div = grp(box([0.42, 1.1, 0.06], [x + 0.51, 0.55, z0 - 0.03], M.white, 0.02));
    add(div, drop(div, T.wardrobe + 10, 2.8));
  }

  // ---------- armários baixos ----------
  const za = -0.95, zb = 0.5, nCab = 3, wCab = (zb - za) / nCab;
  for (let i = 0; i < nCab; i++) {
    const zc = za + (i + 0.5) * wCab;
    const g = grp(
      box([0.4, 0.74, wCab - 0.01], [X0 + 0.2, 0.39, zc], M.oak, 0.006, 1, true),
      box([0.01, 0.018, wCab * 0.45], [X0 + 0.405, 0.66, zc], M.dark, 0.004),
    );
    add(g, drop(g, T.cab + i * 7, 1.6));
  }
  {
    const g = grp(box([0.43, 0.03, zb - za], [X0 + 0.215, 0.775, (za + zb) / 2], M.white, 0.006));
    add(g, drop(g, T.cab + 22, 1.2));
  }

  // ---------- prateleiras + livros + vaso ----------
  [1.33, 1.68].forEach((y, i) => {
    const g = grp(box([0.26, 0.035, zb - za], [X0 + 0.13, y, (za + zb) / 2], M.oak, 0.006, 1, true));
    add(g, (f) => { const k = sp(f, T.shelf + i * 8, 14); g.visible = k > 0.001; g.position.x = -(1 - k) * 0.28; });
  });
  {
    const books = await modelo('book_encyclopedia_set_01', 0.5, [X0 + 0.13, 1.35, -0.55], Math.PI / 2, true);
    add(books, (f) => { const k = sp(f, T.books, 12); books.visible = k > 0.001; books.scale.setScalar(Math.max(k, 0.001)); });
    const vase = await modelo('ceramic_vase_01', 0.22, [X0 + 0.13, 1.7, 0.2]);
    add(vase, (f) => { const k = sp(f, T.books + 8, 12); vase.visible = k > 0.001; vase.scale.setScalar(Math.max(k, 0.001)); });
    const clock = await modelo('alarm_clock_01', 0.12, [X0 + 0.15, 1.7, -0.7], Math.PI / 2);
    add(clock, (f) => { const k = sp(f, T.books + 12, 12); clock.visible = k > 0.001; clock.scale.setScalar(Math.max(k, 0.001)); });
  }

  // ---------- mesa ao longo da janela ----------
  const zd = Z0 + 0.3;
  {
    const top = box([W, 0.035, 0.6], [W / 2, 0.74, zd], M.oak, 0.006, 1);
    const g = new THREE.Group();
    g.add(top);
    g.position.x = X0;
    add(g, (f) => { const k = sp(f, T.desk, 16); g.visible = k > 0.001; g.scale.x = Math.max(k, 0.001); });
    const gav = grp(
      box([0.45, 0.72, 0.56], [X1 - 0.25, 0.36, zd], M.white, 0.006),
      ...[0.2, 0.44].map((y) => box([0.44, 0.003, 0.004], [X1 - 0.25, y, zd + 0.281], M.dark, 0.001)),
    );
    add(gav, drop(gav, T.desk + 10, 1.4));
    const perna = grp(box([0.035, 0.72, 0.56], [X0 + 0.05, 0.36, zd], M.white, 0.006));
    add(perna, drop(perna, T.desk + 14, 1.4));
    const lamp = await modelo('desk_lamp_arm_01', 0.45, [0.75, 0.758, zd - 0.12], -0.6);
    const plant = await modelo('potted_plant_02', 0.42, [-1.0, 0.758, zd - 0.05]);
    const chair = await modelo('SchoolChair_01', 0.82, [-0.25, 0, zd + 0.55], Math.PI);
    for (const [o, d] of [[lamp, 0], [plant, 6], [chair, 12]] as [THREE.Group, number][]) {
      const y0 = o.position.y;
      add(o, (f) => { const k = sp(f, T.deskItems + d, 10); o.visible = k > 0.001; o.position.y = y0 + (1 - k) * 1.2; });
    }
  }

  // ---------- cama elevada ----------
  const bx0 = 0.33, bx1 = X1, bz0 = -0.33, bz1 = Z1, topo = 0.6, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
  const posts: [number, number][] = [[bx0 + 0.04, bz0 + 0.04], [bx1 - 0.04, bz0 + 0.04], [bx0 + 0.04, bz1 - 0.04], [bx1 - 0.04, bz1 - 0.04], [bx0 + 0.04, cz], [bx1 - 0.04, cz]];
  posts.forEach(([x, z], i) => {
    const g = new THREE.Group();
    g.add(box([0.05, topo - 0.02, 0.05], [0, (topo - 0.02) / 2, 0], M.steel, 0.004));
    g.position.set(x, 0, z);
    add(g, (f) => { const k = sp(f, T.frame + i * 3, 15); g.visible = k > 0.001; g.scale.y = Math.max(k, 0.001); });
  });
  [bx0 + 0.04, bx1 - 0.04].forEach((x, i) => {
    const g = new THREE.Group();
    g.add(box([0.05, 0.05, bz1 - bz0], [0, 0, (bz1 - bz0) / 2], M.steel, 0.004));
    g.position.set(x, topo - 0.05, bz0);
    add(g, (f) => { const k = sp(f, T.frame + 18 + i * 3, 15); g.visible = k > 0.001; g.scale.z = Math.max(k, 0.001); });
  });
  [bz0 + 0.04, bz0 + 0.65, bz0 + 1.25, bz1 - 0.04].forEach((z, i) => {
    const g = new THREE.Group();
    g.add(box([bx1 - bx0, 0.04, 0.04], [(bx1 - bx0) / 2, 0, 0], M.steel, 0.004));
    g.position.set(bx0, topo - 0.05, z);
    add(g, (f) => { const k = sp(f, T.frame + 22 + i * 2, 15); g.visible = k > 0.001; g.scale.x = Math.max(k, 0.001); });
  });
  {
    const pan = grp(
      box([0.025, topo, bz1 - bz0], [bx0 - 0.0125, topo / 2, cz], M.oak, 0.004, 1, true),
      box([bx1 - bx0, 0.025, bz1 - bz0], [cx, topo + 0.0125, cz], M.oak, 0.004, 1),
    );
    add(pan, (f) => { const k = sp(f, T.panels, 14); pan.visible = k > 0.001; pan.position.x = -(1 - k) * 0.7; });
    const colchao = grp(
      box([bx1 - bx0 - 0.04, 0.2, bz1 - bz0 - 0.06], [cx + 0.01, topo + 0.125, cz + 0.02], M.linen, 0.06, 0.6),
      box([bx1 - bx0 - 0.0, 0.215, 0.55], [cx + 0.01, topo + 0.13, bz1 - 0.42], M.throwM, 0.05, 0.5),
    );
    add(colchao, drop(colchao, T.mattress, 1.3));
    const pillows = await modelo('throw_pillows_01', 0.75, [cx + 0.02, topo + 0.225, bz0 + 0.22], 0, true);
    const py = pillows.position.y;
    add(pillows, (f) => { const k = sp(f, T.pillow, 10); pillows.visible = k > 0.001; pillows.position.y = py + (1 - k) * 1; });
    // cabeceira estofada (3 gomos) + nicho de madeira
    const head = grp(
      ...[0, 1, 2].map((i) => box([(bx1 - bx0) / 3 - 0.008, 0.62, 0.09], [bx0 + ((i + 0.5) * (bx1 - bx0)) / 3, 1.0, bz0 - 0.05], M.velvet, 0.035, 0.5)),
      box([bx1 - bx0, 0.2, 0.16], [cx, 1.4, bz0 - 0.08], M.oak, 0.006, 1),
    );
    add(head, drop(head, T.head, 1.6));
  }
  // gavetas que viram degraus
  [0, 1].forEach((i) => {
    const d = i === 0 ? 0.34 : 0.17, y0 = i === 0 ? 0 : 0.3;
    const g = grp(
      box([d, 0.28, 0.6], [bx0 - d / 2, y0 + 0.14, bz1 - 0.42], M.oak, 0.006, 1, true),
      box([0.006, 0.018, 0.22], [bx0 - d - 0.003, y0 + 0.21, bz1 - 0.42], M.dark, 0.003),
    );
    add(g, (f) => { const k = sp(f, T.steps + i * 7, 13); g.visible = k > 0.001; g.position.x = (1 - k) * d; });
  });
  // luminária do nicho acende
  {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 16), M.lamp);
    bulb.position.set(1.0, 1.56, bz0 - 0.08);
    add(bulb, (f) => {
      const k = sp(f, T.lamp, 12);
      bulb.visible = k > 0.001;
      bulb.scale.setScalar(Math.max(k, 0.001));
      M.lamp.emissiveIntensity = interpolate(f, [T.lamp + 4, T.lamp + 16], [0, 6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    });
  }

  const pt = new WebGLPathTracer(renderer);
  pt.renderDelay = 0;
  pt.fadeDuration = 0;
  pt.minSamples = 0;
  pt.rasterizeScene = false;
  pt.dynamicLowRes = false;
  pt.bounces = props.bounces ?? 6;
  pt.filterGlossyFactor = 0.5;
  pt.tiles.set(1, 1);
  pt.textureSize.set(1024, 1024);
  return {canvas, renderer, pt, scene, camera, anims, lastKey: ''};
}

// ---------- câmera ----------
const path = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.95, 2.25, 1.42),
  new THREE.Vector3(0.45, 2.1, 1.45),
  new THREE.Vector3(-0.05, 1.9, 1.4),
  new THREE.Vector3(-0.1, 1.9, 1.38),
]);
const look = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.55, 0.6, -0.6),
  new THREE.Vector3(-0.35, 0.65, -0.7),
  new THREE.Vector3(0.15, 0.7, -0.55),
  new THREE.Vector3(0.45, 0.65, -0.35),
]);

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function renderQuadro(m: Motor, f: number) {
  const tA = performance.now();
  const t = interpolate(f, [0, 299], [0, 1], {easing: Easing.inOut(Easing.cubic), extrapolateRight: 'clamp'});
  m.camera.position.copy(path.getPoint(t));
  m.camera.lookAt(look.getPoint(t));
  m.camera.updateProjectionMatrix();
  m.anims.forEach((a) => a(f));
  // só reconstrói o BVH se algo mudou (assinatura das transformações visíveis)
  m.scene.updateMatrixWorld(true);
  let key = '';
  m.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) key += o.visible && isVisivel(o) ? o.matrixWorld.elements.map((e) => e.toFixed(4)).join(',') : 'x'; });
  const t0 = performance.now();
  const tPre = t0 - tA;
  if (key !== m.lastKey) {
    m.pt.setScene(m.scene, m.camera);
    m.lastKey = key;
  } else {
    m.pt.updateMaterials();
    m.pt.setCamera(m.camera);
  }
  const tBvh = performance.now() - t0;
  const tC = performance.now();
  m.pt.reset();
  // a compilaçêo do shader é assíncrona: enquanto compila, renderSample() nêo acumula
  let n = 0, tComp = 0;
  while (m.pt.samples < SPP) {
    if (m.pt.isCompiling) { const a = performance.now(); m.pt.renderSample(); await espera(50); tComp += performance.now() - a; continue; }
    m.pt.renderSample();
    if (++n % 8 === 0) await espera(0);
    if (performance.now() - t0 > 600000) break;
  }
  m.renderer.getContext().finish();
  const gl = m.renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  let tris = 0;
  m.scene.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && isVisivel(o)) tris += (g.index ? g.index.count : g.attributes.position.count) / 3; });
  return `pre ${tPre.toFixed(0)} ms | quadro ${f} | bvh ${tBvh.toFixed(0)} ms | compila ${tComp.toFixed(0)} ms | amostras ${(performance.now() - tC - tComp).toFixed(0)} ms | total ${(performance.now() - t0).toFixed(0)} ms | montagens ${montagens} | spp ${m.pt.samples.toFixed(1)} | tris ${Math.round(tris)}\n${ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ''}`;
}
function isVisivel(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

// ---------- legenda ----------
const STEPS: [number, string][] = [
  [0, 'QUARTO DE 8 M²'], [T.wardrobe, 'GUARDA-ROUPA'], [T.cab, 'ARMÁRIOS BAIXOS'], [T.shelf, 'PRATELEIRAS'],
  [T.desk, 'MESA NA JANELA'], [T.frame, 'ESTRUTURA DE AÇO'], [T.panels, 'PAINÉIS DE MADEIRA'], [T.head, 'NICHO NA CABECEIRA'], [T.steps, 'GAVETAS-DEGRAU'],
];
const Legenda = () => {
  const f = useCurrentFrame();
  const idx = STEPS.reduce((a, [s], i) => (f >= s ? i : a), 0);
  const [s, txt] = STEPS[idx];
  const pop = spring({frame: f - s, fps: FPS, config: {damping: 11, stiffness: 220}});
  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 560}}>
      <div style={{fontFamily: 'Anton', fontSize: 96, color: '#FACC15', transform: `scale(${0.7 + 0.3 * pop})`,
        WebkitTextStroke: '4px #0c0c10', paintOrder: 'stroke fill', textShadow: '0 6px 18px rgba(0,0,0,.45)'}}>{txt}</div>
    </AbsoluteFill>
  );
};

export const QuartoPT = () => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const dbg = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  // o handle precisa existir já no render do quadro (no efeito chega tarde: o Remotion captura antes)
  const marca = useMemo(() => ({t0: performance.now()}), [f]);
  const h = useMemo(() => delayRender(`pt ${f}`, {timeoutInMilliseconds: 900000}), [f]);
  console.log('[pt] componente quadro', f, 'handle', h);
  useLayoutEffect(() => {
    console.log('[pt] efeito', f);
    const tEf = performance.now();
    (async () => {
      const c = ref.current!;
      if (!motor || motor.canvas !== c) {
        iniciando = iniciando && motor === null ? iniciando : montar(c, width, height);
        motor = await iniciando;
      }
      const tR = performance.now();
      const info0 = await renderQuadro(motor, f);
      const info = `ate efeito ${(tEf - marca.t0).toFixed(0)} | ate render ${(tR - tEf).toFixed(0)} | render ${(performance.now() - tR).toFixed(0)}\n` + info0;
      // copia o quadro para um <img>: a captura do Remotion nêo precisa ler o canvas WebGL
      const tI = performance.now();
      if (props.img !== false && img.current) {
        img.current.src = ref.current!.toDataURL('image/jpeg', 0.95);
        await img.current.decode();
      }
      if (dbg.current && props.debug) dbg.current.textContent = info + ` | img ${(performance.now() - tI).toFixed(0)} ms`;
      continueRender(h);
    })().catch((e) => {
      if (dbg.current) dbg.current.textContent = 'ERRO: ' + String(e?.stack || e).slice(0, 600);
      continueRender(h);
    });
  }, [f, h, width, height]);
  return (
    <AbsoluteFill style={{backgroundColor: '#0c0c10'}}>
      <canvas ref={ref} width={width} height={height} style={{width, height, display: props.img !== false ? 'none' : 'block'}} />
      <img ref={img} style={{position: 'absolute', inset: 0, width, height}} />
      {props.legenda !== false && <Legenda />}
      <div ref={dbg} style={{position: 'absolute', top: 20, left: 20, right: 20, color: '#0f0', fontSize: 30, fontFamily: 'monospace', whiteSpace: 'pre-wrap'}} />
    </AbsoluteFill>
  );
};
