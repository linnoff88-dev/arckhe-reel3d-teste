#!/bin/bash
# gera um wav por linha (voz nei, chatterbox 0.6/0.6)
cd "$(dirname "$0")"
for nome in quarto casa; do
  i=0
  while IFS= read -r linha; do
    i=$((i+1)); d=$nome/$(printf %02d $i)
    [ -s $d/ok ] && continue
    mkdir -p $d
    (cd ~/projetos/ARCKHÉvox && python3 tts_direct.py --text "... $linha" --lang pt --engine chatterbox --ref ~/projetos/timesmkt3/media/voice-refs/nei.wav --exaggeration 0.6 --cfg-weight 0.6 --outdir "$OLDPWD/$d" < /dev/null) > $d/log 2>&1 && echo "$linha" > $d/ok
    echo "$d rc=$?"
  done < $nome.txt
done
echo GERA_FIM
