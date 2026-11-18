// O quarto de 8 m² do teste B (mesma geometria e mesmas molas), num grupo reaproveitável.
// Usado pelo Quarto60 (montagem animada) e pela Casa90 (já montado, com porta na parede do fundo).
import {interpolate} from 'remotion';
import * as THREE from 'three';
import {Anim, box, Ctx, grp, modelo, sp} from './engine';

export const W = 2.6, D = 3.1, H = 2.6;
export const X0 = -W / 2, X1 = W / 2, Z0 = -D / 2, Z1 = D / 2;
export const T = {wardrobe: 24, cab: 66, shelf: 100, books: 120, desk: 138, deskItems: 158, frame: 176, panels: 204, mattress: 224, pillow: 236, head: 244, steps: 256, lamp: 266};
export const FIM_MONTAGEM = 290;
export const PORTA = {x: -0.2, w: 0.85, h: 2.1};

export async function montarQuarto(ctx: Ctx, opt: {pos?: [number, number, number]; montado?: boolean; porta?: boolean; sol?: boolean; teto?: boolean} = {}) {
  const {M} = ctx;
  const G = new THREE.Group();
  if (opt.pos) G.position.set(...opt.pos);
  ctx.scene.add(G);
  const add = (o: THREE.Object3D, anim?: Anim) => {
    G.add(o);
    if (anim) ctx.anims.push(opt.montado ? () => anim(10000) : anim);
    return o;
  };

  // ---------- casca ----------
  const wx0 = -0.85, wx1 = 0.85, wy0 = 0.95, wy1 = 2.25, t = 0.12;
  add(box([W, 0.04, D], [0, -0.02, 0], M.floor, 0.001, 2.2));
  if (opt.teto !== false) add(box([W + 0.3, 0.1, D + 0.3], [0, H + 0.05, 0], M.plaster, 0.001, 2));
  add(box([wx0 - X0, H, t], [(X0 + wx0) / 2, H / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([X1 - wx1, H, t], [(wx1 + X1) / 2, H / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([wx1 - wx0, wy0, t], [0, wy0 / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([wx1 - wx0, H - wy1, t], [0, (wy1 + H) / 2, Z0 - t / 2], M.plaster, 0.001, 2));
  add(box([t, H, D + 0.3], [X0 - t / 2, H / 2, 0], M.plaster, 0.001, 2));
  add(box([t, H, D + 0.3], [X1 + t / 2, H / 2, 0], M.plaster, 0.001, 2));
  if (opt.porta) {
    const a = -(W + 0.3) / 2, b = (W + 0.3) / 2, p0 = PORTA.x - PORTA.w / 2, p1 = PORTA.x + PORTA.w / 2;
    add(box([p0 - a, H, t], [(a + p0) / 2, H / 2, Z1 + t / 2], M.plaster, 0.001, 2));
    add(box([b - p1, H, t], [(p1 + b) / 2, H / 2, Z1 + t / 2], M.plaster, 0.001, 2));
    add(box([PORTA.w, H - PORTA.h, t], [PORTA.x, (PORTA.h + H) / 2, Z1 + t / 2], M.plaster, 0.001, 2));
    // batente
    add(box([0.03, PORTA.h, t + 0.02], [p0 + 0.015, PORTA.h / 2, Z1 + t / 2], M.frameM, 0.004));
    add(box([0.03, PORTA.h, t + 0.02], [p1 - 0.015, PORTA.h / 2, Z1 + t / 2], M.frameM, 0.004));
    add(box([PORTA.w, 0.03, t + 0.02], [PORTA.x, PORTA.h - 0.015, Z1 + t / 2], M.frameM, 0.004));
  } else {
    add(box([W + 0.3, H, t], [0, H / 2, Z1 + t / 2], M.plaster, 0.001, 2));
  }
  add(box([wx1 - wx0 + 0.06, 0.035, 0.2], [0, wy0 + 0.0175, Z0 - 0.06], M.frameM, 0.004));
  add(box([wx1 - wx0, 0.04, 0.06], [0, wy1 - 0.02, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.04, wy1 - wy0, 0.06], [0, (wy0 + wy1) / 2, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.04, wy1 - wy0, 0.06], [wx0 + 0.02, (wy0 + wy1) / 2, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.04, wy1 - wy0, 0.06], [wx1 - 0.02, (wy0 + wy1) / 2, Z0 - 0.06], M.frameM, 0.004));
  add(box([0.012, 0.08, D], [X0 + 0.006, 0.04, 0], M.white, 0.002));
  add(box([0.012, 0.08, D], [X1 - 0.006, 0.04, 0], M.white, 0.002));
  if (opt.porta) {
    const p0 = PORTA.x - PORTA.w / 2, p1 = PORTA.x + PORTA.w / 2;
    add(box([p0 - X0, 0.08, 0.012], [(X0 + p0) / 2, 0.04, Z1 - 0.006], M.white, 0.002));
    add(box([X1 - p1, 0.08, 0.012], [(p1 + X1) / 2, 0.04, Z1 - 0.006], M.white, 0.002));
  } else add(box([W, 0.08, 0.012], [0, 0.04, Z1 - 0.006], M.white, 0.002));

  // ---------- luzes ----------
  if (opt.sol !== false) {
    const sun = new THREE.DirectionalLight('#fff1dc', 5);
    sun.position.set(1.2, 3.6, -5.5);
    sun.target.position.set(-0.2, 0, 0.6);
    G.add(sun, sun.target);
  }
  const portal = new THREE.RectAreaLight('#eef4ff', 6, wx1 - wx0, wy1 - wy0);
  portal.position.set(0, (wy0 + wy1) / 2, Z0 - 0.13);
  portal.lookAt(new THREE.Vector3(0, (wy0 + wy1) / 2, 2).add(G.position));
  G.add(portal);
  const teto = new THREE.RectAreaLight('#fff4e6', 5, 0.6, 0.6);
  teto.position.set(0, H - 0.005, 0.2);
  teto.rotation.x = -Math.PI / 2;
  G.add(teto);

  const drop = (g: THREE.Object3D, start: number, h: number, damping = 10) => (f: number) => {
    const k = sp(f, start, damping);
    g.visible = k > 0.001;
    g.position.y = (1 - k) * h;
  };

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
    const head = grp(
      ...[0, 1, 2].map((i) => box([(bx1 - bx0) / 3 - 0.008, 0.62, 0.09], [bx0 + ((i + 0.5) * (bx1 - bx0)) / 3, 1.0, bz0 - 0.05], M.velvet, 0.035, 0.5)),
      box([bx1 - bx0, 0.2, 0.16], [cx, 1.4, bz0 - 0.08], M.oak, 0.006, 1),
    );
    add(head, drop(head, T.head, 1.6));
  }
  [0, 1].forEach((i) => {
    const d = i === 0 ? 0.34 : 0.17, y0 = i === 0 ? 0 : 0.3;
    const g = grp(
      box([d, 0.28, 0.6], [bx0 - d / 2, y0 + 0.14, bz1 - 0.42], M.oak, 0.006, 1, true),
      box([0.006, 0.018, 0.22], [bx0 - d - 0.003, y0 + 0.21, bz1 - 0.42], M.dark, 0.003),
    );
    add(g, (f) => { const k = sp(f, T.steps + i * 7, 13); g.visible = k > 0.001; g.position.x = (1 - k) * d; });
  });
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
  return G;
}
