#!/bin/bash
# Um still por plano (meio do plano, spp baixo) + folha de contato. Uso: bash stills.sh Quarto60|Casa90 [spp]
cd "$(dirname "$0")"
COMP=$1; SPP=${2:-16}; SO="$3"; NOME=$([ "$COMP" = Quarto60 ] && echo quarto || echo casa)
mkdir -p out/stills-$COMP
FR=$(python3 -c "
import json; t=json.load(open('narr/tempos.json'))['$NOME']; L=t['linhas']; fps=24
ini=lambda i: 0 if i==0 else round((L[i]['ini']-0.15)*fps)
fim=lambda i: ini(i+1) if i+1<len(L) else int(t['total']*fps)
print(' '.join(str((ini(i)+fim(i))//2 if i else fim(0)-12) for i in range(len(L))))")
i=0
for f in $FR; do
  i=$((i+1))
  [ -n "$SO" ] && [[ " $SO " != *" $i "* ]] && continue
  timeout 900 npx remotion still src/index.ts $COMP out/stills-$COMP/p$(printf %02d $i).jpg --frame=$f --gl=angle --props="{\"spp\":$SPP}" --timeout=900000 --log=error
  echo "plano $i quadro $f rc=$?"
done
ffmpeg -v error -y -pattern_type glob -i "out/stills-$COMP/p*.jpg" -vf "scale=270:480,tile=6x2:padding=6:color=0x0c0c10" -frames:v 1 out/stills-$COMP/folha.jpg
echo STILLS_FIM
