# reel3d â€” vÃ­deo 3D animado com cÃ³digo

[![reel3d](guia/assets/banner.jpg)](https://inematds.github.io/reel3d-teste/guia/)

**ðŸ‡§ðŸ‡· [PortuguÃªs](README.md) Â· ðŸ‡ºðŸ‡¸ [English](README.en.md) Â· ðŸ‡ªðŸ‡¸ [EspaÃ±ol](README.es.md)**

## O que Ã©

O reel3d Ã© um projeto que faz vÃ­deos curtos em 3D (formato 9:16, de celular) escrevendo a cena em cÃ³digo, sem usar gerador de vÃ­deo por inteligÃªncia artificial. Cada mÃ³vel Ã© uma peÃ§a com medida real, que entra animada no lugar; a luz Ã© calculada por *path tracing* (simulaÃ§Ã£o de como a luz bate e rebate nas superfÃ­cies) na placa de vÃ­deo. Serve para quem quer mostrar ambientes, produtos ou ideias com controle total de cÃ¢mera e de tempo. Para rodar, vocÃª precisa de Node.js, de uma placa de vÃ­deo e de paciÃªncia: cada quadro leva alguns segundos.

## ðŸ“– Guia de uso

Guia completo (landing + passo a passo + os dois vÃ­deos): **https://inematds.github.io/reel3d-teste/guia/**

## VÃ­deos

| ComposiÃ§Ã£o | DuraÃ§Ã£o | Render (NVIDIA GB10) |
|---|---|---|
| `Quarto60` â€” quarto de 8 mÂ² | 64 s | 3 h 44 |
| `Casa90` â€” casa tÃ©rrea, de fora para dentro | 87 s | 5 h 26 |

## Rodar

```bash
npm install
node baixa-assets.mjs public/ph          # texturas, HDRIs e modelos CC0 do Poly Haven (217 MB)
npx remotion still src/index.ts Quarto60 out/teste.jpg --frame=300 --gl=angle --props='{"spp":16,"debug":true}'
bash produz.sh Quarto60 "quarto 60 s"    # render â†’ filtro de ruÃ­do â†’ narraÃ§Ã£o â†’ MP4
```

- `src/engine.tsx`: motor comum (materiais PBR, caixas em escala real, modelos, cÃ¢mera por planos, path tracing por quadro, legenda).
- `src/Quarto60.tsx`, `src/Casa90.tsx`: as duas composiÃ§Ãµes.
- `narr/`: roteiro (uma frase por linha), geraÃ§Ã£o da voz (`gera.sh`) e tempos (`monta_audio.py` â†’ `tempos.json`).
- `NOTAS.md`: mediÃ§Ãµes e armadilhas (tempo por quadro, `--gl=angle`, `delayRender`).

## CrÃ©ditos e licenÃ§a

Texturas, HDRIs e modelos: [Poly Haven](https://polyhaven.com), CC0. CÃ³digo: MIT.

Feito no [INEMA.CLUB](https://inema.club).

---

Projeto adaptado da comunidade INEMA TDS - Marca Arckhe