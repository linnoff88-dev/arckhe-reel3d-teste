ï»¿# reel3d ê¢â¬â vêÂ­deo 3D animado com cêÂ³digo

[![reel3d](guia/assets/banner.jpg)](https://inematds.github.io/reel3d-teste/guia/)

**ê°Å¸â¡Â§ê°Å¸â¡Â· [PortuguêÂªs](README.md) êÂ· ê°Å¸â¡Âºê°Å¸â¡Â¸ [English](README.en.md) êÂ· ê°Å¸â¡Âªê°Å¸â¡Â¸ [EspaêÂ±ol](README.es.md)**

## O que êÂ©

O reel3d êÂ© um projeto que faz vêÂ­deos curtos em 3D (formato 9:16, de celular) escrevendo a cena em cêÂ³digo, sem usar gerador de vêÂ­deo por inteligêÂªncia artificial. Cada mêÂ³vel êÂ© uma peêÂ§a com medida real, que entra animada no lugar; a luz êÂ© calculada por *path tracing* (simulaêÂ§êÂ£o de como a luz bate e rebate nas superfêÂ­cies) na placa de vêÂ­deo. Serve para quem quer mostrar ambientes, produtos ou ideias com controle total de cêÂ¢mera e de tempo. Para rodar, vocêÂª precisa de Node.js, de uma placa de vêÂ­deo e de paciêÂªncia: cada quadro leva alguns segundos.

## ê°Å¸ââ Guia de uso

Guia completo (landing + passo a passo + os dois vêÂ­deos): **https://inematds.github.io/reel3d-teste/guia/**

## VêÂ­deos

| ComposiêÂ§êÂ£o | DuraêÂ§êÂ£o | Render (NVIDIA GB10) |
|---|---|---|
| `Quarto60` ê¢â¬â quarto de 8 mêÂ² | 64 s | 3 h 44 |
| `Casa90` ê¢â¬â casa têÂ©rrea, de fora para dentro | 87 s | 5 h 26 |

## Rodar

```bash
npm install
node baixa-assets.mjs public/ph          # texturas, HDRIs e modelos CC0 do Poly Haven (217 MB)
npx remotion still src/index.ts Quarto60 out/teste.jpg --frame=300 --gl=angle --props='{"spp":16,"debug":true}'
bash produz.sh Quarto60 "quarto 60 s"    # render ê¢â â filtro de ruêÂ­do ê¢â â narraêÂ§êÂ£o ê¢â â MP4
```

- `src/engine.tsx`: motor comum (materiais PBR, caixas em escala real, modelos, cêÂ¢mera por planos, path tracing por quadro, legenda).
- `src/Quarto60.tsx`, `src/Casa90.tsx`: as duas composiêÂ§êÂµes.
- `narr/`: roteiro (uma frase por linha), geraêÂ§êÂ£o da voz (`gera.sh`) e tempos (`monta_audio.py` ê¢â â `tempos.json`).
- `NOTAS.md`: mediêÂ§êÂµes e armadilhas (tempo por quadro, `--gl=angle`, `delayRender`).

## CrêÂ©ditos e licenêÂ§a

Texturas, HDRIs e modelos: [Poly Haven](https://polyhaven.com), CC0. CêÂ³digo: MIT.

Feito no [INEMA.CLUB](https://inema.club).

---

Projeto  - ARCKHÉe