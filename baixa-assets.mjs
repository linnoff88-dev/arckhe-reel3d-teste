// Baixa os arquivos CC0 do Poly Haven (CDN público) usados pelo Quarto60 e pelo Casa90 em public/ph.
// Uso: node baixa-assets.mjs [public/ph]      (pula o que já existe)
//      node baixa-assets.mjs public/ph --conferir   (só compara tamanhos por HEAD, não baixa)
import {mkdirSync, writeFileSync, existsSync, statSync, readFileSync} from 'node:fs';
import {dirname} from 'node:path';

const P = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'public/ph';
const CONFERIR = process.argv.includes('--conferir');
const B = 'https://dl.polyhaven.org/file/ph-assets/';

// texturas: [nome, resolução]
const TEX = [
  ['laminate_floor_02', '2k'], ['oak_veneer_01', '2k'], ['white_plaster_02', '2k'],
  ['rough_linen', '2k'], ['velour_velvet', '2k'], ['cotton_jersey', '2k'],
  ['sparse_grass', '1k'], ['cobblestone_floor_01', '1k'], ['clay_roof_tiles_02', '1k'],
  ['marble_01', '1k'], ['herringbone_parquet', '1k'],
];
const HDRI = [
  ['modern_buildings_2', '2k'], ['canary_wharf', '2k'], ['rooftop_day', '2k'],
  ['kloofendal_48d_partly_cloudy_puresky', '2k'], ['shanghai_bund', '2k'],
];
const MODELOS = [
  'throw_pillows_01', 'potted_plant_02', 'desk_lamp_arm_01', 'book_encyclopedia_set_01', 'alarm_clock_01',
  'ceramic_vase_01', 'GreenChair_01', 'SchoolChair_01', 'sofa_03', 'coffee_table_round_01', 'potted_plant_04',
  'bar_chair_round_01', 'shrub_01', 'tree_small_02', 'fancy_picture_frame_01',
];

const lista = [];
for (const [t, r] of TEX) for (const m of ['diff', 'nor_gl', 'rough'])
  lista.push([`Textures/jpg/${r}/${t}/${t}_${m}_${r}.jpg`, `${P}/tex/${t}_${m}.jpg`]);
for (const [h, r] of HDRI) lista.push([`HDRIs/hdr/${r}/${h}_${r}.hdr`, `${P}/hdri/${h}.hdr`]);

const get = async (u) => {
  const r = await fetch(B + u);
  if (!r.ok) throw new Error(r.status + ' ' + u);
  return Buffer.from(await r.arrayBuffer());
};
const salva = async (u, f) => {
  if (existsSync(f)) return;
  mkdirSync(dirname(f), {recursive: true});
  writeFileSync(f, await get(u));
};
const tamanho = async (u) => {
  const r = await fetch(B + u, {method: 'HEAD'});
  return r.ok ? Number(r.headers.get('content-length')) : 'HTTP ' + r.status;
};

for (const m of MODELOS) {
  const d = `${P}/models/${m}`, gf = `${d}/${m}_1k.gltf`;
  lista.push([`Models/gltf/1k/${m}/${m}_1k.gltf`, gf]);
  if (!CONFERIR) await salva(`Models/gltf/1k/${m}/${m}_1k.gltf`, gf);
  if (!existsSync(gf)) continue;
  const uris = [...readFileSync(gf, 'utf8').matchAll(/"uri"\s*:\s*"([^"]+)"/g)].map((x) => x[1]).filter((u) => !u.startsWith('data:') && !u.includes('..'));
  for (const u of uris) {
    const src = u.startsWith('textures/') ? `Models/jpg/1k/${m}/${u.split('/').pop()}` : `Models/gltf/1k/${m}/${u}`;
    lista.push([src, `${d}/${u}`]);
  }
}

let erros = 0;
for (const [u, f] of lista) {
  if (CONFERIR) {
    const remoto = await tamanho(u), local = existsSync(f) ? statSync(f).size : 'ausente';
    if (remoto !== local) { erros++; console.log('DIFERENTE', f, 'local', local, 'remoto', remoto); }
  } else {
    try { await salva(u, f); } catch (e) { erros++; console.log('FALHOU', e.message); }
  }
}
console.log(CONFERIR ? `conferidos ${lista.length}, diferentes ${erros}` : `arquivos ${lista.length}, falhas ${erros}`);
process.exit(erros ? 1 : 0);
