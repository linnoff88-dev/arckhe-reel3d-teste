# reel3d — video 3D animado con código

[![reel3d](https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/)](https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/es/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## Qué es

reel3d es un proyecto que hace videos cortos en 3D (formato 9:16, de celular) escribiendo la escena en código, sin usar un generador de video por inteligencia artificial. Cada mueble es una pieza con medida real, que entra animada a su lugar; la luz se calcula por *path tracing* (simulación de cómo la luz golpea y rebota en las superficies) en la tarjeta de video. Sirve para quien quiere mostrar ambientes, productos o ideas con control total de la cámara y del tiempo. Para ejecutarlo, necesitas Node.js, una tarjeta de video y paciencia: cada cuadro tarda algunos segundos.

## 📖 Guía de uso

Guía completa (landing + paso a paso + los dos videos): **https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/es/**

## Videos

| Composición | Duración | Render (NVIDIA GB10) |
|---|---|---|
| `Quarto60` — cuarto de 8 m² | 64 s | 3 h 44 |
| `Casa90` — casa de una planta, de afuera hacia adentro | 87 s | 5 h 26 |

## Ejecutar

```bash
npm install
node baixa-assets.mjs public/ph          # texturas, HDRIs y modelos CC0 de Poly Haven (217 MB)
npx remotion still src/index.ts Quarto60 out/teste.jpg --frame=300 --gl=angle --props='{"spp":16,"debug":true}'
bash produz.sh Quarto60 "quarto 60 s"    # render → filtro de ruido → narración → MP4
```

- `src/engine.tsx`: motor común (materiales PBR, cajas a escala real, modelos, cámara por planos, path tracing por cuadro, subtítulo).
- `src/Quarto60.tsx`, `src/Casa90.tsx`: las dos composiciones.
- `narr/`: guion (una frase por línea), generación de la voz (`gera.sh`) y tiempos (`monta_audio.py` → `tempos.json`).
- `NOTAS.md`: mediciones y trampas (tiempo por cuadro, `--gl=angle`, `delayRender`).

## Créditos y licencia

Texturas, HDRIs y modelos: [Poly Haven](https://polyhaven.com), CC0. Código: MIT.

Hecho en [ARCKHÉ AI](https://linnoff88-dev.github.io/arckhe-ai/).
