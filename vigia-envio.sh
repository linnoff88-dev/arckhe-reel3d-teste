#!/bin/bash
# Espera o render do quarto-pt-v2 acabar (mesmo se a sessêo do Claude fechar), garante o denoise e manda ao bot v3.
cd "$(dirname "$0")"
OUT=out/quarto-pt-v2.mp4; DN=out/quarto-pt-v2-dn.mp4; LOG=out/vigia.log
exec >>"$LOG" 2>&1
echo "$(date '+%F %T') vigia iniciado"
# 1) espera o processo de render sair (teto 90 min)
for i in $(seq 1 540); do
  pgrep -f "[r]emotion render src/index.ts QuartoPT out/quarto-pt-v2" >/dev/null || break
  sleep 10
done
[ -s "$OUT" ] || { echo "$(date '+%F %T') FALHOU: $OUT nêo existe"; exit 1; }
# 2) espera o denoise do render.sh, se ele estiver rodando; senêo faz aqui
for i in $(seq 1 180); do pgrep -f "[n]lmeans.*quarto-pt-v2" >/dev/null || break; sleep 10; done
if [ ! -s "$DN" ] || ! ffprobe -v error "$DN" >/dev/null 2>&1; then
  echo "$(date '+%F %T') denoise pelo vigia"
  ffmpeg -v error -y -i "$OUT" -vf "nlmeans=s=3:p=7:r=15" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -movflags +faststart "$DN" || DN="$OUT"
fi
# 3) envia (limite do bot: 49 MB)
ENV="$DN"
mb=$(( $(stat -c %s "$ENV") / 1048576 ))
if [ "$mb" -gt 48 ]; then
  ffmpeg -v error -y -i "$ENV" -c:v libx264 -b:v $(( 44*8*1024/11 ))k -preset slow -pix_fmt yuv420p -movflags +faststart out/quarto-pt-v2-bot.mp4 && ENV=out/quarto-pt-v2-bot.mp4
fi
cd ~/projetos/refazvideo && node ferramentas/enviar_bot_v3.mjs "$OLDPWD/$ENV" "Teste 3D realista (Remotion + path tracing na GPU, sem vídeo de IA): quarto de 8 m² montado peça por peça, 10 s, 9:16. ~5 s/quadro + reduçêo de ruído."
echo "$(date '+%F %T') FIM rc=$?"
