#!/bin/bash
# render completo do teste B (path tracing) — 1 aba (uma GPU), teto de memória
# progresso em tempo real: grep -a "Rendered" out/render.log | tail -1
cd "$(dirname "$0")"
SPP=${SPP:-64}; BOUNCES=${BOUNCES:-4}; OUT=${OUT:-out/quarto-pt-v2.mp4}
s=$(date +%s)
systemd-run --user --scope -q -p MemoryMax=24G -p MemorySwapMax=0 \
  timeout 5400 npx remotion render src/index.ts QuartoPT "$OUT" \
  --gl=angle --concurrency=1 --props="{\"spp\":$SPP,\"bounces\":$BOUNCES}" --timeout=900000 --crf=16
rc=$?
echo "RENDER_FIM rc=$rc tempo=$(( $(date +%s)-s ))s"
[ $rc -ne 0 ] && exit 1
# redutor de ruído (path tracing com poucas amostras deixa grêo nas sombras)
ffmpeg -v error -y -i "$OUT" -vf "nlmeans=s=3:p=7:r=15" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -movflags +faststart "${OUT%.mp4}-dn.mp4"
echo "DENOISE_FIM rc=$? tempo=$(( $(date +%s)-s ))s"
