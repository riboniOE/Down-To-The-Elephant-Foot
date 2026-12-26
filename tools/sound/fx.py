"""The recorded sound effects: python3 tools/sound/fx.py <folder> [name ...]

Every recording used here is free of rights (CC0):
- guns from the Free Firearm Sound Library, https://github.com/buddingmonkey/FreeFirearmsSFXLibrary (`GUNS`: a copy of it),
- all else from Freesound, by way of FSD50K. A number is the number of the sound there: https://freesound.org/s/<number>.
  They are fetched into `FREESOUND` when they are missing.

`pack.py` puts the finished effects into the game.
"""
import os
import subprocess
import sys
import urllib.request

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 44100
GUNS = os.environ.get('GUNS', 'FreeFirearmsSFXLibrary')
FREESOUND = os.environ.get('FREESOUND', 'freesound')
SOURCE = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/dev/{}.wav'
rng = np.random.default_rng(26)


# ---- tools ----
def load(path):
    x, sr = sf.read(path, always_2d=True)
    x = x.mean(1)
    if sr != SR:
        x = resample_poly(x, SR // 100, sr // 100) if sr % 100 == 0 else np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
    return sosfilt(butter(2, 28, 'highpass', fs=SR, output='sos'), x)


_kept = {}


def fs(number, a=0.0, b=None, speed=1.0):
    """A piece of a recording from Freesound, from second `a` to `b`. Slower also means deeper."""
    if number not in _kept:
        path = os.path.join(FREESOUND, f'{number}.wav')
        if not os.path.exists(path):
            os.makedirs(FREESOUND, exist_ok=True)
            urllib.request.urlretrieve(SOURCE.format(number), path)
        _kept[number] = load(path)
    return cut(_kept[number], a, b, speed)


def gun(path, a=0.0, b=None, speed=1.0):
    if path not in _kept:
        _kept[path] = load(os.path.join(GUNS, path + '.wav'))
    return cut(_kept[path], a, b, speed)


def cut(x, a, b, speed):
    x = x[int(a * SR):None if b is None else int(b * SR)]
    if speed != 1:
        x = np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)
    x = x / (np.abs(x).max() + 1e-9)
    n = min(len(x) // 4, int(0.006 * SR))
    x[:n] *= np.linspace(0, 1, n)
    m = min(len(x) // 3, int(0.05 * SR))
    x[-m:] *= np.linspace(1, 0, m)
    return x


def shots(path, length=0.5, speed=1.0):
    """Every shot in a file, each from just before its crack."""
    gun(path)
    x = _kept[path]
    env = np.abs(x)
    out, i = [], 0
    while i < len(x):
        over = np.argmax(env[i:] > env.max() * 0.35)
        if env[i + over] <= env.max() * 0.35:
            break
        s = max(0, i + over - 60)
        out.append(cut(x, s / SR, s / SR + length, speed))
        i += over + int(1.5 * SR)
    return out


def eq(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def fade(x, life, power=1.0):
    """Dies away: after `life` seconds a third is left."""
    return x * np.exp(-(np.arange(len(x)) / SR / life) ** power)


def swell(x, up=0.1, down=0.2):
    n = np.arange(len(x)) / SR
    return x * np.clip(np.minimum(n / up, (len(x) / SR - n) / down), 0, 1)


def mix(*layers):
    """Layers of (sound, loudness, second at which it starts)."""
    layers = [(l + (0.0,) * (3 - len(l))) if isinstance(l, tuple) else (l, 1.0, 0.0) for l in layers]
    out = np.zeros(max(int(at * SR) + len(x) for x, _, at in layers))
    for x, g, at in layers:
        i = int(at * SR)
        out[i:i + len(x)] += x * g
    return out


def drive(x, much=2.0):
    """Louder until it bends."""
    x = x / (np.abs(x).max() + 1e-9)
    return np.tanh(x * much) / np.tanh(much)


def room(x, seconds=1.2, wet=0.25, dark=3000):
    n = int(seconds * SR)
    ir = eq(np.random.default_rng(3).standard_normal(n), 'lowpass', dark) * np.exp(-6.9 * np.arange(n) / n)
    ir[:int(0.012 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum())
    x = np.concatenate([x, np.zeros(n)])
    return x + fftconvolve(x, ir)[:len(x)] * wet


def tone(a, b, seconds, life=None, shape=np.sin):
    t = np.arange(int(seconds * SR)) / SR
    f = a * (b / a) ** (t / seconds)
    return fade(shape(2 * np.pi * np.cumsum(f) / SR), life or seconds / 3) * np.minimum(1, t / 0.002) * np.minimum(1, (seconds - t) / (seconds * 0.3))


def noise(seconds, lo, hi, life=None):
    x = eq(eq(rng.standard_normal(int(seconds * SR)), 'highpass', lo), 'lowpass', hi)
    return fade(x / np.abs(x).max(), life or seconds / 3)


def fall(x, much=0.6):
    """Sinks in pitch towards the end, as breath runs out."""
    n = len(x)
    speed = np.linspace(1, much, int(n / ((1 + much) / 2)))
    return np.interp(np.cumsum(speed), np.arange(n), x, right=0)


def loop(x, seconds, seam=2.0):
    """Goes round without a seam: the second half second and the last one are the same."""
    n, s = int(seconds * SR), int(seam * SR)
    x = x[:n + s].copy()
    k = np.sin(np.linspace(0, np.pi / 2, s))
    x[:s] = x[:s] * k + x[n:n + s] * k[::-1]
    return np.concatenate([x[:n], x[:SR]])


# ---- weapons ----
M = 'Master Tracks/'
P = 'Prepared SFX/'


def eagle():
    near = shots(P + '1911/A_42P', 0.4, 0.86) + shots(P + 'Smith & Wesson 642/V_27P', 0.4, 0.84)
    far = shots(P + '1911/A_34P', 2.0, 0.86) + shots(P + 'Smith & Wesson 642/V_22P', 2.0, 0.88)
    for i in range(3):
        yield mix((drive(near[i % len(near)], 2.8), 0.85), (tone(105, 38, 0.4, 0.12), 0.55), (fade(drive(far[i % len(far)], 6), 0.75), 0.9), (gun(M + '1911/A_17', 0.88, 1.05), 0.1, 0.09))


def gvozd():
    snap = shots(P + 'Ruger Mark III/R_35P', 0.3, 1.05)
    far = shots(P + 'Savage 10 .300 Blackout/T_17P', 1.3)
    for i in range(3):
        coil = tone(2600 + i * 90, 170, 0.16, 0.05, lambda p: np.sin(p + 1.4 * np.sin(p * 2.02)))
        yield mix((drive(snap[i % len(snap)], 2.4), 0.7), (coil, 0.42), (tone(150, 46, 0.24, 0.08), 0.6), (eq(gun(M + 'AR-15/D_13', 0.33, 0.55, 1 + i * 0.03), 'highpass', 400), 0.4, 0.03), (fade(drive(far[i % len(far)], 5), 0.45), 0.6),
                  (eq(fade(fs(341612, 0.1, 0.5, 1.6), 0.12), 'highpass', 700), 0.22, 0.02), (tone(1400, 3600, 0.22, 0.16), 0.035, 0.11))


def kuvalda():
    near = shots(P + 'Nova/O_21P', 0.45, 0.88) + shots(P + 'Model 12/K_22P', 0.45, 0.86)
    far = shots(P + 'Nova/O_17P', 2.2, 0.9) + shots(P + 'Model 12/K_17P', 2.2, 0.9)
    for i in range(3):
        yield mix((drive(near[i % len(near)], 3.5), 0.9), (tone(82, 30, 0.6, 0.18), 0.65), (fade(drive(far[i % len(far)], 6), 0.85), 1.0), (gun(M + 'Nova/O_6', 1.0, 1.48), 0.3, 0.4))


def groza():
    for i, a in enumerate((1.7, 2.3, 2.9, 3.4, 0.2)):
        zap = eq(fs(396240, a, a + 0.24, 0.9 + 0.08 * i), 'highpass', 260)
        yield mix((fade(drive(zap, 2.5), 0.11), 0.8), (fade(fs(341612, 0.4 + i * 0.3, 0.7 + i * 0.3, 0.8), 0.1), 0.45), (tone(1900 + 300 * (i % 3), 120, 0.1, 0.03), 0.18))


def samovar():
    yield mix((fs(13880, 0, 0.6, 0.7), 1.0), (tone(170, 44, 0.35, 0.12), 0.8), (eq(noise(0.35, 200, 1600, 0.1), 'lowpass', 1500), 0.5), (fs(235496, 0.42, 0.62, 1.1), 0.25, 0.02), (fade(gun(M + 'Mossberg/N_14', 0.5, 0.8, 0.8), 0.2), 0.3, 0.1))


def dry_eagle(): yield gun(M + '1911/A_19', 0.68, 0.95)
def dry_gvozd(): yield mix((gun(M + 'AR-15/D_16', 0.36, 0.6), 0.9), (tone(500, 240, 0.1, 0.04), 0.12))
def dry_kuvalda(): yield gun(M + 'Nova/O_8', 0.25, 0.6, 0.85)
def dry_groza(): yield mix((gun(M + 'AR-15/D_16', 0.36, 0.6, 0.8), 0.6), (fade(fs(396240, 0.2, 0.3), 0.03), 0.3, 0.03))


# A reload lasts as long as in `src/sim/weapons.ts`: the last clack falls just before the weapon is ready.
def reload_eagle():
    yield mix((gun(M + '1911/A_3', 1.12, 1.6), 0.7, 0.05), (fs(280205, 0.2, 0.5), 0.05, 0.35), (gun(M + '1911/A_4', 0.78, 1.15), 0.95, 0.76), (gun(M + '1911/A_17', 0.88, 1.2), 1.0, 1.32))


def reload_gvozd():
    yield mix((gun(M + 'AR-15/D_3', 1.42, 1.8), 0.7, 0.04), (gun(M + 'AR-15/D_4', 0.93, 1.6), 0.95, 0.42), (gun(M + 'AR-15/D_13', 0.33, 0.7), 1.0, 1.2), (tone(300, 1500, 0.3, 0.5), 0.05, 1.18))


def reload_kuvalda():
    yield mix((gun(M + 'Nova/O_4', 0.98, 1.3, 0.9), 0.9, 0.03), (gun(M + 'Mossberg/N_12', 0.48, 0.95), 0.65, 0.42), (gun(M + 'Nova/O_3', 1.28, 2.05), 0.75, 0.82), (gun(M + 'Nova/O_5', 1.0, 1.4, 0.9), 1.0, 1.56))


def reload_groza():
    whine = swell(tone(180, 1500, 0.95, 5, lambda p: np.sin(p) + 0.3 * np.sin(2 * p)), 0.4, 0.12)
    yield mix((gun(M + 'AK-47/C_11', 0.2, 0.75, 0.75), 0.8, 0.04), (gun(M + 'PPSh/P_6', 0.25, 0.9, 0.85), 0.95, 0.62), (whine, 0.11, 1.12), (swell(fs(341612, 0, 0.9, 1.2), 0.5, 0.1), 0.2, 1.2), (gun(M + 'PPSh/P_7', 0.45, 0.75), 0.7, 1.78))


def reload_samovar():
    yield mix((gun(M + 'AK-47/C_11', 0.2, 0.7, 0.8), 0.7, 0.03), (fs(235496, 0.42, 1.0, 0.95), 0.55, 0.45), (fs(235496, 1.2, 1.4, 0.8), 0.6, 0.86), (gun(M + 'Mossberg/N_14', 0.48, 0.9, 0.8), 1.0, 1.05))


def swap_eagle(): yield mix((fs(280205, 0.2, 0.45), 0.12), (gun(M + '1911/A_26', 0.16, 0.55), 0.9, 0.12))
def swap_gvozd(): yield mix((fs(280205, 1.2, 1.5), 0.12), (gun(M + 'AK-47/C_14', 0.2, 0.75), 0.9, 0.1))
def swap_kuvalda(): yield mix((fs(280205, 1.2, 1.5), 0.14), (gun(M + 'Nova/O_6', 1.0, 1.6, 0.92), 0.95, 0.1))
def swap_groza(): yield mix((gun(M + 'PPSh/P_8', 0.7, 1.15, 0.8), 0.9, 0.05), (swell(fs(341612, 0, 0.5, 1.2), 0.1, 0.3), 0.18, 0.2))
def swap_samovar(): yield mix((fs(235496, 0.42, 0.62, 0.9), 0.4), (gun(M + 'Mossberg/N_14', 0.48, 0.9, 0.75), 0.9, 0.08))
def swap_skatert(): yield mix((fs(378915, 1.95, 2.25, 0.7), 0.5), (tone(300, 900, 0.5, 0.3), 0.06))


def casing():
    for a, b in ((1.35, 2.3), (3.2, 4.0), (5.05, 5.95)):
        yield eq(fs(337233, a, b, 0.86), 'highpass', 900)


def flesh():
    yield mix((fs(360942, 0, 0.35), 0.7), (tone(130, 50, 0.12, 0.04), 0.4))
    yield mix((fs(361030, 0, 0.35, 1.1), 0.7), (tone(120, 50, 0.12, 0.04), 0.4))
    yield mix((fs(402402, 0, 0.35, 0.9), 0.6), (tone(140, 60, 0.12, 0.04), 0.4))


def hurt():
    """Claws on armour."""
    for i, (n, m) in enumerate(((13880, 13874), (13860, 13876))):
        yield mix((fs(n, 0, None, 0.8), 1.0), (fade(fs(m, 0, None, 0.8), 0.2), 0.6), (fade(eq(fs(202072, 0.6 + i * 0.3, 1.2 + i * 0.3, 1.1), 'highpass', 200), 0.2), 0.12, 0.05), (noise(0.2, 1200, 5000, 0.05), 0.25))


# ---- creatures ----
def breath():
    for a, b in ((0.25, 1.55), (1.6, 2.7), (4.25, 5.6)):
        yield swell(eq(fs(426229, a, b, 0.72), 'lowpass', 4200), 0.2, 0.4)


# Likho: something that was once a man.
def growl_likho():
    yield mix((fs(196718, 0.25, 2.1, 0.8), 0.6), (swell(fs(261149, 0, 1.8, 0.85), 0.2, 0.4), 0.7))
    yield mix((fs(196721, 0.35, 2.4, 0.74), 0.55), (swell(fs(261149, 2.25, 3.9, 0.8), 0.1, 0.5), 0.75))
    yield mix((swell(fs(20208, 3.6, 6.2, 0.95), 0.4, 0.8), 0.9), (fs(193759, 0.15, 1.3, 0.7), 0.35, 0.2))


def alert():
    for a, b, s in ((0.45, 2.4, 0.6), (0.3, 2.2, 0.55)):
        yield room(mix((fs(233155 if s == 0.6 else 233152, a, b, s), 0.7), (drive(fs(320345, 2.95, 5.1, 0.85), 2), 0.6, 0.12), (fs(196723, 0.1, 2.2, 0.7), 0.4, 0.05)), 1.4, 0.3)


def hurt_likho():
    yield mix((fs(233173, 0.7, 1.5, 0.72), 0.9), (fs(193759, 0.15, 0.6, 0.75), 0.4))
    yield mix((fs(233187, 0.1, 0.8, 0.65), 0.9), (fs(261149, 2.3, 2.8, 0.9), 0.5))


def dead_likho(): yield mix((fall(fs(233155, 0.45, 2.4, 0.62), 0.5), 0.8), (fall(fs(261149, 0, 1.8, 0.8), 0.6), 0.6, 0.2), (fs(13880, 0, None, 0.7), 0.6, 2.3))


# Leshy: wood that walks.
def creak():
    for a, b in ((0.6, 1.25), (4.1, 4.65), (5.5, 6.1)):
        yield room(mix((fs(159645, a, b, 0.5), 0.9), (swell(fs(202072, 0.5, 1.6, 0.8), 0.4, 0.6), 0.06)), 0.8, 0.15)


def growl_leshy():
    for a, b in ((0.0, 2.9), (0.9, 2.9)):
        yield mix((swell(fs(202072, a, b, 0.62), 0.4, 0.8), 0.8), (eq(fs(159645, 4.1, 5.0, 0.5), 'lowpass', 4000), 0.5, 0.3))


def hurt_leshy():
    yield mix((fs(159645, 4.2, 4.5, 0.6), 0.9), (fs(13880, 0, 0.4, 0.9), 0.5))
    yield mix((fs(159645, 5.8, 6.1, 0.55), 0.9), (fs(13860, 0, None, 0.8), 0.5))


def dead_leshy(): yield room(mix((eq(fs(159645, 3.9, 6.3, 0.62), 'lowpass', 5000), 0.8), (fall(fs(202072, 0.3, 2.8, 0.7), 0.5), 0.6, 0.3), (fs(13880, 0, None, 0.5), 1.0, 3.1), (fs(202102, 3.6, 4.6, 0.7), 0.35, 3.1)), 1.0, 0.2)


# The night hag: a call that is almost a voice.
def wail():
    yield room(mix((fs(104031, 0.35, 4, 0.62), 0.8), (swell(fs(146964, 0.2, 4.6, 0.8), 1, 1.5), 0.2, 0.3)), 2.4, 0.6)
    yield room(mix((fs(384213, 1.9, 3.3, 0.55), 0.8), (swell(fs(146965, 0.45, 3.4, 0.9), 0.6, 1), 0.2, 0.2)), 2.4, 0.6)
    yield room(fs(219663, 0, 3.3, 0.6), 2.4, 0.6)


def hurt_hag():
    yield room(mix((fs(146972, 0.3, 1.2, 0.8), 0.9), (fs(389708, 1.2, 1.9), 0.3)), 0.9, 0.25)
    yield room(fs(384213, 0.6, 1.1, 0.72), 0.9, 0.3)


def dead_hag(): yield room(mix((fall(fs(104031, 0.35, 4.2, 0.85), 0.45), 0.7), (fall(fs(146965, 0.45, 4.0, 0.7), 0.5), 0.6, 0.1)), 2.6, 0.6)


# Vodyanoy: a throat full of water.
def gurgle():
    yield mix((fs(317654, 0.2, 0.8, 0.55), 0.9), (swell(fs(261149, 0, 1.2, 0.7), 0.3, 0.6), 0.3))
    yield mix((fs(411761, 6.1, 7.1, 0.55), 0.8), (swell(fs(196718, 0.3, 1.8, 0.62), 0.3, 0.6), 0.35))
    yield mix((swell(fs(332658, 2, 3.4, 0.5), 0.3, 0.8), 0.8), (fs(209576, 0, 1.05, 0.6), 0.5))


def hurt_vodyanoy():
    yield mix((fs(345731, 0.95, 1.7, 0.75), 0.9), (fs(209576, 0.05, 0.4, 0.7), 0.5))
    yield mix((fs(233173, 0.7, 1.5, 0.6), 0.8), (fs(411761, 5.5, 6.0, 0.6), 0.6))


def dead_vodyanoy(): yield mix((fall(fs(345731, 0.95, 1.75, 0.5), 0.6), 0.9), (swell(fs(332658, 4, 7, 0.55), 0.3, 2), 0.7, 0.5), (fs(317654, 0.2, 0.8, 0.45), 0.7, 2.2))


# The Khort pack.
def howl():
    yield room(fs(378334, 0.3, 6.5, 0.92), 2.4, 0.5)
    yield room(mix((fs(398430, 0.9, 5.4, 0.86), 0.8), (fs(399184, 0, 3.3, 0.62), 0.35, 0.9)), 2.4, 0.5)
    yield room(mix((fs(399184, 0, 3.3, 0.66), 0.7), (fs(378334, 1.5, 6.4, 1.05), 0.55, 0.7)), 2.4, 0.5)


def bark():
    for n, a, b, s in ((420448, 0, 0.42, 0.74), (420450, 0, 0.6, 0.76), (155309, 0.07, 0.9, 0.7), (420450, 0, 0.5, 0.68)):
        yield mix((drive(fs(n, a, b, s), 2.4), 0.9), (fade(fs(429124, 0.25, 0.75, 1.0), 0.15), 0.35, 0.02))


def growl_khort():
    for a, b in ((0.1, 2.0), (2.4, 3.7), (4.2, 6.1)):
        yield mix((swell(fs(341178, a, b, 0.8), 0.15, 0.3), 0.8), (swell(fs(395921, a, b, 0.75), 0.2, 0.3), 0.5))


def yelp():
    for a, b in ((0.05, 0.6), (0.62, 1.3), (1.62, 2.6)):
        yield eq(fs(276085, a, b, 0.86), 'highpass', 260)


def dead_khort(): yield mix((fall(fs(155322, 0.15, 1.35, 0.85), 0.6), 0.9), (fs(13880, 0, None, 0.9), 0.5, 1.25))


# Guards: soldiers who are still on duty, behind a mask.
def growl_guard():
    for a, b in ((0.3, 2.6), (3.0, 5.4)):
        yield eq(eq(drive(swell(fs(377337, a, b, 0.78), 0.3, 0.5), 2), 'highpass', 160), 'lowpass', 2300)


def hurt_guard():
    yield eq(fs(193759, 0.15, 0.6, 0.82), 'lowpass', 2600)
    yield eq(fs(193759, 0.55, 1.1, 0.8), 'lowpass', 2600)


def dead_guard(): yield mix((eq(fall(fs(196721, 0.35, 2.6, 0.9), 0.6), 'lowpass', 2400), 0.8), (fs(13880, 0, None, 0.8), 0.7, 1.9), (fade(fs(13874, 0, None, 0.8), 0.3), 0.35, 1.95))


# The Nav: a bird without feathers.
def screech():
    for a, b, s in ((0.4, 0.85, 0.62), (1.3, 1.75, 0.7), (2.25, 2.75, 0.56)):
        yield room(mix((fs(198776, a, b, s), 0.8), (fs(332726, 3.95, 4.7, 0.85), 0.4)), 1.4, 0.3)


def flap():
    yield mix((fs(164475, 0.85, 2.2, 0.75), 0.9), (eq(fs(280205, 1, 2.6, 0.8), 'lowpass', 900), 0.5))
    yield mix((fs(164475, 0.95, 2.6, 0.82), 0.9), (eq(fs(280205, 4, 5.6, 0.8), 'lowpass', 900), 0.5))


def hurt_nav():
    yield fs(365141, 0.0, 0.5, 1.15)
    yield fs(198776, 0.4, 0.7, 0.62)


def dead_nav(): yield mix((fall(fs(233178, 0.4, 1.7, 1.0), 0.45), 0.8), (fs(164475, 0.9, 2.0, 0.9), 0.5, 0.4), (fs(13860, 0, None, 0.7), 0.8, 1.7))


# Kikimora: too many joints.
def chitter():
    for k, (a, b) in enumerate(((0.8, 1.4), (2.6, 3.2), (4.3, 4.9))):
        clicks = [(eq(fs(202102, 1 + (i * 0.37 + k) % 3.5, 1.04 + (i * 0.37 + k) % 3.5, 1.2), 'highpass', 900), 0.5 + 0.4 * (i % 3 == 0), 0.05 * i + 0.012 * (i % 2)) for i in range(11)]
        yield mix(*clicks, (swell(eq(fs(154637, a if k < 2 else 2.35, b, 1.35), 'highpass', 500), 0.05, 0.2), 0.45, 0.08))


def growl_kikimora():
    yield mix((swell(fs(154637, 0.2, 2.1, 1.1), 0.1, 0.4), 0.8), (eq(fs(202102, 2, 3.4), 'highpass', 1200), 0.18))
    yield mix((swell(fs(154637, 4.6, 6.1, 1.15), 0.1, 0.4), 0.8), (eq(fs(202102, 3, 4.2), 'highpass', 1200), 0.18))


def hurt_kikimora():
    yield fs(389708, 1.2, 1.85, 1.1)
    yield mix((fs(154637, 2.35, 2.8, 1.2), 0.9), (fs(202102, 3.0, 3.3), 0.3))


def dead_kikimora(): yield mix((fall(fs(154637, 5.6, 7.3, 1.0), 0.5), 0.9), (fs(202102, 3.4, 4.8, 0.9), 0.4, 1.3))


def spit():
    yield mix((fs(352391, 1.14, 1.5, 0.75), 0.9), (fs(411034, 0.0, 0.3, 1.0), 0.3))
    yield mix((fs(352389, 1.14, 1.5, 0.72), 0.9), (fs(411034, 0.4, 0.7, 1.0), 0.3))


def splat():
    yield mix((fs(360942, 0, 0.4, 0.85), 0.9), (swell(eq(fs(269111, 1, 2), 'highpass', 2000), 0.05, 0.8), 0.16, 0.05))
    yield mix((fs(402402, 0, 0.35, 0.75), 0.9), (swell(eq(fs(269111, 1.6, 2.6), 'highpass', 2000), 0.05, 0.8), 0.16, 0.05))


# Volot: concrete, and something behind it.
def roar():
    yield room(mix((drive(fs(326743, 6.2, 7.9, 0.66), 2.5), 0.8), (swell(fs(410343, 1.4, 4.2, 0.85), 0.2, 0.8), 0.8), (tone(58, 34, 2.2, 1.2), 0.3)), 2.0, 0.4, 1800)
    yield room(mix((drive(fs(326743, 3.35, 4.7, 0.6), 2.5), 0.8), (swell(fs(53760, 0.1, 2.6, 0.7), 0.1, 0.8), 0.7), (tone(54, 32, 2.2, 1.2), 0.3)), 2.0, 0.4, 1800)


def growl_volot():
    yield mix((swell(fs(410343, 1.4, 4.4, 0.75), 0.3, 1), 0.9), (swell(fs(20208, 4, 6.5, 0.7), 0.4, 1), 0.4))
    yield mix((swell(fs(53759, 0.1, 1.5, 0.6), 0.2, 0.6), 0.9), (swell(fs(202072, 0.3, 2.4, 0.7), 0.3, 0.6), 0.4))


def stomp(): yield mix(*[l for at in (0, 0.4, 0.75) for l in ((fs(13880, 0, None, 0.55), 0.9, at), (tone(74, 26, 0.4, 0.14), 0.7, at), (noise(0.3, 200, 2400, 0.08), 0.2, at + 0.02))])


def hurt_volot():
    yield mix((fs(53760, 1.55, 2.3, 0.7), 0.9), (fs(13874, 0, None, 0.6), 0.3))
    yield mix((drive(fs(326743, 0.3, 0.9, 0.7), 2), 0.9), (fs(13876, 0, None, 0.6), 0.3))


def dead_volot(): yield room(mix((fall(fs(53760, 0.1, 2.65, 0.62), 0.5), 0.9), (swell(fs(410343, 1.4, 5.0, 0.7), 0.3, 1.5), 0.6, 0.4), (fs(13880, 0, None, 0.4), 1.0, 3.4), (tone(60, 22, 0.9, 0.3), 0.9, 3.4)), 1.6, 0.35, 1800)


# Anchutka: small, quick, full of gas. An adult's laugh, sped up.
def giggle():
    for n, a, b, s in ((252234, 0, None, 1.0), (235167, 0, None, 1.0), (235165, 0, None, 1.1), (223851, 0.5, 2.0, 1.25)):
        yield room(fs(n, a, b, s), 0.5, 0.2)


def hurt_anchutka():
    yield fs(235926, 1.45, 1.9, 1.5)
    yield fs(235926, 3.8, 4.2, 1.6)


def dead_anchutka(): yield mix((fall(fs(235926, 0.5, 1.2, 1.3), 0.5), 0.8), (fs(361030, 0, 0.5, 0.9), 0.7, 0.35))


def fizz(): yield mix((swell(eq(fs(269111, 0.4, 3.0, 1.4), 'highpass', 900), 1.2, 0.05), 0.8), (swell(tone(240, 1500, 1.0, 9), 0.7, 0.05), 0.18, 0.4))


def pop():
    yield mix((fs(361030, 0, None, 0.7), 0.8), (tone(180, 34, 0.45, 0.13), 0.9), (noise(0.7, 200, 3000, 0.16), 0.5), (fs(402402, 0, 0.5, 0.6), 0.5, 0.08))
    yield mix((fs(360942, 0, None, 0.65), 0.8), (tone(160, 32, 0.45, 0.13), 0.9), (noise(0.7, 200, 3000, 0.16), 0.5), (fs(402402, 0, 0.5, 0.7), 0.5, 0.06))


# ---- the Zone ----
def wind():
    a, b, c = fs(371719, 0.3, 13.8, 0.62), fs(407012, 0.3, 13.4, 0.6), fs(380941, 0, 18, 0.85)
    yield loop(mix((swell(a, 0.1, 1), 0.6), (swell(b, 0.1, 1), 0.35), (swell(c, 0.1, 1), 0.3)), 18)


def gust():
    yield swell(fs(422863, 0.4, 7.5, 0.85), 2, 2.5)
    yield swell(fs(45642, 0, 11, 1.1), 3, 4)


def metal():
    """A mast, a sheet of roof, a gate, somewhere."""
    yield room(swell(eq(fs(172407, 0.2, 3.4, 0.42), 'lowpass', 2200), 0.8, 2.5), 3.5, 0.9, 1800)
    yield room(eq(fs(175410, 0, 1.3, 0.5), 'lowpass', 2400), 3.5, 0.9, 1800)
    yield room(eq(fs(399449, 0, 1.6, 0.6), 'lowpass', 2000), 3.5, 0.9, 1800)
    yield room(eq(fs(274085, 0.45, 1.5, 0.45), 'lowpass', 1800), 3.5, 0.9, 1600)


# Loudest value. What is quieter in the world is quieter here.
PEAK = {'eagle': 0.97, 'kuvalda': 0.97, 'gvozd': 0.9, 'groza': 0.6, 'casing': 0.3, 'flesh': 0.55, 'breath': 0.4, 'wind': 0.5, 'gust': 0.45, 'metal': 0.45}


def trimmed(x):
    """Without silence at both ends."""
    over = np.flatnonzero(np.abs(x) > np.abs(x).max() * 0.004)
    x = x[max(0, over[0] - 20):over[-1] + 1].copy()
    n = min(len(x) // 4, int(0.04 * SR))
    x[-n:] *= np.linspace(1, 0, n)
    return x


EFFECTS = [n for n, f in list(globals().items()) if callable(f) and getattr(f, '__module__', '') == __name__ and f.__code__.co_argcount == 0 and f.__name__ != 'mix']

if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for name in sys.argv[2:] or EFFECTS:
        for i, x in enumerate(globals()[name]()):
            x = x if name == 'wind' else trimmed(x)
            x = x / np.abs(x).max() * PEAK.get(name, 0.9 if name.startswith(('roar', 'alert', 'dead', 'howl', 'pop')) else 0.8)
            sf.write(os.path.join(out, f'{name}-{i + 1}.wav'), x, SR, subtype='PCM_16')
    print(len(EFFECTS), 'effects')
