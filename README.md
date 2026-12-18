# reel3d — vídeo 3D animado com código

[![reel3d](capa/capa.png)](https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## O que é

O reel3d é um projeto que faz vídeos curtos em 3D (formato 9:16, de celular) escrevendo a cena em código, sem usar gerador de vídeo por inteligência artificial. Cada móvel é uma peça com medida real, que entra animada no lugar; a luz é calculada por *path tracing* (simulação de como a luz bate e rebate nas superfícies) na placa de vídeo. Serve para quem quer mostrar ambientes, produtos ou ideias com controle total de câmera e de tempo. Para rodar, você precisa de Node.js, de uma placa de vídeo e de paciência: cada quadro leva alguns segundos.

## 📖 Guia de uso

Guia completo (landing + passo a passo + os dois vídeos): **https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/**

## Vídeos

| Composição | Duração | Render (NVIDIA GB10) |
|---|---|---|
| `Quarto60` — quarto de 8 m² | 64 s | 3 h 44 |
| `Casa90` — casa térrea, de fora para dentro | 87 s | 5 h 26 |

## Rodar

```bash
npm install
node baixa-assets.mjs public/ph          # texturas, HDRIs e modelos CC0 do Poly Haven (217 MB)
npx remotion still src/index.ts Quarto60 out/teste.jpg --frame=300 --gl=angle --props='{"spp":16,"debug":true}'
bash produz.sh Quarto60 "quarto 60 s"    # render → filtro de ruído → narração → MP4
```

- `src/engine.tsx`: motor comum (materiais PBR, caixas em escala real, modelos, câmera por planos, path tracing por quadro, legenda).
- `src/Quarto60.tsx`, `src/Casa90.tsx`: as duas composições.
- `narr/`: roteiro (uma frase por linha), geração da voz (`gera.sh`) e tempos (`monta_audio.py` → `tempos.json`).
- `NOTAS.md`: medições e armadilhas (tempo por quadro, `--gl=angle`, `delayRender`).

## Créditos e licença

Texturas, HDRIs e modelos: [Poly Haven](https://polyhaven.com), CC0. Código: MIT.

Feito no [ARCKHÉ AI](https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/).
