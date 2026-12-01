from pathlib import Path
import subprocess
import wave
from math import gcd

import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
SCRIPT_DIR = Path(__file__).resolve().parent
TMP = SCRIPT_DIR / '.work'
OUT = SCRIPT_DIR.parents[1] / 'assets/audio'
TMP.mkdir(exist_ok=True)
OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(51)

def hz(note):
    return 440 * 2 ** ((note - 69) / 12)

def stereo(sound, pan):
    angle = np.pi * (pan + 1) / 4
    return sound[:, None] * [np.cos(angle), np.sin(angle)]

def band(sound, a, b):
    return sosfilt(butter(2, [a, b], 'bandpass', fs=SR, output='sos'), sound)

def room(signal, decay, wet):
    t = np.arange(int(SR * decay * 4)) / SR
    for ch in range(2):
        impulse = band(rng.normal(0, 1, len(t)), 130, 4400)
        impulse *= np.exp(-t / decay) * np.minimum(t * 27, 1)
        impulse /= np.linalg.norm(impulse)
        signal[:, ch] += wet * fftconvolve(signal[:, ch].copy(), impulse)[:len(signal)]

def encode(name, samples, target, rate='88k'):
    if samples.ndim == 1:
        samples = samples[:, None]
    samples = target * samples / max(np.max(np.abs(samples)), 1e-9)
    filename = TMP / (name + '.wav')
    with wave.open(str(filename), 'wb') as wav:
        wav.setparams((samples.shape[1], 2, SR, 0, 'NONE', 'not compressed'))
        wav.writeframes(np.asarray(samples * 32767, dtype='<i2').tobytes())
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(filename),'-codec:a','libmp3lame','-b:a',rate,str(OUT / (name + '.mp3'))], check=True)

def add(target, sound, start, pan):
    p = int(start * SR)
    n = min(len(sound), len(target) - p)
    target[p:p + n] += stereo(sound[:n], pan)

def piano(note, duration, strength):
    t = np.arange(int(SR * duration)) / SR
    base = hz(note)
    sample = np.zeros_like(t)
    for h, amp in [(1, 1), (2, .57), (3, .26), (4, .16), (5, .083), (6, .032), (7, .024)]:
        frequency = base * h * (1 + .00011 * h * h)
        decay = np.exp(-t * (1.25 + .31 * h + max(note - 66, 0) / 30))
        sample += amp * decay * (
            np.sin(2 * np.pi * frequency * t + .15 * h) * .65
            + np.sin(2 * np.pi * (frequency + .33 * h) * t + .19 * h) * .35
        )
    wood = .06 * band(rng.normal(0, 1, len(t)), 440, 2600) * np.exp(-t * 70)
    envelope = (1 - np.exp(-t * 160)) * np.minimum((duration - t) * 12, 1)
    return (sample + wood) * envelope * strength

def swell(note, duration, breath=False):
    t = np.arange(int(SR * duration)) / SR
    frequency = hz(note)
    bend = (-.006 * np.exp(-t * 7)) if breath else 0
    phase = 2 * np.pi * np.cumsum(frequency * (1 + bend + .002 * np.sin(2 * np.pi * t * 4.9))) / SR
    sample = np.sin(phase) + .21 * np.sin(2 * phase + 1.2)
    if breath:
        sample += .28 * band(rng.normal(0, 1, len(t)), 750, 3400)
    else:
        sample += .22 * np.sin(3 * phase) + .11 * np.sin(4 * phase + .5)
    attack = .25 if breath else .81
    env = np.sin(np.pi / 2 * np.minimum(t / attack, 1)) ** 2
    env *= np.sin(np.pi / 2 * np.minimum((duration - t) / (.43 if breath else .95), 1)) ** 2
    return sample * env * (.9 + .1 * np.sin(2 * np.pi * .63 * t))

music = np.zeros((SR * 42, 2))
starts = [.30, 4.14, 7.99, 11.49, 15.20, 19.10, 22.97, 27.00, 30.78, 34.60, 38.48]
chords = [
    [38, 45, 54, 57, 64], [35, 42, 54, 57, 62],
    [43, 50, 55, 59, 66], [40, 47, 55, 59, 66],
    [35, 42, 54, 57, 62], [43, 50, 55, 59, 62],
    [43, 50, 55, 58, 62], [42, 49, 54, 57, 62],
    [45, 52, 55, 62, 64], [38, 45, 54, 57, 64], [38, 50, 54, 57, 62],
]
for i, (start, notes) in enumerate(zip(starts, chords)):
    patterns = [(0, 0), (.47, 1), (.86, 2), (1.24, 3), (1.86, 4), (2.58, 2), (3.05, 3)]
    if i == 10:
        patterns = patterns[:5]
    for j, (dt, n) in enumerate(patterns):
        add(music, piano(notes[n], 2.96 + .16 * (n == 0), [.16, .12, .107, .089, .070, .054, .049][j]), start + dt, -.21 + .045 * n)
    for n, pan in zip((1, 2, 4), (-.55, .53, .28)):
        add(music, swell(notes[n], 4.3) * (.022 if i in (0, 1, 10) else .033), start + .54, pan)

melody = [
    (1.19, 69, .154), (2.36, 74, .170), (3.11, 76, .128), (4.15, 78, .175), (5.90, 76, .121), (6.73, 74, .155),
    (8.08, 71, .129), (9.88, 74, .141), (11.55, 76, .148), (12.74, 78, .123), (14.64, 76, .102),
    (15.42, 74, .152), (17.13, 73, .111), (18.16, 69, .120), (19.24, 71, .137), (21.10, 74, .121),
    (22.91, 70, .106), (24.60, 69, .106), (26.44, 67, .082), (27.25, 66, .126), (29.37, 69, .106),
    (31.05, 74, .160), (32.35, 76, .155), (33.96, 78, .169), (35.19, 81, .150), (36.70, 78, .129),
    (37.62, 76, .121), (38.63, 74, .180),
]
for t, note, vel in melody:
    add(music, piano(note, 2.8, vel), t, .17)
for t, note, length in [(7.42, 69, .83), (9.18, 71, .84), (10.16, 74, 1.44), (13.31, 76, 1.47),
                        (27.57, 66, 1.54), (29.55, 69, 1.33), (34.05, 78, 1.25), (35.48, 81, 1.20), (38.86, 74, 1.58)]:
    add(music, swell(note, length, breath=True) * .088, t, .38)
room(music, .42, .34)
music *= np.minimum(np.arange(len(music))[::-1] / (2.2 * SR), 1)[:, None]
encode('ve-pho', music, .82, '112k')

def sparrow(length, f, rise):
    t = np.arange(int(length * SR)) / SR
    x = t / length
    sound = 0.84 * np.sin(2 * np.pi * np.cumsum(f + rise * np.sin(np.pi * x) - x * 460 + 160 * np.sin(2 * np.pi * 19 * t)) / SR)
    sound += .21 * band(rng.normal(0, 1, len(t)), 3000, 7500)
    return sound * np.sin(np.pi * x) ** 1.7 * (0.75 + .25 * np.sin(2 * np.pi * 36 * t))

def dove(length, f):
    t = np.arange(int(length * SR)) / SR
    x = t / length
    phase = 2 * np.pi * np.cumsum(f + 60 * np.sin(np.pi * x)) / SR
    return (np.sin(phase) + .43 * np.sin(2 * phase) + .21 * np.sin(3 * phase)) * np.sin(np.pi * x) ** 1.4

bird = np.zeros((int(2.16 * SR), 2))
for i, t in enumerate([.12, .32, .49, .76, 1.34, 1.50, 1.68]):
    add(bird, sparrow(.07 + .055 * rng.random(), 2820 + rng.uniform(-450, 340), 900), t, -.32 + .20 * (i > 3))
room(bird, .11, .18)
encode('birds-sparrows', bird, .64, '56k')

bird = np.zeros((int(3.36 * SR), 2))
for t, d, f in [(.14,.38,498),(.58,.22,448),(.87,.36,475),(1.47,.38,477),(1.89,.21,450),(2.22,.37,460)]:
    add(bird, dove(d, f), t, .19)
room(bird, .17, .23)
encode('birds-doves', bird, .64, '56k')

def voice(name):
    with wave.open(str(TMP / (name + '.wav')), 'rb') as wav:
        pcm = np.frombuffer(wav.readframes(wav.getnframes()), dtype='<i2') / 32768
        common = gcd(SR, wav.getframerate())
        return resample_poly(pcm, SR // common, wav.getframerate() // common)

for place in ['alley', 'food', 'market', 'night']:
    speech = voice(place)
    bed = np.zeros((len(speech) + int(.65 * SR), 2))
    add(bed, band(speech, 130, 5300), .09, .06)
    room(bed, .12, .13)
    encode('voices-' + place, bed, .66, '64k')

# An unhurried walk around the lake, with space between the flute phrases.
street_music = np.zeros((int(33 * SR), 2))
street_chords = [
    [43, 50, 55, 59, 62], [48, 55, 59, 64, 67],
    [40, 47, 55, 59, 62], [48, 55, 60, 64, 67],
    [45, 52, 57, 60, 64], [50, 57, 60, 64, 66],
    [43, 50, 55, 59, 62], [43, 50, 55, 59, 67],
]
for bar, notes in enumerate(street_chords):
    start = 0.35 + 3.8 * bar
    for offset, index, volume in [
        (0, 0, .11), (.46, 2, .074), (1.13, 1, .075),
        (1.7, 3, .059), (2.26, 4, .063), (3.12, 2, .056),
    ]:
        add(street_music, piano(notes[index], 2.7, volume), start + offset, -.23 + .08 * index)
    add(street_music, swell(notes[1], 4.15) * .027, start + .15, .42)

for start, note, duration in [
    (2.7, 74, 1), (3.92, 76, .74), (4.82, 79, 1.65), (6.67, 76, 1.28),
    (9.4, 74, 1.08), (10.7, 71, 1.27), (12.66, 69, 1.13), (14.2, 67, 1.5),
    (17.01, 72, 1.7), (19.27, 74, 1.13), (20.51, 78, 1.72),
    (23.04, 76, .9), (24.12, 74, 1.52), (26.41, 71, 1.37), (29.05, 67, 2.12),
]:
    add(street_music, swell(note, duration, breath=True) * .095, start, .25)

room(street_music, .35, .27)
street_music *= np.minimum(np.arange(len(street_music))[::-1] / (2.3 * SR), 1)[:, None]
encode('bong-cay-ben-ho', street_music, .76, '96k')
