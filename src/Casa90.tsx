// Casa térrea, ~90 s, 9:16: de fora (gramado, caminho, fachada) → porta abre → sala + cozinha → corredor → o quarto de 8 m².
// Medidas em metros. Fachada em z = +4 (frente), fundo em z = -3.6. O quarto do Quarto60 entra já montado no fundo.
import {interpolate} from 'remotion';
import * as THREE from 'three';
import {Anim, box, cameraPorPlanos, criarComp, criarLegenda, Ctx, grp, modelo, Palavra, pbr, Plano} from './engine';
import {montarQuarto} from './quartoMoveis';
import tempos from '../narr/tempos.json';

export const FPS = 24;
const tc = (tempos as any).casa as {linhas: {ini: number; fim: number}[]; palavras: Palavra[]; total: number};
export const DUR_CASA = Math.ceil(tc.total * FPS);
const ini = (i: number) => Math.round((i === 0 ? 0 : tc.linhas[i].ini - 0.15) * FPS);
const fim = (i: number) => (i + 1 < tc.linhas.length ? ini(i + 1) : DUR_CASA + 1);
type V = [number, number, number];
const pl = (i: number, pos: V[], alvo: V[], fov = 70): Plano => ({ini: ini(i), fim: fim(i), pos, alvo, fov});

// ---------- planta ----------
const XA = -4, XB = 4, ZF = 4, ZT = -3.6, TW = 0.15, HW = 2.8;
const PORTA = {x0: -0.2, x1: 0.8, h: 2.2};
const JAN_E = {x0: -3.4, x1: -1.4, y0: 0.5, y1: 2.3};
const JAN_D = {x0: 1.8, x1: 3.4, y0: 1.05, y1: 2.3};
const Q = {x: 1.5, z: ZT - TW + 1.67}; // centro do quarto: janela dele na parede dos fundos
const PQX = Q.x - 0.2; // porta do quarto (x)
const ZQ1 = Q.z + 1.67; // face externa da parede da porta do quarto
const ZS = 0.6; // parede do fundo da sala
const COR = {x0: PQX - 0.45, x1: PQX + 0.45};

type Furo = {x0: number; x1: number; y0: number; y1: number};
// parede ao longo de x (espessura em z), com furos
function paredeX(ctx: Ctx, z0: number, z1: number, xa: number, xb: number, furos: Furo[], mat: THREE.Material) {
  const zc = (z0 + z1) / 2, t = z1 - z0;
  const fs = [...furos].sort((a, b) => a.x0 - b.x0);
  let x = xa;
  for (const f of fs) {
    if (f.x0 > x) ctx.add(box([f.x0 - x, HW, t], [(x + f.x0) / 2, HW / 2, zc], mat, 0.001, 2));
    if (f.y0 > 0) ctx.add(box([f.x1 - f.x0, f.y0, t], [(f.x0 + f.x1) / 2, f.y0 / 2, zc], mat, 0.001, 2));
    ctx.add(box([f.x1 - f.x0, HW - f.y1, t], [(f.x0 + f.x1) / 2, (f.y1 + HW) / 2, zc], mat, 0.001, 2));
    x = f.x1;
  }
  if (xb > x) ctx.add(box([xb - x, HW, t], [(x + xb) / 2, HW / 2, zc], mat, 0.001, 2));
}
// caixilho escuro em volta de um furo, na face de fora
function caixilho(ctx: Ctx, f: Furo, z: number, mat: THREE.Material, mainel = true) {
  const e = 0.06, d = 0.08;
  ctx.add(box([f.x1 - f.x0 + 2 * e, e, d], [(f.x0 + f.x1) / 2, f.y1 + e / 2, z], mat, 0.004));
  if (f.y0 > 0) ctx.add(box([f.x1 - f.x0 + 2 * e, e, d + 0.06], [(f.x0 + f.x1) / 2, f.y0 - e / 2, z + 0.03], mat, 0.004));
  ctx.add(box([e, f.y1 - f.y0, d], [f.x0 - e / 2, (f.y0 + f.y1) / 2, z], mat, 0.004));
  ctx.add(box([e, f.y1 - f.y0, d], [f.x1 + e / 2, (f.y0 + f.y1) / 2, z], mat, 0.004));
  if (mainel) ctx.add(box([0.035, f.y1 - f.y0, 0.04], [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, z - 0.06], mat, 0.004));
}

let T_PORTA = 0, T_FECHA = 1e9;

async function montarCasa(ctx: Ctx) {
  const {M, add} = ctx;
  const [grama, pedra, telha, marmore, taco] = await Promise.all([
    pbr('sparse_grass', {color: '#a3cc7c'}), pbr('cobblestone_floor_01'), pbr('clay_roof_tiles_02'),
    pbr('marble_01', {roughness: 0.4}), pbr('herringbone_parquet'),
  ]);
  const base = new THREE.MeshStandardMaterial({color: '#b9b4ac', roughness: 0.9});
  const tapete = new THREE.MeshStandardMaterial({color: '#d8cdb8', roughness: 1, normalMap: M.linen.normalMap});
  const fachada = M.plaster;

  // ---------- terreno ----------
  add(box([90, 0.05, 90], [0, -0.175, 0], grama, 0.001, 3));
  add(box([XB - XA + 2 * TW + 0.3, 0.15, ZF - ZT + 2 * TW + 0.3], [0, -0.075, (ZF + ZT) / 2], base, 0.01, 1));
  add(box([1.2, 0.04, 7], [(PORTA.x0 + PORTA.x1) / 2, -0.13, ZF + TW + 0.15 + 3.5], pedra, 0.004, 1.5));
  add(box([1.4, 0.15, 0.45], [(PORTA.x0 + PORTA.x1) / 2, -0.075, ZF + TW + 0.3], base, 0.01, 1));

  // ---------- pisos ----------
  add(box([XB - XA, 0.04, ZF - ZS - TW], [0, -0.02, (ZF + ZS + TW) / 2], taco, 0.001, 2));
  add(box([COR.x1 - COR.x0, 0.04, ZS - ZQ1 + TW], [PQX, -0.02, (ZS + ZQ1) / 2], taco, 0.001, 2));

  // ---------- paredes externas ----------
  const fe: Furo[] = [{x0: PORTA.x0, x1: PORTA.x1, y0: 0, y1: PORTA.h}, JAN_E, JAN_D];
  paredeX(ctx, ZF, ZF + TW, XA - TW, XB + TW, fe, fachada);
  const qx0 = Q.x - 1.42, qx1 = Q.x + 1.42;
  paredeX(ctx, ZT - TW, ZT, XA - TW, qx0, [], fachada);
  paredeX(ctx, ZT - TW, ZT, qx1, XB + TW, [], fachada);
  add(box([TW, HW, ZF - ZT + 2 * TW], [XA - TW / 2, HW / 2, (ZF + ZT) / 2], fachada, 0.001, 2));
  add(box([TW, HW, ZF - ZT + 2 * TW], [XB + TW / 2, HW / 2, (ZF + ZT) / 2], fachada, 0.001, 2));
  // ---------- paredes internas: fundo da sala + corredor ----------
  paredeX(ctx, ZS, ZS + TW, XA, XB, [{x0: COR.x0, x1: COR.x1, y0: 0, y1: 2.2}], M.plaster);
  add(box([TW, HW, ZS - ZQ1], [COR.x0 - TW / 2, HW / 2, (ZS + ZQ1) / 2], M.plaster, 0.001, 2));
  add(box([TW, HW, ZS - ZQ1], [COR.x1 + TW / 2, HW / 2, (ZS + ZQ1) / 2], M.plaster, 0.001, 2));
  // forro
  add(box([XB - XA + 2 * TW, 0.1, ZF - ZT + 2 * TW], [0, HW + 0.05, (ZF + ZT) / 2], M.plaster, 0.001, 2));

  // ---------- madeira na fachada (moldura da porta) + caixilhos ----------
  const zf = ZF + TW + 0.02;
  add(box([0.35, HW, 0.04], [PORTA.x0 - 0.175, HW / 2, zf], M.oak, 0.004, 1, true));
  add(box([0.35, HW, 0.04], [PORTA.x1 + 0.175, HW / 2, zf], M.oak, 0.004, 1, true));
  add(box([PORTA.x1 - PORTA.x0, HW - PORTA.h, 0.04], [(PORTA.x0 + PORTA.x1) / 2, (PORTA.h + HW) / 2, zf], M.oak, 0.004, 1));
  caixilho(ctx, JAN_E, ZF + TW + 0.03, M.dark);
  caixilho(ctx, JAN_D, ZF + TW + 0.03, M.dark);
  add(box([XB - XA + 2 * TW + 0.9, 0.22, 0.05], [0, HW + 0.02, ZF + TW + 0.42], M.oak, 0.004, 1)); // testeira

  // ---------- telhado de duas águas ----------
  const eF = ZF + TW + 0.4, eT = ZT - TW - 0.4, zr = (eF + eT) / 2, yE = HW + 0.1, yR = 4.3;
  const ang = Math.atan2(yR - yE, eF - zr), L = Math.hypot(yR - yE, eF - zr) + 0.08;
  const larg = XB - XA + 2 * TW + 0.9;
  const tF = box([larg, 0.1, L], [0, 0, 0], telha, 0.004, 1.2);
  tF.position.set(0, (yE + yR) / 2 + 0.05, (eF + zr) / 2);
  tF.rotation.x = ang;
  const tT = box([larg, 0.1, L], [0, 0, 0], telha, 0.004, 1.2);
  tT.position.set(0, (yE + yR) / 2 + 0.05, (eT + zr) / 2);
  tT.rotation.x = -ang;
  add(tF); add(tT);
  // oitões (triângulos nas laterais)
  for (const x of [XA - TW, XB]) {
    const s = new THREE.Shape();
    s.moveTo(-(ZF + TW), HW); s.lineTo(-(ZT - TW), HW); s.lineTo(-zr, yR - 0.02); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {depth: TW, bevelEnabled: false});
    g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, fachada);
    m.position.x = x;
    add(m);
  }

  // ---------- porta (abre para dentro) ----------
  {
    const folha = grp(
      box([PORTA.x1 - PORTA.x0 - 0.01, PORTA.h - 0.01, 0.05], [(PORTA.x1 - PORTA.x0) / 2, PORTA.h / 2, 0], M.oak, 0.006, 1, true),
      box([0.03, 0.3, 0.05], [PORTA.x1 - PORTA.x0 - 0.12, 1.05, 0.05], M.steel, 0.01),
    );
    const piv = new THREE.Group();
    piv.add(folha);
    piv.position.set(PORTA.x0 + 0.005, 0, ZF + TW / 2);
    const anim: Anim = (f) => { piv.rotation.y = f >= T_FECHA ? 0 : interpolate(f, [T_PORTA, T_PORTA + 30], [0, 1.45], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3)}); };
    add(piv, anim);
  }

  // ---------- jardim ----------
  for (const [x, z, h] of [[-3.7, 4.75, 0.9], [-0.9, 4.7, 0.7], [1.6, 4.7, 0.7], [3.8, 4.75, 0.9]] as V[])
    add(await modelo('shrub_01', h, [x, -0.15, z], x));
  add(await modelo('tree_small_02', 4.2, [-6.2, -0.15, 8.5], 0.6));
  add(await modelo('tree_small_02', 3.6, [6.5, -0.15, -6.5], 2.1));

  // ---------- sala ----------
  add(box([2.6, 0.012, 2.0], [-2.4, 0.006, 2.35], tapete, 0.004));
  add(await modelo('sofa_03', 2.1, [-2.4, 0, 1.35], 0, true));
  add(await modelo('coffee_table_round_01', 0.42, [-2.4, 0, 2.55]));
  add(await modelo('potted_plant_04', 1.3, [-3.55, 0, 3.55]));
  add(await modelo('fancy_picture_frame_01', 0.9, [-2.4, 1.25, ZS + TW + 0.03], 0, true));

  // ---------- cozinha em linha + ilha ----------
  add(box([0.62, 0.86, 2.8], [XB - 0.31, 0.43, 2.25], M.white, 0.006));
  add(box([0.66, 0.04, 2.8], [XB - 0.33, 0.88, 2.25], marmore, 0.004, 1));
  add(box([0.36, 1.05, 2.8], [XB - 0.18, 2.15, 2.25], M.oak, 0.006, 1, true));
  for (const z of [1.25, 1.95, 2.65, 3.35]) add(box([0.01, 0.018, 0.3], [XB - 0.62, 0.7, z], M.dark, 0.004));
  add(box([0.85, 0.86, 1.5], [2.45, 0.43, 2.3], M.oak, 0.006, 1, true));
  add(box([1.2, 0.04, 1.6], [2.3, 0.88, 2.3], marmore, 0.004, 1));
  for (const z of [1.8, 2.3, 2.8]) add(await modelo('bar_chair_round_01', 0.95, [1.45, 0, z], Math.PI / 2));

  // ---------- luzes ----------
  const sol = new THREE.DirectionalLight('#fff1dc', 4.5);
  sol.position.set(-9, 11, 13);
  sol.target.position.set(0, 0, 0);
  ctx.scene.add(sol, sol.target);
  for (const [x, z, w] of [[-2.3, 2.3, 1.0], [2.3, 2.3, 1.0], [PQX, 0.05, 0.4]] as V[]) {
    const l = new THREE.RectAreaLight('#fff4e6', 7, w, w);
    l.position.set(x, HW - 0.005, z);
    l.rotation.x = -Math.PI / 2;
    ctx.scene.add(l);
  }
  for (const f of [JAN_E, JAN_D]) {
    const l = new THREE.RectAreaLight('#eef4ff', 3, f.x1 - f.x0, f.y1 - f.y0);
    l.position.set((f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2, ZF + TW + 0.12);
    l.rotation.y = Math.PI; // aponta para dentro (−z)
    ctx.scene.add(l);
  }

  // ---------- o quarto de 8 m² (já montado) ----------
  await montarQuarto(ctx, {pos: [Q.x, 0, Q.z], montado: true, porta: true, sol: false});
}

// ---------- planos (um por trecho da narraçêo) ----------
const planos: Plano[] = [
  pl(0, [[-10, 7.5, 14], [-6, 7, 15.5], [-2, 6.5, 16]], [[0, 1.5, 0], [0, 1.5, 0.3], [0, 1.6, 0.5]], 60),
  pl(1, [[3.8, 1.7, 11], [-1.6, 1.7, 11]], [[0.4, 2.0, 4], [0.0, 2.0, 4]], 62),
  pl(2, [[0.3, 0.55, 12.5], [0.3, 0.9, 8.5]], [[0.3, 1.2, 4], [0.3, 1.3, 4]], 66),
  pl(3, [[0.3, 1.6, 7.0], [0.3, 1.6, 5.2], [0.3, 1.6, 3.5]], [[0.3, 1.5, 3.5], [0.3, 1.45, 2.0], [0.3, 1.4, 0.5]], 70),
  pl(4, [[-3.0, 1.9, 3.75], [-1.9, 1.9, 3.75]], [[2.5, 0.9, 1.2], [2.8, 0.9, 1.0]], 80),
  pl(5, [[-0.6, 1.35, 3.45], [-1.0, 1.25, 3.05]], [[-2.6, 0.55, 1.5], [-2.5, 0.6, 1.45]], 70),
  pl(6, [[0.0, 1.8, 0.95], [0.3, 1.8, 1.4]], [[3.6, 1.0, 2.6], [3.6, 1.0, 2.3]], 75),
  pl(7, [[PQX, 1.65, 2.4], [PQX, 1.65, 0.9], [PQX, 1.65, -0.3], [PQX, 1.7, -1.05]], [[PQX, 1.4, 0], [PQX, 1.35, -1.5], [PQX + 0.1, 1.1, -3.0], [2.1, 0.9, -2.6]], 72),
  pl(8, [[3.15, 2.4, 0.95], [3.0, 2.4, 1.5]], [[-2.0, 0.6, 3.0], [-2.4, 0.6, 2.6]], 80),
  pl(9, [[7.5, 2.4, -10], [3.5, 2.6, -11]], [[1.5, 1.6, -3.6], [1.0, 1.6, -3.6]], 60),
  pl(10, [[2, 3.2, 12], [5, 8, 19]], [[0, 1.6, 1], [0, 1.6, 0]], 60),
];
T_PORTA = planos[3].ini * 30 / FPS + 6;
T_FECHA = planos[4].ini * 30 / FPS; // fecha no corte, depois que a câmera entrou
const internos = new Set([4, 5, 6, 7, 8]);
const planoDe = (f: number) => Math.max(0, planos.findIndex((p) => f >= p.ini && f < p.fim));

export const Casa90 = criarComp({
  hdri: 'kloofendal_48d_partly_cloudy_puresky',
  exposicao: 1.0,
  montar: montarCasa,
  camera: (f, cam) => cameraPorPlanos(planos, f, cam),
  animFrame: (f) => (f * 30) / FPS,
  expo: (f) => {
    const i = planoDe(f);
    if (i === 3) return interpolate(f, [planos[3].ini, planos[3].fim], [1.0, 1.6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
    return internos.has(i) ? 1.6 : 1.0;
  },
  legenda: criarLegenda(tc.palavras, ['casa', 'inteira', 'térrea', 'telhado', 'madeira', 'gramado', 'pedra', 'janelas', 'porta', 'entra', 'sala', 'cozinha', 'maior', 'sofá', 'tapete', 'ilha', 'refeiçêo', 'quarto', 'código', 'luz', 'nada', 'geometria', 'material', 'pequena', 'vida'], FPS),
});
