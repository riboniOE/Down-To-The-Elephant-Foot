"""An orchestra of recorded notes: VSCO 2 Community Edition (CC0), https://github.com/sgossner/VSCO-2-CE.

`VSCO` in the environment says where a copy of it lies. `score.py` writes the music, and this file plays it.
"""
import functools
import os
import re

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
HOME = os.environ.get('VSCO', 'VSCO-2-CE')
NOTES = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
rng = np.random.default_rng(1986)

# Folder, and what a file of the wanted loudness is called. The library does not count octaves the same way everywhere, so each pitch is measured.
PLAYERS = {
    'violins': ('Strings/Violin Section/susVib', r'_v1'),
    'violins_loud': ('Strings/Violin Section/susVib', r'_v2'),
    'violas': ('Strings/Viola Section/susvib', r'_v1'),
    'cellos': ('Strings/Cello Section/susvib', r'_v1_1'),
    'cellos_loud': ('Strings/Cello Section/susvib', r'_v3'),
    'bass': ('Strings/Solo Contrabass/SusVib', r'_v1'),
    'cellos_trem': ('Strings/Cello Section/trem', r'_v2'),
    'violins_trem': ('Strings/Violin Section/Trem', r'_v1'),
    'violin': ('Strings/Solo Violin/Arco Vib', r'_p\.'),
    'piano': ('Keys/Upright Nr1', r'_pp_RR1'),
    'piano_mf': ('Keys/Upright Nr1', r'_mf_RR1'),
    'harp': ('Strings/Harp', r'_mf|_mp'),
    'horn': ('Brass/F Horn/sus', r'_v1'),
    'horn_loud': ('Brass/F Horn/sus', r'_v3'),
    'trumpet': ('Brass/Trumpet/susvib', r'_v1'),
    'tuba': ('Brass/Tuba/sus', r'_v2'),
    'glock': ('Percussion/Glock', r'medium'),
    'flute': ('Woodwinds/Flute/susvib', r'_1\.'),
    'clarinet': ('Woodwinds/Clarinet/susLong', r'_v1'),
}


def read(path):
    x, sr = sf.read(os.path.join(HOME, path), always_2d=True)
    x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if sr != SR:
        x = resample_poly(x, SR, sr)
    return x


def filtered(x, kind, freq, order=2):
    return sosfilt(butter(order, freq, kind, fs=SR, output='sos'), x, axis=0)


def pitch(x, guess):
    """The pitch in half tones near `guess` or whole octaves away from it, from the strongest repetition."""
    m = x.mean(1)
    top = int(np.argmax(np.abs(m)))
    seg = m[top + 2000:top + 2000 + 32768]
    if len(seg) < 8192:
        return guess
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 18))
    best, at = -1, guess
    for octave in (-12, 0, 12, 24):
        for cents in np.arange(-60, 61, 4):
            f = 440 * 2 ** ((guess + octave + cents / 100 - 69) / 12)
            if f < 25 or f > 5000:
                continue
            bins = (np.arange(1, 9) * f * (1 << 18) / SR).astype(int).clip(0, len(spec) - 1)
            half = ((np.arange(8) + 0.5) * f * (1 << 18) / SR).astype(int).clip(0, len(spec) - 1)
            score = np.sum(np.sqrt(spec[bins])) - np.sum(np.sqrt(spec[half]))
            if score > best:
                best, at = score, guess + octave + cents / 100
    return at


@functools.lru_cache(None)
def player(name):
    """All notes of one instrument: measured pitch to sound."""
    folder, wanted = PLAYERS[name]
    raw = {}
    for f in sorted(os.listdir(os.path.join(HOME, folder))):
        found = re.search(r'_([A-G]#?)(\d)[_.]', f)
        if not f.endswith('.wav') or not found or not re.search(wanted, f):
            continue
        midi = NOTES[found[1]] + 12 * (int(found[2]) + 1)
        if midi in raw:
            continue
        x = read(os.path.join(folder, f))
        loud = np.abs(x).max(1)
        on = int(np.argmax(loud > loud.max() * 0.04))
        raw[midi] = x[max(0, on - 200):]
    if name == 'glock':
        # Its overtones are not harmonic. It sounds two octaves above what is written.
        return {m + 12: v / np.abs(v).max() for m, v in raw.items()}
    measured = {m: pitch(v, m) for m, v in raw.items()}
    shift = np.median([round((p - m) / 12) for m, p in measured.items()]) * 12
    out = {}
    for m, v in raw.items():
        fine = measured[m] - m - shift
        rms = np.sqrt(np.mean(v[:SR * 2] ** 2))
        out[m + shift + (fine if abs(fine) < 0.6 else 0)] = v / (rms * 8)
    return out


def note(name, midi, seconds, attack=0.02, release=0.5):
    """One note, held as long as wanted. A bow or a breath that is too short is carried on from its middle."""
    have = player(name)
    near = min(have, key=lambda m: abs(m - midi))
    x, ratio = have[near], 2 ** ((midi - near) / 12)
    n = int((seconds + release) * SR)
    need = int(n * ratio) + 2
    struck = name.startswith('piano') or name in ('harp', 'glock')
    if len(x) < need and not struck:
        a, b, fade = int(len(x) * 0.3), int(len(x) * 0.72), int(min(0.6 * SR, len(x) * 0.18))
        out, mid = x[:b].copy(), x[a:b]
        up = np.sin(np.linspace(0, np.pi / 2, fade))[:, None]
        while len(out) < need:
            out[-fade:] = out[-fade:] * up[::-1] + mid[:fade] * up
            out = np.concatenate([out, mid[fade:]])
        x = out
    t = np.arange(min(n, int((len(x) - 2) / ratio))) * ratio
    i = t.astype(int)
    k = (t - i)[:, None]
    y = x[i] * (1 - k) + x[i + 1] * k
    env = np.ones(len(y))
    a, r = max(2, int(attack * SR)), int(release * SR)
    env[:a] = np.sin(np.linspace(0, np.pi / 2, a))[:len(env)] ** 2 if a <= len(env) else np.linspace(0, 1, a)[:len(env)]
    held = int(seconds * SR)
    if len(env) > held:
        env[held:] *= np.cos(np.linspace(0, np.pi / 2, len(env) - held)) ** 2
    return y * env[:, None]


@functools.lru_cache(None)
def hall(seconds=4.5, dark=3200):
    """The echo of a big empty place: its high part dies sooner."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    gen = np.random.default_rng(4)
    out = np.zeros((n, 2))
    for lo, hi, life in ((60, 400, 1.0), (400, 1500, 0.8), (1500, dark, 0.5), (dark, dark * 2.4, 0.26)):
        band = filtered(filtered(gen.standard_normal((n, 2)), 'highpass', lo), 'lowpass', hi)
        out += band * np.exp(-6.9 * t / (seconds * life))[:, None]
    ahead = int(0.028 * SR)
    out[:ahead] *= 0
    out[ahead:ahead * 3] *= np.linspace(0, 1, ahead * 2)[:, None]
    return out / np.sqrt((out ** 2).sum(0))


class Desk:
    """Everything that sounds together: a dry track, and one that goes to the hall."""

    def __init__(self, seconds):
        self.n = int(seconds * SR)
        self.dry = np.zeros((self.n, 2))
        self.wet = np.zeros((self.n, 2))

    def add(self, x, at=0.0, gain=1.0, pan=0.0, hall=0.4):
        i = int(at * SR)
        x = x[:max(0, self.n - i)] * gain * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.41
        self.dry[i:i + len(x)] += x * (1 - hall * 0.6)
        self.wet[i:i + len(x)] += x * hall

    def play(self, name, midi, at, seconds, gain=0.3, pan=0.0, hall=0.4, attack=0.02, release=0.5, low=None):
        x = note(name, midi, seconds, attack, release)
        if low:
            x = filtered(x, 'lowpass', low)
        self.add(x, at, gain, pan, hall)

    def mix(self, seconds=4.5, dark=3200, wet=1.0):
        tail = fftconvolve(self.wet, hall(seconds, dark), axes=0)[:self.n]
        return self.dry + tail * wet


def tape(x, wow=0.0016, low=7500, drive=0.0):
    """An old tape: the speed is never quite the same, and the top is gone."""
    t = np.arange(len(x)) / SR
    bend = wow * (np.sin(2 * np.pi * 0.43 * t) / 0.43 + 0.5 * np.sin(2 * np.pi * 1.1 * t + 1) / 1.1) / (2 * np.pi) * SR
    p = np.clip(np.arange(len(x)) + bend, 0, len(x) - 2)
    i = p.astype(int)
    k = (p - i)[:, None]
    y = filtered(x[i] * (1 - k) + x[i + 1] * k, 'lowpass', low)
    return np.tanh(y * (1 + drive)) / (1 + drive) if drive else y


def air(freqs, seconds, attack=5.0, release=6.0):
    """Very soft voices that beat against each other, wide in the room."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for f in freqs:
        for side in (0, 1):
            for k in range(3):
                d = 1 + (k - 1) * 0.0021 + side * 0.0007
                swell = 0.7 + 0.3 * np.sin(2 * np.pi * (0.05 + 0.021 * k) * t + k * 2 + side)
                out[:, side] += np.sin(2 * np.pi * f * d * t + k * 1.7 + side * 0.9) * swell / (1 + f / 700)
    env = np.minimum(1, np.minimum(t / attack, (seconds - t) / release))
    return out * (np.sin(env * np.pi / 2) ** 2)[:, None] / (len(freqs) * 3)


def loudness(x):
    """Loudness in dB after the ear's own weighting (ITU BS.1770), of the louder parts only."""
    y = filtered(x, 'highpass', 60) + 0.58 * filtered(x, 'highpass', 1700)
    step = int(0.4 * SR)
    p = np.array([np.mean(y[i:i + step] ** 2) * 2 for i in range(0, max(1, len(y) - step), step // 2)])
    p = p[p > p.max() * 0.03]
    return -0.7 + 10 * np.log10(p.mean() + 1e-12)
