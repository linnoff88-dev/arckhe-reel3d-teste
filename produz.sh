#!/bin/bash
# Render completo → denoise → narração → cópia ≤44 MB → bot v3. Uso: bash produz.sh Quarto60|Casa90 "<legenda>"
cd "$(dirname "$0")"
COMP=$1; CAP=$2; NOME=$([ "$COMP" = Quarto60 ] && echo quarto || echo casa)
OUT=out/$NOME-v1.mp4; DN=out/$NOME-v1-dn.mp4; FIN=out/$NOME-v1-final.mp4; BOT=out/$NOME-v1-bot.mp4
s=$(date +%s)
echo "$(date '+%F %T') INICIO $COMP"
systemd-run --user --scope -q -p MemoryMax=24G -p MemorySwapMax=0 \
  timeout 21600 npx remotion render src/index.ts $COMP "$OUT" --gl=angle --concurrency=1 --props='{"spp":64,"bounces":4}' --timeout=900000 --crf=16
rc=$?; echo "RENDER_FIM rc=$rc tempo=$(( $(date +%s)-s ))s"; [ $rc -ne 0 ] && exit 1
ffmpeg -v error -y -i "$OUT" -vf "nlmeans=s=3:p=7:r=15" -c:v libx264 -crf 17 -preset slow -pix_fmt yuv420p -an "$DN" || exit 1
ffmpeg -v error -y -i "$DN" -i narr/$NOME.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$FIN" || exit 1
echo "FINAL_OK tempo=$(( $(date +%s)-s ))s"
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$FIN"); br=$(python3 -c "print(int(44*8*1024/$d - 200))")
P=out/pass-$NOME
ffmpeg -v error -y -i "$FIN" -c:v libx264 -b:v ${br}k -preset slow -passlogfile $P -pass 1 -an -f null /dev/null && \
ffmpeg -v error -y -i "$FIN" -c:v libx264 -b:v ${br}k -preset slow -passlogfile $P -pass 2 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart "$BOT" || exit 1
ls -la "$BOT"
cd ~/projetos/refazvideo && node ferramentas/enviar_bot_v3.mjs "$OLDPWD/$BOT" "$CAP"
echo "$(date '+%F %T') FIM rc=$?"
