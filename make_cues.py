# make_cues.py -> src/cues.json  (SATU-SATUNYA sumber timing)
# Episode: "Birthday Voice" — baca durasi VO asli dari vo/segN.mp3,
# teks dari vo/segN.txt. Semua event visual & SFX diturunkan dari sini.
import json, subprocess, re

def dur(f):
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries',
        'format=duration', '-of', 'csv=p=0', f]).decode().strip()
    return float(out)

NSEG = 13
SEG_TEXT = [open(f'vo/seg{i+1}.txt').read().strip() for i in range(NSEG)]
# jeda dramatis SETELAH tiap segmen (detik)
GAPS = [0.45, 0.25, 0.30, 0.25, 0.30, 0.25, 0.45, 0.50, 0.45, 0.20, 0.25, 0.45]
HEAD = 0.20   # rule text muncul frame 0, VO mulai sedikit setelah
TAIL = 1.60   # end-card hold (musik tail) setelah VO terakhir

segs, t = [], HEAD
for i, txt in enumerate(SEG_TEXT):
    d = dur(f'vo/seg{i+1}.mp3')
    segs.append(dict(i=i, at=round(t, 3), dur=round(d, 3), file=f'seg{i+1}.mp3', text=txt))
    t += d + (GAPS[i] if i < len(GAPS) else 0)
TOTAL = round(t + TAIL, 3)

def sentence_starts(seg):
    """waktu mulai tiap kalimat dalam segmen, proporsional jumlah kata."""
    sents = [s.strip() for s in re.split(r'(?<=[.!?])\s+', seg['text']) if s.strip()]
    total_words = sum(len(s.split()) for s in sents)
    out, ct = [], seg['at']
    for s in sents:
        out.append(round(ct, 3))
        ct += seg['dur'] * len(s.split()) / total_words
    return out

# subtitle: pecah teks segmen jadi chunk 3-6 kata, proporsional per kata
subs = []
for s in segs:
    words = s['text'].replace('"', '').split()
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= 5 or (len(cur) >= 3 and w.endswith(('.', '?', '...'))):
            chunks.append(' '.join(cur)); cur = []
    if cur: chunks.append(' '.join(cur))
    total_words = sum(len(c.split()) for c in chunks)
    ct = s['at']
    for c in chunks:
        cd = s['dur'] * len(c.split()) / total_words
        subs.append(dict(start=round(ct, 3), end=round(ct + cd, 3), text=c))
        ct += cd

# kata per kata (caption gaya referensi: satu kata tampil pada satu waktu).
# Distribusi proporsional panjang kata di dalam durasi segmen.
words = []
for s in segs:
    ws = s['text'].replace('"', '').split()
    weights = [len(w) + 1 for w in ws]
    tw = sum(weights)
    ct = s['at']
    s['sents'] = sentence_starts(s)
    for w, wt in zip(ws, weights):
        wd = s['dur'] * wt / tw
        words.append(dict(w=w, start=round(ct, 3), end=round(ct + wd, 3)))
        ct += wd

# shot per segmen (seg10+seg11 satu shot payoff yang sama)
SHOT_OF = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 10, 11]
shots = []
for s in segs:
    sh = SHOT_OF[s['i']]
    if shots and shots[-1]['shot'] == sh:
        shots[-1]['to'] = round(s['at'] + s['dur'], 3)
    else:
        shots.append(dict(shot=sh, **{'from': s['at'], 'to': round(s['at'] + s['dur'], 3)}))
shots[-1]['to'] = TOTAL

s7 = sentence_starts(segs[6])    # montage jam: six / nine / eleven / sign
s8 = sentence_starts(segs[7])    # near-miss: ... / light off = kalimat terakhir
ev = dict(
    six=segs[6]['at'],
    nine=s7[1],
    eleven=s7[2],
    sign=s7[3],
    light_off=round(s8[-1] + 0.75, 3),  # "Tomorrow, okay?" diucapkan dulu, lampu mati di "and she turned..."
    match=round(segs[9]['at'] + 0.75, 3),
    wish=round(segs[11]['at'] - 0.55, 3),
    midnight=round(segs[11]['at'] + 0.05, 3),
    voice_back=round(segs[11]['at'] + 2.9, 3),
    endcard=round(segs[12]['at'] - 0.10, 3),
)

sfx = [dict(t=0.0, type='impact', gain=0.40),
       dict(t=ev['six'], type='ticks', d=round(ev['eleven'] + 2.5 - ev['six'], 3), step=1.0, gain=0.30),
       dict(t=segs[8]['at'], type='ticks', d=segs[8]['dur'], step=1.0, gain=0.24),
       dict(t=ev['light_off'], type='click', gain=0.7),
       dict(t=ev['match'], type='match', gain=0.85),
       dict(t=ev['wish'], type='pop', gain=0.35),
       dict(t=ev['midnight'], type='bell', f=659, gain=0.38),
       dict(t=round(ev['midnight'] + 1.05, 3), type='bell', f=659, gain=0.26),
       dict(t=ev['voice_back'], type='sparkle', gain=0.55),
       dict(t=ev['endcard'], type='bell', f=1318, gain=0.30)]
for sh in shots[1:]:
    sfx.append(dict(t=round(sh['from'] - 0.20, 3), type='whoosh', d=0.40, gain=0.20))

music = dict(bpm=60, bars=['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E', 'Am', 'F', 'C', 'E'],
             final=round(TOTAL - 0.3, 3), swell_from=ev['match'], payoff=ev['voice_back'])

json.dump(dict(dur=TOTAL, fps=30, frames=round(TOTAL * 30), segs=segs,
               subtitles=subs, words=words, shots=shots, ev=ev, sfx=sfx, music=music),
          open('src/cues.json', 'w'), indent=1)
print('cues ok — dur', TOTAL, 's, frames', round(TOTAL * 30), ', segs', len(segs), ', subs', len(subs), ', shots', len(shots))
print('ev:', ev)
