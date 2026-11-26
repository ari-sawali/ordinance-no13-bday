# make_audio.py — VO (dinormalisasi RMS -18.5, bed di-duck) + bed piano/strings
# sedih sinematik (sintesis) + SFX dari cues. Baca src/cues.json SAJA.
# Output: raw_mix.wav -> loudnorm di langkah terpisah ke public/mix.wav
import numpy as np, json, wave, subprocess, re, os
from scipy.signal import butter, sosfilt
np.random.seed(21)
SR = 44100
cues = json.load(open('src/cues.json'))
DUR = cues['dur']; N = int(DUR * SR) + SR
EV = cues['ev']; MUS = cues['music']
vo = np.zeros((N, 2)); bed = np.zeros((N, 2)); sfxb = np.zeros((N, 2))

def tt(d): return np.arange(int(d * SR)) / SR
def place(buf, sig, t, pan=0.0, gain=1.0):
    i = int(t * SR)
    if i < 0 or i >= N: return
    n = min(len(sig), N - i)
    l = np.cos((pan + 1) * np.pi / 4) * 1.4142; r = np.sin((pan + 1) * np.pi / 4) * 1.4142
    if sig.ndim == 2:
        buf[i:i+n, 0] += sig[:n, 0] * gain; buf[i:i+n, 1] += sig[:n, 1] * gain
    else:
        buf[i:i+n, 0] += sig[:n] * gain * l; buf[i:i+n, 1] += sig[:n] * gain * r
def filt(x, kind, f, order=3): return sosfilt(butter(order, f, btype=kind, fs=SR, output='sos'), x)
def noise(d): return np.random.randn(int(d * SR))

# ---------- VO: ukur RMS tiap segmen, gain ke -18.5 dBFS ----------
def seg_rms_db(path):
    out = subprocess.run(['ffmpeg', '-nostats', '-i', path, '-af', 'astats=metadata=1', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    m = re.findall(r'RMS level dB: (-?[\d.]+|-inf)', out)
    return float(m[-1])
os.makedirs('vo_wav', exist_ok=True)
for s in cues['segs']:
    src = f"vo/{s['file']}"; dst = f"vo_wav/{s['file'].replace('.mp3', '.wav')}"
    gain = -18.5 - seg_rms_db(src)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src,
                    '-af', f'volume={gain:.2f}dB', '-ar', str(SR), '-ac', '2', dst], check=True)
    with wave.open(dst) as w:
        raw = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float64) / 32768.0
    place(vo, raw.reshape(-1, 2), s['at'], 0, 1.0)
    print('vo', s['file'], f"gain {gain:+.2f} dB")

# ---------- MUSIK: piano sedih + strings, swell di payoff ----------
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def chord(name):
    r = NOTE[name[0]]; rest = name[1:]
    minor = rest.startswith('m') and not rest.startswith('maj'); root = 36 + r
    while root < 41: root += 12
    return [440 * 2 ** ((m - 69) / 12) for m in (root, root + (3 if minor else 4), root + 7)]
def piano(f, d=2.6, vel=1.0):
    t = tt(d)
    s = sum((1 / n ** 1.7) * np.sin(2 * np.pi * f * n * t) * np.exp(-t * (1.5 + 0.55 * n)) for n in range(1, 7))
    return s * np.minimum(1, t / 0.006) * vel
def strings(freqs, d):
    t = tt(d); s = np.zeros_like(t)
    for f in freqs:
        for det in (0.996, 1.0, 1.004):
            ph = np.cumsum(np.full_like(t, 2 * np.pi * f * det / SR))
            s += (2 * (ph / (2 * np.pi) % 1) - 1) / len(freqs)
    s = filt(s, 'low', 850, 2)
    env = np.minimum(1, t / 1.3) * np.minimum(1, (d - t) / 1.3)
    return s * env * 0.5
BAR = 4.0  # 60 BPM x 4
bars = MUS['bars']; FINAL = MUS['final']; SWELL = MUS['swell_from']; PAY = MUS['payoff']
# melodi piano cadangan per bar (indeks nada akor x oktaf), ritme jarang
MEL = [[4, None, 3, None], [2, None, 4, None], [3, None, 2, None], [1, None, 2, None]]
for bi in range(int(FINAL / BAR) + 1):
    t0 = bi * BAR
    if t0 > FINAL: break
    ch = chord(bars[bi % len(bars)])
    place(bed, strings([f * 2 for f in ch], BAR * 1.06), t0, 0, 0.30)
    place(bed, piano(ch[0] / 2, 3.4, 0.85), t0, 0, 0.55)                    # akar rendah
    place(bed, piano(ch[0], 3.0, 0.5), t0 + 0.02, -0.12, 0.5)
    mel = MEL[bi % len(MEL)]
    for beat_i, note_i in enumerate(mel):
        if note_i is None: continue
        f = ch[note_i % 3] * (4 if note_i < 3 else 8)
        place(bed, piano(f, 2.4, 0.62), t0 + beat_i * 1.0 + 0.5, (beat_i - 1.5) * 0.16, 0.5)
    if t0 >= SWELL:  # lapisan oktaf atas setelah match menyala
        place(bed, strings([f * 4 for f in ch], BAR * 1.06), t0, 0, 0.13)
    if t0 >= PAY:    # arpeggio lembut setelah suara kembali
        for k, ni in enumerate((0, 1, 2, 1)):
            place(bed, piano(ch[ni] * 8, 1.6, 0.34), t0 + k * 0.5, (k - 1.5) * 0.2, 0.45)
# akor penutup
fc = chord('Am')
place(bed, strings([f * 2 for f in fc], 2.6), FINAL - 0.2, 0, 0.34)
place(bed, piano(fc[0] / 2, 3.2, 0.8), FINAL - 0.2, 0, 0.5)
# swell envelope global: naik dari SWELL-1 ke PAY+2.5
tt_all = np.arange(N) / SR
sw = 1.0 + 0.55 * np.clip((tt_all - (SWELL - 1.0)) / ((PAY + 2.5) - (SWELL - 1.0)), 0, 1)
bed *= sw[:, None]

# ducking: bed turun selama VO aktif
duck = np.ones(N)
for s in cues['segs']:
    a = int(max(0, s['at'] - 0.12) * SR); b = int(min(DUR, s['at'] + s['dur'] + 0.18) * SR)
    duck[a:b] = np.minimum(duck[a:b], 0.5)
k = int(0.09 * SR); ker = np.hanning(k) / np.sum(np.hanning(k))
duck = np.convolve(duck, ker, mode='same')
bed *= duck[:, None]

# ---------- SFX ----------
def tick_s():
    return filt(noise(.03), 'high', 2800, 2) * np.exp(-tt(.03) * 130)
def impact():
    t = tt(1.4); return np.sin(2 * np.pi * np.cumsum(26 + 60 * np.exp(-t * 5)) / SR) * np.exp(-t * 2.8)
def bell(f, d=1.4):
    t = tt(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * kk) for m, a, kk in [(1, 1, 3), (2.76, .5, 5), (5.4, .3, 8)]) * 0.5
def whoosh(d):
    x = noise(d); return filt(x, 'band', [300, 2400], 2) * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 2 * 0.6
def pop():
    t = tt(.16); return np.sin(2 * np.pi * np.cumsum(350 + 800 * np.exp(-t * 30)) / SR) * np.exp(-t * 30)
def click():
    t = tt(.07); s = filt(noise(.07), 'high', 1800, 2) * np.exp(-t * 90)
    s[:120] += np.sin(2 * np.pi * 190 * t[:120]) * 0.4
    return s
def match():
    t1 = tt(.09); strike = filt(noise(.09), 'band', [2600, 5200], 2) * np.exp(-t1 * 26) * 1.2
    x = noise(.55); tail = filt(x, 'band', [500, 2600], 2) * np.sin(np.pi * np.linspace(0, 1, len(x))) ** 1.5 * 0.5
    out = np.zeros(int(.7 * SR)); out[:len(strike)] += strike; out[int(.05 * SR):int(.05 * SR) + len(tail)] += tail
    cr = np.zeros(int(.7 * SR))  # crackle api kecil
    for o in (0.12, 0.2, 0.31, 0.44, 0.58):
        i = int(o * SR); sn = filt(noise(.007), 'high', 3200, 2) * 0.5
        cr[i:i + len(sn)] += sn
    return out + cr
def sparkle(t0, pan=0):
    for i, fq in enumerate([880, 1318, 1760, 2637]):
        place(sfxb, bell(fq, .9) * 0.5, t0 + i * .055, pan + (i - 1.5) * .18, 0.5)
for e in cues['sfx']:
    t, ty, g = e['t'], e['type'], e.get('gain', .8)
    if ty == 'ticks':
        x = t
        while x < t + e['d']: place(sfxb, tick_s(), x, 0, g); x += e.get('step', 1.0)
    elif ty == 'impact': place(sfxb, impact(), t, 0, g)
    elif ty == 'bell': place(sfxb, bell(e.get('f', 1318)), t, 0, g)
    elif ty == 'whoosh': place(sfxb, whoosh(e.get('d', .45)), t, 0, g)
    elif ty == 'pop': place(sfxb, pop(), t, 0, g)
    elif ty == 'click': place(sfxb, click(), t, 0, g)
    elif ty == 'match': place(sfxb, match(), t, 0, g)
    elif ty == 'sparkle': sparkle(t)

n = int(DUR * SR)
mix = np.tanh((vo * 1.0 + bed * 0.9 + sfxb * 0.95) * 0.92)[:n]
fo = int(.8 * SR); mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
with wave.open('raw_mix.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
print('raw mix ok', n / SR, 'dtk')
