#!/usr/bin/env python3
"""Monta a trilha de narração de cada vídeo (um wav por linha → um wav só) e grava os tempos em tempos.json.
Etapa 1 (sem --palavras): atempo + corte do silêncio das pontas + pausas → <nome>.wav e tempos (linhas).
Etapa 2 (--palavras): lê a transcrição Whisper (--words) de cada <nome>.wav e grava as palavras em tempos.json.
"""
import json, subprocess, sys
from pathlib import Path

AQUI = Path(__file__).parent
# corta: linha (1-based) → duração máxima em s (o chatterbox às vezes balbucia no fim; cortar pela última palavra transcrita)
CFG = {'quarto': {'atempo': 1.13, 'min0': 7.0, 'corta': {}}, 'casa': {'atempo': 1.0, 'min0': 9.5, 'cauda': 3.0, 'corta': {4: 2.75}}}
LEAD, GAP, CAUDA = 0.3, 0.3, 1.4
SR = 24000


def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)]))


def etapa1():
    tempos = json.loads((AQUI / 'tempos.json').read_text()) if (AQUI / 'tempos.json').exists() else {}
    for nome, c in CFG.items():
        dirs = sorted(d for d in (AQUI / nome).iterdir() if d.is_dir() and d.name.isdigit())
        linhas_txt = (AQUI / f'{nome}.txt').read_text().strip().split('\n')
        assert len(dirs) == len(linhas_txt), f'{nome}: {len(dirs)} wavs para {len(linhas_txt)} linhas'
        partes, linhas, t = [], [], LEAD
        for i, d in enumerate(dirs):
            out = d / 'proc.wav'
            # tira silêncio das pontas, acelera, mono 24 kHz
            af = (f'silenceremove=start_periods=1:start_threshold=-60dB:start_silence=0.12,areverse,silenceremove=start_periods=1:start_threshold=-60dB:start_silence=0.2,areverse,'
                  f'atempo={c["atempo"]}' + (f',atrim=0:{c["corta"][i + 1]},afade=t=out:st={c["corta"][i + 1] - 0.08}:d=0.08' if i + 1 in c['corta'] else ''))
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(d / 'generated.wav'), '-af', af, '-ac', '1', '-ar', str(SR), str(out)], check=True)
            dd = dur(out)
            linhas.append({'ini': round(t, 3), 'fim': round(t + dd, 3), 'texto': linhas_txt[i]})
            partes.append((t, out))
            t += dd + GAP
            if i == 0 and t < c['min0']:
                t = c['min0']
        total = t - GAP + c.get('cauda', CAUDA)
        # mixa cada parte no seu tempo (adelay) e normaliza
        cmd = ['ffmpeg', '-v', 'error', '-y']
        for _, p in partes:
            cmd += ['-i', str(p)]
        fil = ''.join(f'[{k}]adelay={int(ts * 1000)}|{int(ts * 1000)}[a{k}];' for k, (ts, _) in enumerate(partes))
        fil += ''.join(f'[a{k}]' for k in range(len(partes))) + f'amix=inputs={len(partes)}:normalize=0,apad,atrim=0:{total:.3f},loudnorm=I=-14:TP=-1.5:LRA=11[o]'
        cmd += ['-filter_complex', fil, '-map', '[o]', '-ar', '48000', '-ac', '2', str(AQUI / f'{nome}.wav')]
        subprocess.run(cmd, check=True)
        tempos[nome] = {'linhas': linhas, 'palavras': tempos.get(nome, {}).get('palavras', []), 'total': round(total, 3)}
        print(nome, f'{total:.1f}s', [round(l['fim'] - l['ini'], 1) for l in linhas])
    (AQUI / 'tempos.json').write_text(json.dumps(tempos, ensure_ascii=False, indent=1))


def etapa2():
    tempos = json.loads((AQUI / 'tempos.json').read_text())
    for nome in CFG:
        js = sorted((AQUI / f'transc-{nome}').rglob('*.json'))
        segs = None
        for j in js:
            d = json.loads(j.read_text())
            s = d if isinstance(d, list) else d.get('segments')
            if s and isinstance(s, list) and s and 'words' in s[0]:
                segs = s
                break
        assert segs, f'sem palavras em transc-{nome}'
        wh = []
        for s in segs:
            for w in s['words']:
                txt = (w.get('word') or w.get('text') or '').strip()
                if not txt:
                    continue
                if txt.startswith('-') and wh:
                    wh[-1]['w'] += txt; wh[-1]['e'] = round(w['end'], 3); continue
                wh.append({'w': txt, 's': round(w['start'], 3), 'e': round(w['end'], 3)})
        # texto do roteiro com o tempo do Whisper (alinhamento por sequência; o que não casar é interpolado)
        import difflib, unicodedata, re
        nz = lambda x: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', x.lower()).encode('ascii', 'ignore').decode())
        rot = (AQUI / f'{nome}.txt').read_text().split()
        sm = difflib.SequenceMatcher(None, [nz(x) for x in rot], [nz(x['w']) for x in wh], autojunk=False)
        tt = [None] * len(rot)
        for a, b, n in sm.get_matching_blocks():
            for k in range(n):
                tt[a + k] = (wh[b + k]['s'], wh[b + k]['e'])
        for op, a0, a1, b0, b1 in sm.get_opcodes():
            if op == 'replace' and b1 > b0:
                s0, e0 = wh[b0]['s'], wh[b1 - 1]['e']
                for k in range(a0, a1):
                    tt[k] = (s0 + (e0 - s0) * (k - a0) / (a1 - a0), s0 + (e0 - s0) * (k - a0 + 1) / (a1 - a0))
        for k in range(len(rot)):
            if tt[k] is None:
                prev = next((tt[j][1] for j in range(k - 1, -1, -1) if tt[j]), 0)
                nxt = next((tt[j][0] for j in range(k + 1, len(rot)) if tt[j]), prev + 0.3)
                tt[k] = (prev, max(prev + 0.05, nxt))
        pal = [{'w': rot[k], 's': round(tt[k][0], 3), 'e': round(tt[k][1], 3)} for k in range(len(rot))]
        print(nome, 'whisper:', ' '.join(x['w'] for x in wh))
        tempos[nome]['palavras'] = pal
        print(nome, len(pal), 'palavras')
        print(' '.join(p['w'] for p in pal))
    (AQUI / 'tempos.json').write_text(json.dumps(tempos, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    etapa2() if '--palavras' in sys.argv else etapa1()
