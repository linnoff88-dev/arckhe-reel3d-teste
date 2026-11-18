#!/bin/bash
cd "$(dirname "$0")"
bash produz.sh Quarto60 "Quarto de 8 m² completo, ~64 s, vários ângulos, narração com a voz do Nei. 3D em código (Remotion + path tracing na GPU), sem vídeo de IA." > out/produz-quarto.log 2>&1
bash produz.sh Casa90 "Casa térrea de fora para dentro, ~87 s: fachada, porta, sala + cozinha, corredor e o quarto. 3D em código (path tracing na GPU), narração com a voz do Nei." > out/produz-casa.log 2>&1
