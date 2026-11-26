// Motor compartilhado: materiais PBR, caixas em escala real, modelos CC0, path tracing por quadro e legenda.
// Cada composiçêo chama criarComp() com a funçêo que monta a cena e a que posiciona a câmera.
import {AbsoluteFill, continueRender, delayRender, getInputProps, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {WebGLPathTracer} from 'three-gpu-pathtracer';

export const props = getInputProps() as {spp?: number; bounces?: number; legenda?: boolean; debug?: boolean; img?: boolean};
export const SPP = props.spp ?? 64;
export const FPS_ANIM = 30; // as molas das peças foram afinadas a 30 fps

export const sp = (f: number, start: number, damping = 12) =>
  f < start ? 0 : spring({frame: f - start, fps: FPS_ANIM, config: {damping, stiffness: 140, mass: 0.7}});

// ---------- materiais ----------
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
export async function pbr(slug: string, opts: THREE.MeshStandardMaterialParameters = {}, semCor = false) {
  const [map, normalMap, roughnessMap] = await Promise.all([loadTex(`${slug}_diff`, true), loadTex(`${slug}_nor_gl`, false), loadTex(`${slug}_rough`, false)]);
  return new THREE.MeshStandardMaterial({map: semCor ? null : map, normalMap, roughnessMap, roughness: 1, ...opts});
}

export type MatSet = Record<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
export async function materiaisBase(): Promise<MatSet> {
  const [floor, oak, plaster, linen, velvet, jersey] = await Promise.all([
    pbr('laminate_floor_02'),
    pbr('oak_veneer_01'),
    pbr('white_plaster_02', {color: '#f1ede6', normalScale: new THREE.Vector2(0.3, 0.3)}, true),
    pbr('rough_linen', {color: '#f2efe9'}, true),
    pbr('velour_velvet', {color: '#8f9f62'}, true),
    pbr('cotton_jersey', {color: '#6b3a22'}, true),
  ]);
  return {
    floor, oak, plaster, linen, velvet, throwM: jersey,
    white: new THREE.MeshPhysicalMaterial({color: '#f4f2ee', roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.4}),
    steel: new THREE.MeshStandardMaterial({color: '#c3c7cc', metalness: 1, roughness: 0.28}),
    dark: new THREE.MeshStandardMaterial({color: '#222226', roughness: 0.4, metalness: 0.2}),
    frameM: new THREE.MeshStandardMaterial({color: '#e9e7e2', roughness: 0.4}),
    lamp: new THREE.MeshStandardMaterial({color: '#fff3d6', emissive: '#ffd08a', emissiveIntensity: 0}),
  };
}

// UV em escala real (metros / tile) pela normal dominante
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
export function box(s: [number, number, number], p: [number, number, number], mat: THREE.Material, r = 0.006, tile = 1, rot = false) {
  const g = new RoundedBoxGeometry(s[0], s[1], s[2], 3, Math.min(r, Math.min(...s) / 2.01));
  g.translate(p[0], p[1], p[2]);
  worldUV(g, tile, rot);
  g.translate(-p[0], -p[1], -p[2]);
  const m = new THREE.Mesh(g, mat);
  m.position.set(...p);
  return m;
}
export const grp = (...objs: THREE.Object3D[]) => { const g = new THREE.Group(); objs.forEach((o) => g.add(o)); return g; };

const gltf = new GLTFLoader();
export async function modelo(slug: string, alvoAltura: number, pos: [number, number, number], rotY = 0, porLargura = false) {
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

// ---------- câmera por planos ----------
export type Plano = {ini: number; fim: number; pos: [number, number, number][]; alvo: [number, number, number][]; fov?: number};
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const curvas = new WeakMap<Plano, [THREE.Curve<THREE.Vector3>, THREE.Curve<THREE.Vector3>]>();
const curva = (pts: [number, number, number][]) =>
  pts.length === 1 ? new THREE.LineCurve3(new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[0]))
    : pts.length === 2 ? new THREE.LineCurve3(new THREE.Vector3(...pts[0]), new THREE.Vector3(...pts[1]))
      : new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
export function cameraPorPlanos(planos: Plano[], f: number, cam: THREE.PerspectiveCamera) {
  const pl = planos.find((p) => f >= p.ini && f < p.fim) ?? planos[planos.length - 1];
  if (!curvas.has(pl)) curvas.set(pl, [curva(pl.pos), curva(pl.alvo)]);
  const [cp, ca] = curvas.get(pl)!;
  const t = ease(Math.min(1, Math.max(0, (f - pl.ini) / Math.max(1, pl.fim - pl.ini - 1))));
  cam.position.copy(cp.getPoint(t));
  cam.lookAt(ca.getPoint(t));
  cam.fov = pl.fov ?? 70;
  cam.updateProjectionMatrix();
}

// ---------- motor ----------
export type Anim = (f: number) => void;
export type Ctx = {scene: THREE.Scene; M: MatSet; anims: Anim[]; add: (o: THREE.Object3D, anim?: Anim) => THREE.Object3D};
type Motor = {canvas: HTMLCanvasElement; renderer: THREE.WebGLRenderer; pt: WebGLPathTracer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; anims: Anim[]; lastKey: string};
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
function isVisivel(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

export type Config = {
  hdri: string;
  exposicao: number;
  montar: (ctx: Ctx) => Promise<void>;
  camera: (f: number, cam: THREE.PerspectiveCamera) => void;
  animFrame: (f: number) => number; // quadro do vídeo → quadro das molas (30 fps)
  legenda?: React.FC;
  expo?: (f: number) => number; // exposiçêo por quadro (externa × interna)
};

export function criarComp(cfg: Config) {
  let motor: Motor | null = null;
  let iniciando: Promise<Motor> | null = null;

  async function montar(canvas: HTMLCanvasElement, width: number, height: number): Promise<Motor> {
    const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true});
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = cfg.exposicao;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, width / height, 0.05, 200);
    const hdr = await new HDRLoader().loadAsync(staticFile(`ph/hdri/${cfg.hdri}.hdr`));
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = hdr;
    scene.environment = hdr;
    const M = await materiaisBase();
    const anims: Anim[] = [];
    const add = (o: THREE.Object3D, anim?: Anim) => { scene.add(o); if (anim) anims.push(anim); return o; };
    await cfg.montar({scene, M, anims, add});
    const pt = new WebGLPathTracer(renderer);
    pt.renderDelay = 0;
    pt.fadeDuration = 0;
    pt.minSamples = 0;
    pt.rasterizeScene = false;
    pt.dynamicLowRes = false;
    pt.bounces = props.bounces ?? 4;
    pt.filterGlossyFactor = 0.5;
    pt.tiles.set(1, 1);
    pt.textureSize.set(1024, 1024);
    return {canvas, renderer, pt, scene, camera, anims, lastKey: ''};
  }

  async function renderQuadro(m: Motor, f: number) {
    const t0 = performance.now();
    cfg.camera(f, m.camera);
    if (cfg.expo) m.renderer.toneMappingExposure = cfg.expo(f);
    const af = cfg.animFrame(f);
    m.anims.forEach((a) => a(af));
    m.scene.updateMatrixWorld(true);
    let key = '';
    m.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) key += o.visible && isVisivel(o) ? o.matrixWorld.elements.map((e) => e.toFixed(4)).join(',') : 'x'; });
    if (key !== m.lastKey) { m.pt.setScene(m.scene, m.camera); m.lastKey = key; } else { m.pt.updateMaterials(); m.pt.setCamera(m.camera); }
    m.pt.reset();
    let n = 0;
    while (m.pt.samples < SPP) {
      if (m.pt.isCompiling) { m.pt.renderSample(); await espera(50); continue; }
      m.pt.renderSample();
      if (++n % 8 === 0) await espera(0);
      if (performance.now() - t0 > 600000) break;
    }
    m.renderer.getContext().finish();
    return `quadro ${f} anim ${af.toFixed(1)} | ${(performance.now() - t0).toFixed(0)} ms | spp ${m.pt.samples.toFixed(1)}`;
  }

  const Comp: React.FC = () => {
    const f = useCurrentFrame();
    const {width, height} = useVideoConfig();
    const ref = useRef<HTMLCanvasElement>(null);
    const dbg = useRef<HTMLDivElement>(null);
    const img = useRef<HTMLImageElement>(null);
    const h = useMemo(() => delayRender(`pt ${f}`, {timeoutInMilliseconds: 900000}), [f]);
    useLayoutEffect(() => {
      (async () => {
        const c = ref.current!;
        if (!motor || motor.canvas !== c) {
          iniciando = iniciando && motor === null ? iniciando : montar(c, width, height);
          motor = await iniciando;
        }
        const info = await renderQuadro(motor, f);
        if (props.img !== false && img.current) {
          img.current.src = ref.current!.toDataURL('image/jpeg', 0.95);
          await img.current.decode();
        }
        if (dbg.current && props.debug) dbg.current.textContent = info;
        continueRender(h);
      })().catch((e) => {
        if (dbg.current) dbg.current.textContent = 'ERRO: ' + String(e?.stack || e).slice(0, 600);
        continueRender(h);
      });
    }, [f, h, width, height]);
    const Leg = cfg.legenda;
    return (
      <AbsoluteFill style={{backgroundColor: '#0c0c10'}}>
        <canvas ref={ref} width={width} height={height} style={{width, height, display: props.img !== false ? 'none' : 'block'}} />
        <img ref={img} style={{position: 'absolute', inset: 0, width, height}} />
        {props.legenda !== false && Leg && <Leg />}
        <div ref={dbg} style={{position: 'absolute', top: 20, left: 20, right: 20, color: '#0f0', fontSize: 30, fontFamily: 'monospace', whiteSpace: 'pre-wrap'}} />
      </AbsoluteFill>
    );
  };
  return Comp;
}

// ---------- legenda palavra a palavra (padrêo ARCKHÉ: ≤3 palavras / 22 car., Montserrat Black, contorno 8 px, chave em #FACC15) ----------
export type Palavra = {w: string; s: number; e: number};
export function blocos(pal: Palavra[]) {
  const out: {txt: Palavra[]; s: number; e: number}[] = [];
  let cur: Palavra[] = [];
  const fecha = () => { if (cur.length) out.push({txt: cur, s: cur[0].s, e: cur[cur.length - 1].e}); cur = []; };
  for (const p of pal) {
    const len = [...cur, p].map((x) => x.w).join(' ').length;
    if (cur.length >= 3 || len > 22 || (cur.length && p.s - cur[cur.length - 1].e > 0.35)) fecha();
    cur.push(p);
    if (/[.,!?:]$/.test(p.w)) fecha();
  }
  fecha();
  return out;
}
export function criarLegenda(pal: Palavra[], chaves: string[], fps: number): React.FC {
  const bl = blocos(pal);
  const norm = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9²]/g, '');
  const ch = new Set(chaves.map(norm));
  return () => {
    const f = useCurrentFrame();
    const t = f / fps;
    const b = bl.find((x, i) => t >= x.s && t < (bl[i + 1]?.s ?? x.e + 0.4) && t < x.e + 0.6);
    if (!b) return null;
    const pop = spring({frame: f - Math.round(b.s * fps), fps, config: {damping: 12, stiffness: 240}});
    return (
      <AbsoluteFill style={{justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 430, paddingLeft: 70, paddingRight: 70}}>
        <div style={{fontFamily: 'Montserrat Black, Montserrat', fontWeight: 900, fontSize: 84, lineHeight: 1.05, textAlign: 'center', textTransform: 'uppercase',
          WebkitTextStroke: '8px #0c0c10', paintOrder: 'stroke fill', textShadow: '0 6px 18px rgba(0,0,0,.5)', transform: `scale(${0.82 + 0.18 * pop})`}}>
          {b.txt.map((p, i) => (
            <span key={i} style={{color: ch.has(norm(p.w)) ? '#FACC15' : '#ffffff'}}>{p.w.replace(/[.,!?:]$/, '')}{i < b.txt.length - 1 ? ' ' : ''}</span>
          ))}
        </div>
      </AbsoluteFill>
    );
  };
}
