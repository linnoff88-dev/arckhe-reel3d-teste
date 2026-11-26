// Quarto de 8 m², ~60 s, 9:16: montagem no 1º trecho e depois um ângulo por trecho da narraçêo (voz nei).
// Tempos vêm de narr/tempos.json (gerado por narr/monta_audio.py a partir da transcriçêo).
import * as THREE from 'three';
import {cameraPorPlanos, criarComp, criarLegenda, Palavra, Plano} from './engine';
import {FIM_MONTAGEM, montarQuarto} from './quartoMoveis';
import tempos from '../narr/tempos.json';

export const FPS = 24;
const tq = (tempos as any).quarto as {linhas: {ini: number; fim: number}[]; palavras: Palavra[]; total: number};
export const DUR_QUARTO = Math.ceil(tq.total * FPS);
const ini = (i: number) => Math.round((i === 0 ? 0 : tq.linhas[i].ini - 0.15) * FPS);
const fim = (i: number) => (i + 1 < tq.linhas.length ? ini(i + 1) : DUR_QUARTO + 1);
type V = [number, number, number];
const pl = (i: number, pos: V[], alvo: V[], fov = 70): Plano => ({ini: ini(i), fim: fim(i), pos, alvo, fov});

const planos: Plano[] = [
  // 0 · montagem (a câmera do teste B)
  pl(0, [[0.95, 2.25, 1.42], [0.45, 2.1, 1.45], [-0.05, 1.9, 1.4], [-0.1, 1.9, 1.38]], [[-0.55, 0.6, -0.6], [-0.35, 0.65, -0.7], [0.15, 0.7, -0.55], [0.45, 0.65, -0.35]], 74),
  // 1 · guarda-roupa que vira parede
  pl(1, [[1.05, 1.95, -1.05], [0.85, 1.85, -0.9]], [[-1.0, 1.05, 1.0], [-1.0, 1.0, 0.85]], 70),
  // 2 · mesa na janela (push in)
  pl(2, [[0.05, 1.65, 0.75], [0.0, 1.45, 0.15]], [[0.0, 0.95, -1.5], [0.05, 0.95, -1.5]], 68),
  // 3 · armários baixos + prateleiras (travelling lateral)
  pl(3, [[0.15, 1.35, 0.45], [0.15, 1.3, -0.35]], [[-1.3, 1.05, 0.05], [-1.3, 1.1, -0.6]], 66),
  // 4 · cama elevada, contra-plongée
  pl(4, [[-0.6, 1.15, -0.35], [-0.55, 1.05, -0.1]], [[0.8, 0.5, 0.55], [0.8, 0.55, 0.75]], 72),
  // 5 · gavetas-degrau
  pl(5, [[-0.3, 1.0, 0.1], [-0.2, 0.85, 0.3]], [[0.2, 0.3, 1.15], [0.2, 0.3, 1.15]], 62),
  // 6 · nicho na cabeceira com luz
  pl(6, [[0.05, 1.55, 1.3], [0.35, 1.45, 0.75]], [[0.95, 1.35, -0.4], [1.0, 1.35, -0.4]], 62),
  // 7 · vista de cima: circulaçêo livre
  pl(7, [[0.0, 2.45, 1.25], [-0.15, 2.45, 1.05]], [[-0.1, 0.0, -0.45], [0.15, 0.0, -0.55]], 82),
  // 8 · fecho: plano geral do canto, pull back
  pl(8, [[0.0, 1.5, -1.15], [0.0, 1.9, -1.35]], [[0.0, 1.0, 1.2], [0.0, 0.95, 1.2]], 76),
];

const fimMontagem = planos[0].fim - Math.round(0.4 * FPS);
export const Quarto60 = criarComp({
  hdri: 'kloofendal_48d_partly_cloudy_puresky',
  exposicao: 1.7,
  montar: async (ctx) => { await montarQuarto(ctx); },
  camera: (f, cam: THREE.PerspectiveCamera) => cameraPorPlanos(planos, f, cam),
  animFrame: (f) => Math.min(FIM_MONTAGEM + 10, (f / fimMontagem) * FIM_MONTAGEM),
  legenda: criarLegenda(tq.palavras, ['oito', 'metros', 'quadrados', 'guarda-roupa', 'parede', 'mesa', 'janela', 'armários', 'bancada', 'prateleiras', 'cama', 'sobe', 'aço', 'gavetas', 'degraus', 'nicho', 'luz', 'livre', 'centímetro', 'funçêo', 'pequeno'], FPS),
});
