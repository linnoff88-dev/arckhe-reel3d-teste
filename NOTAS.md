# reel3d-teste — opção B (3D por código, sem vídeo de IA)

Teste de 14/10/2026: quarto de 8 m² montado peça por peça, 9:16, 10 s.

## Como roda
- Remotion 4.0.434 + three 0.186.1 + three-gpu-pathtracer 0.0.27 (WebGLPathTracer; o WebGPU não roda no headless).
- `src/QuartoPT.tsx`: three puro (sem R3F). Por quadro: anima as peças → reconstrói o BVH se algo mudou → acumula `spp` amostras → captura.
- Quadro solto: `npx remotion still src/index.ts QuartoPT out/x.jpg --frame=150 --gl=angle --props='{"spp":256,"debug":true}'`
- Vídeo: `./render.sh` (1 aba, MemoryMax 24G).
- Props: `spp`, `bounces`, `legenda`, `debug` (escreve tempos na imagem), `hdri`, `envRot`.

## Medido
- `--gl=angle` = NVIDIA GB10 via Vulkan (GPU de verdade). `--gl=swangle` = SwiftShader (CPU). `--gl=egl` não cria contexto.
- ERRADO no começo: "256 spp ~0,3 s" era só a CPU enfileirando. Tempo real de GPU (medido no toDataURL): 256 spp + 6 bounces = ~27 s/quadro; 64 spp + 4 bounces = ~5 s/quadro a 1080×1920 (~0,08–0,1 s por amostra).
- 64 spp deixa grão nas sombras → `render.sh` passa `nlmeans` no fim.
- Progresso: `grep -a "Rendered" out/render.log | tail -1`.

## Armadilhas
- `delayRender` dentro do `useLayoutEffect` chega tarde: o Remotion captura antes. Criar o handle no render (`useMemo` por quadro).
- `console.log` do navegador não aparece no terminal: escrever o diagnóstico na imagem (`debug`).
- A compilação do shader é assíncrona: laço por `pt.samples < SPP`, não por N chamadas (senão sai 0 amostras = tela preta).
- Texturas de tecido do Poly Haven trazem cor (linho azul, veludo bordô): usar só normal + rough e definir a cor.
- HDRIs do Poly Haven são de rua/chão: na janela parece térreo. O céu puro (`kloofendal_48d_partly_cloudy_puresky`) dá a sensação de andar alto.

## Assets (CC0, Poly Haven, baixados do CDN em public/ph)
Texturas: laminate_floor_02, oak_veneer_01, white_plaster_02, rough_linen, velour_velvet, cotton_jersey.
Modelos: throw_pillows_01, potted_plant_02, desk_lamp_arm_01, book_encyclopedia_set_01, alarm_clock_01, ceramic_vase_01, SchoolChair_01.
