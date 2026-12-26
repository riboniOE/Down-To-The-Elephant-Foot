"""All the music of the game: python3 tools/sound/score.py <folder> [name ...]

Every piece is made of phrases of about half a minute that begin and end in silence, so that the game can lay one over the end of the other,
leave pauses, and never needs a seam to fit. Four notes run through all of it: F sharp, E, B, D (`CALL`).
"""
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve

from band import SR, Desk, HOME, air, filtered, hall, loudness, note, read, tape

CALL = (66, 64, 59, 62)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
PHRASE, TAIL = 26.0, 7.0


def pad(d, notes, at, seconds, gain=0.09, voices=('cellos', 'violas', 'violins'), wide=0.6, low=2600, attack=3.6, release=4.2, hall=0.55):
    """A chord that fades in and out. Low notes go to the low strings."""
    for i, m in enumerate(notes):
        who = voices[0] if m < 55 else voices[1] if m < 67 else voices[2]
        d.play(who, m, at + i * 0.35, seconds - i * 0.2, gain * (1.15 if m < 50 else 0.9), wide * (i / max(1, len(notes) - 1) * 2 - 1), hall, attack, release, low)


def keys(d, line, gain=0.34, low=3400, who='piano', hall=0.5, pan=-0.12):
    """Single notes: when, which, and how loud."""
    for at, m, v in line:
        d.play(who, m, at, 6.5, gain * v * (0.94 + 0.12 * np.sin(at * 7)), pan + (m - 62) * 0.012, hall, 0.004, 2.5, low)


def day():
    """Option A, "Forty Springs": open, slow, warmer than the place deserves. Low strings far away, an old piano, much air between the notes."""
    f, e, b, dd = CALL
    chords = [
        (([47, 54, 61, 62, 66], [43, 50, 59, 62, 69])),
        (([38, 50, 57, 61, 66], [45, 52, 59, 61, 64])),
        (([43, 50, 57, 59, 66], [40, 52, 55, 62, 66])),
        (([38, 45, 57, 64, 66], [43, 50, 59, 62, 73])),
        (([47, 54, 57, 62, 64], [42, 49, 57, 61, 64])),
        (([43, 50, 59, 62, 66], [38, 50, 57, 62, 64])),
    ]
    tunes = [
        [(4, f, .9), (6.2, e, .7), (8.6, b, .85), (12.2, dd, .75), (17.4, 69, .6), (21, 74, .45)],
        [(6, 57, .7), (6.1, 73, .5), (11, 69, .7), (13.2, 71, .55), (15.4, f, .75), (21.5, e, .5)],
        [(3.2, b, .8), (5.2, dd, .7), (7.4, f, .9), (10.8, 71, .7), (16.6, 69, .6), (18.4, f, .6), (22, dd, .5)],
        [(8, f, .7), (10.2, e, .6), (12.6, 57, .8), (19, 78, .35), (19.7, 76, .3)],
        [(4.4, 74, .5), (6.6, 71, .6), (9, 69, .6), (14, f, .8), (16.2, e, .7), (18.6, b, .8)],
        [(3, f, .9), (5.2, e, .75), (7.6, b, .9), (11.2, dd, .85), (16.4, 57, .7), (16.5, 66, .5), (22, 50, .7)],
    ]
    for k, (pair, tune) in enumerate(zip(chords, tunes)):
        d = Desk(PHRASE + TAIL)
        for i, c in enumerate(pair):
            pad(d, c, i * 12.6, 11.5)
            d.play('bass', c[0] - 12 if c[0] >= 42 else c[0], i * 12.6 + 0.6, 11, 0.075, 0.1, 0.4, 3, 4, 500)
        keys(d, tune)
        # One voice of a wind instrument now and then, as if somebody else were out there.
        if k == 2:
            for at, m, s in ((12.4, 74, 3.2), (15.4, 73, 2), (17.6, 69, 5)):
                d.play('flute', m, at, s, 0.05, 0.45, 0.9, 0.35, 1.2, 2400)
        if k == 5:
            for at, m, s in ((13, 54, 3.5), (16.6, 57, 3), (19.8, 62, 4.4)):
                d.play('horn', m, at, s, 0.06, -0.4, 0.95, 0.5, 1.6, 1500)
        x = d.mix(5.2, 3000) + air([hz(62), hz(69), hz(76)], PHRASE + TAIL) * 0.035
        yield tape(x, 0.0011, 8000)


def wheel():
    """Option B, "The Wheel That Never Turned": a music box and a harp in a slow waltz, on a tape that has lain in the damp. Homesick rather than frightening."""
    beat = 0.92
    bars = [
        ([45, 57, 60, 64], [76, None, 72]), ([41, 53, 57, 60], [69, None, None]), ([48, 55, 60, 64], [67, 69, 72]), ([43, 55, 59, 62], [71, None, None]),
        ([45, 57, 60, 64], [72, None, 76]), ([50, 53, 57, 62], [77, 76, 74]), ([41, 53, 57, 60], [72, None, 69]), ([40, 52, 56, 59], [71, None, None]),
    ]
    order = [range(0, 8), (4, 5, 6, 7, 0, 1, 2, 3), (0, 3, 4, 1, 5, 6, 2, 3), (6, 1, 2, 3, 4, 5, 6, 7), (4, 1, 2, 7, 0, 5, 6, 7), (0, 1, 6, 1, 0, 5, 6, 0)]
    for k, bars_now in enumerate(order):
        d = Desk(PHRASE + TAIL)
        for b, i in enumerate(bars_now):
            chord, tune = bars[i]
            t = 1.2 + b * beat * 3.1
            slow = 1 + 0.02 * b
            d.play('harp', chord[0], t, 5, 0.2, -0.3, 0.5, 0.004, 1.5, 2600)
            if not (k == 3 and b < 4):
                d.play('harp', chord[2], t + beat * slow, 4, 0.11, -0.1, 0.5, 0.004, 1.5, 2600)
                d.play('harp', chord[3], t + 2 * beat * slow, 4, 0.1, 0.1, 0.5, 0.004, 1.5, 2600)
            for j, m in enumerate(tune):
                if m and (k not in (1, 5) or b % 2 == 0):
                    d.play('glock', m + 12, t + j * beat * slow + 0.02, 3, 0.05, 0.25, 0.7, 0.002, 1.2, 5200)
            if k in (0, 2, 4, 5):
                pad(d, chord[1:], t - 0.6, beat * 3.1, 0.035, attack=1.4, release=2.2, low=1800)
        x = d.mix(3.6, 2600)
        yield tape(x, 0.0042, 5200, 0.6)


def hymn():
    """Option C, "For Those Who Stayed": soft pipes, a few cellos, and a horn far off. The most solemn one, close to a church song."""
    chords = [[(47, 54, 62, 66), (43, 55, 62, 67), (50, 57, 62, 66), (45, 57, 61, 64)], [(47, 54, 62, 69), (52, 55, 59, 67), (54, 57, 61, 66), (47, 54, 59, 62)],
              [(43, 55, 59, 62), (50, 54, 57, 66), (52, 55, 59, 64), (54, 58, 61, 66)], [(47, 54, 59, 62), (45, 52, 61, 64), (43, 50, 59, 66), (47, 54, 59, 62)]]
    song = [[(1, 54, 3.4), (4.6, 52, 1.8), (6.6, 47, 5), (13, 50, 4), (17.6, 52, 5)], [(7, 59, 2.6), (9.8, 57, 2), (12, 55, 5), (18.4, 54, 5)],
            [(1, 47, 2.6), (3.8, 50, 2.4), (6.4, 54, 5.4), (13, 55, 2.6), (15.8, 52, 2.2), (18.4, 49, 5)], [(1, 54, 3.4), (4.6, 52, 1.8), (6.6, 47, 5), (13, 50, 4), (17.6, 47, 6)]]
    for k in range(4):
        d = Desk(PHRASE + TAIL)
        for i, c in enumerate(chords[k]):
            t = 0.5 + i * 6.2
            for j, m in enumerate(c):
                # Clarinets and low flutes with the top taken off sound much like the quiet pipes of an organ.
                d.play('clarinet' if m < 62 else 'flute', m, t, 5.9, 0.06, -0.5 + j * 0.33, 0.8, 0.5, 1.6, 1700)
            d.play('bass', c[0] - 12 if c[0] > 44 else c[0], t, 6, 0.09, 0, 0.5, 0.8, 1.8, 420)
        for at, m, s in song[k]:
            d.play('cellos', m, at, s, 0.17, 0.2, 0.6, 0.5, 1.3, 2600)
        if k in (1, 3):
            for at, m, s in ((14, 66, 3), (17, 64, 2.4), (19.6, 62, 4)):
                d.play('horn', m - 12, at, s, 0.07, -0.5, 1, 0.5, 1.6, 1300)
        yield tape(d.mix(6.0, 2600), 0.0008, 7000)


def still():
    """Option D, "Background Count": hardly music. Wind in wires, metal that rings by itself, one low note, and now and then a string."""
    gong = 'VSCO 1 Percussion/varMetal/Gong/'
    cymbal = 'VSCO 1 Percussion/varMetal/Cymbals/susp/'
    def slow(path, by, seconds):
        x = read(path)
        n = min(int(seconds * SR), int((len(x) - 2) * by))
        t = np.arange(n) / by
        i = t.astype(int)
        y = x[i] * (1 - (t - i))[:, None] + x[i + 1] * (t - i)[:, None]
        e = np.minimum(1, np.minimum(np.arange(n) / (0.35 * n), (n - np.arange(n)) / (0.4 * n)))
        return y / (np.abs(y).max() + 1e-9) * (np.sin(e * np.pi / 2) ** 2)[:, None]
    plans = [
        (('gong_scrape_1.wav', gong, 3.0, 3), ('gong_hit_pp.wav', gong, 2.2, 13), 38, [(9, 69), (18, 66)]),
        (('susp_FX_scrape_1.wav', cymbal, 4.0, 6), ('gong_hit_p.wav', gong, 2.6, 15), 36, [(5, 62), (20, 74)]),
        (('gong_scrape_2.wav', gong, 3.4, 2), ('gong_hit_ppp.wav', gong, 2.0, 11), 33, [(14, 57), (15.5, 68)]),
        (('susp_FX_scrape_2.wav', cymbal, 4.5, 8), ('gong_hit_pp.wav', gong, 3.0, 2), 38, [(12, 66), (14.4, 64), (17, 59), (20.6, 62)]),
    ]
    for (scrape, a, by, at), (hit, b, by2, at2), root, few in plans:
        d = Desk(PHRASE + TAIL)
        d.add(filtered(slow(a + scrape, by, 18), 'lowpass', 1800), at, 0.09, -0.5, 1)
        d.add(filtered(slow(b + hit, by2, 17), 'lowpass', 900), at2, 0.16, 0.4, 0.9)
        d.play('bass', root, 1, 24, 0.12, 0, 0.4, 7, 6, 300)
        d.play('cellos', root + 19, 5, 15, 0.035, 0.5, 0.9, 6, 6, 1200)
        for t, m in few:
            d.play('violin', m + 12, t, 4.5, 0.02, 0.6 if m % 2 else -0.6, 1, 1.8, 2.5, 3000)
        yield d.mix(6.5, 2400) + air([hz(root + 24), hz(root + 31.05)], PHRASE + TAIL, 8, 9) * 0.05


def deep():
    """Under the ground and at night: the same four notes, but low, far apart, and with nothing warm beneath them."""
    roots = [35, 34, 38, 33]
    lines = [[(6, 54, .8), (9.5, 52, .6), (14, 47, .8)], [(8, 50, .7), (17, 53, .5), (17.2, 41, .7)], [(5, 47, .8), (9, 50, .6), (19, 49, .7)], [(11, 54, .6), (13.5, 52, .5), (17, 47, .7), (21.5, 50, .5)]]
    for k, (root, line) in enumerate(zip(roots, lines)):
        d = Desk(PHRASE + TAIL)
        d.play('bass', root, 0.5, 24, 0.16, 0, 0.4, 5, 6, 260)
        d.play('cellos_trem', root + 12 if root > 35 else root + 24, 4 + k, 14, 0.04, -0.5, 0.9, 6, 6, 700)
        d.play('cellos', root + 25 if k % 2 else root + 19, 9, 13, 0.035, 0.5, 0.9, 6, 6, 900)
        keys(d, line, 0.3, 1500, 'piano', 0.9)
        rumble = filtered(filtered(np.random.default_rng(k).standard_normal((d.n, 2)), 'lowpass', 90), 'highpass', 30)
        t = np.arange(d.n) / SR
        rumble *= (np.sin(np.clip(np.minimum(t / 7, (PHRASE + TAIL - t) / 7), 0, 1) * np.pi / 2) ** 2 * (0.7 + 0.3 * np.sin(t * 0.5 + k)))[:, None]
        yield d.mix(7.0, 1900) + rumble * 0.045 + air([hz(root + 24), hz(root + 30.1)], PHRASE + TAIL, 8, 8) * 0.03


BEAT = 60 / 92


def danger():
    """Something has seen the hero. Low bows and drums, eight bars at a time, that can begin and end at any moment."""
    def drum(d, at, name, gain, pan=0.0):
        x = read('Percussion/Timpani/' + name) if name.startswith('T') else read('VSCO 1 Percussion/drums/bass/' + name)
        x = x[int(np.argmax(np.abs(x).max(1) > np.abs(x).max() * 0.08)):][:int(2.6 * SR)]
        d.add(filtered(x / np.abs(x).max(), 'lowpass', 2200), at, gain, pan, 0.35)
    for k, roots in enumerate(((38, 38, 41, 37), (38, 36, 34, 33))):
        d = Desk(32 * BEAT + 5)
        for b, root in enumerate(roots):
            t = b * 8 * BEAT
            d.play('cellos_trem', root + 12, t, 8 * BEAT, 0.13, -0.35, 0.4, 0.25, 0.7, 2200)
            d.play('cellos_trem', root + 19 if b != 2 else root + 18, t, 8 * BEAT, 0.075, 0.35, 0.5, 0.6, 0.7, 2000)
            for i in range(16):
                if i % 8 in (0, 3, 6) or (k and i % 8 == 5):
                    d.add(filtered(note('cellos_loud', root, 0.16, 0.006, 0.16), 'lowpass', 1500), t + i * BEAT / 2, 0.3 if i % 8 == 0 else 0.2, 0.1, 0.3)
            drum(d, t, 'bdrum_ff_1.wav', 0.42)
            drum(d, t + 3 * BEAT / 2, 'bdrum_mp_1.wav', 0.26, 0.2)
            drum(d, t + 4 * BEAT, 'Timpani2_Hit_v3_rr1_Sum.wav', 0.2, -0.3)
            drum(d, t + 5.5 * BEAT, 'bdrum_mp_2.wav', 0.22, 0.2)
            if b == 3:
                for i in range(4):
                    drum(d, t + (6 + i / 2) * BEAT, 'Timpani3_Hit_v3_rr2_Sum.wav', 0.1 + 0.05 * i, -0.3)
            d.play('violins_trem', root + 37 if b % 2 else root + 36, t + 2 * BEAT, 6 * BEAT, 0.028, 0.6, 0.8, 1.6, 0.8, 4200)
        yield d.mix(2.8, 2600)


def brass(d, m, at, s, gain, pan=0.0, low=2600):
    d.play('horn', m, at, s, gain, pan, 0.6, 0.06, 0.9, low)
    d.play('horn_loud', m, at, s, gain * 0.45, pan, 0.6, 0.12, 0.9, low)


def hit(d, at, gain, name='bdrum_ff_1.wav'):
    x = read('VSCO 1 Percussion/drums/bass/' + name)
    x = x[int(np.argmax(np.abs(x).max(1) > np.abs(x).max() * 0.08)):][:int(3 * SR)]
    d.add(x / np.abs(x).max(), at, gain, 0, 0.4)


def swell(d, at, seconds, gain):
    """A cymbal that rises to a moment."""
    x = read('VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_p.wav')[:int(seconds * SR)][::-1]
    d.add(filtered(x / np.abs(x).max(), 'highpass', 500), at - len(x) / SR, gain, 0.2, 0.6)


def task():
    """One step of a task is done. Three low steps up in B minor, and a horn that stays on the last one."""
    d = Desk(5.6)
    for i, m in enumerate((47, 50, 54)):
        d.play('piano', m, i * 0.24, 3.4, 0.42, -0.15 + i * 0.12, 0.45, 0.004, 1.6, 1900)
        d.play('harp', m, i * 0.24, 3.2, 0.2, 0.25 - i * 0.12, 0.45, 0.003, 1.4, 1800)
    for m, p in ((47, -0.4), (54, 0.1), (62, 0.45)):
        d.play('cellos' if m < 57 else 'violas', m, 0.1, 2.7, 0.12, p, 0.5, 0.3, 2.0, 1700)
    d.play('bass', 35, 0.0, 2.6, 0.16, 0, 0.4, 0.06, 1.8, 480)
    brass(d, 54, 0.48, 1.9, 0.14, -0.3, 1300)
    hit(d, 0.48, 0.3, 'bdrum_mp_1.wav')
    # A ninth over the chord keeps it from sounding finished.
    d.play('piano', 61, 1.25, 3.2, 0.15, 0.2, 0.6, 0.004, 1.6, 2200)
    yield d.mix(3.4, 2300, 1.0)


def checkpoint():
    """Reached a checkpoint: safe for now, no more than that. Two low notes that fall to the ground note, over a dull thud."""
    d = Desk(3.4)
    for at, m, v in ((0, 54, 0.8), (0.2, 47, 1)):
        d.play('piano', m, at, 2.2, 0.46 * v, -0.1, 0.4, 0.004, 1.2, 1700)
        d.play('harp', m, at, 2.0, 0.22 * v, 0.15, 0.4, 0.003, 1.1, 1700)
    d.play('piano', 50, 0.2, 2.2, 0.2, 0.1, 0.45, 0.004, 1.2, 1700)
    d.play('cellos', 47, 0.15, 1.1, 0.08, -0.3, 0.5, 0.15, 1.2, 1200)
    hit(d, 0.2, 0.16, 'bdrum_mp_1.wav')
    yield d.mix(2.4, 2100, 0.9)


def mission():
    """A mission is complete: five seconds, with brass, a drum and a bright end."""
    d = Desk(8.2)
    swell(d, 0.9, 0.9, 0.12)
    for at, m, s in ((0, 57, 0.26), (0.3, 62, 0.26), (0.6, 64, 0.26), (0.9, 66, 2.9)):
        brass(d, m, at, s, 0.2, -0.3, 3200)
        d.play('trumpet', m + 12 if m + 12 < 80 else m, at, s, 0.06, 0.3, 0.7, 0.04, 0.8, 4200)
    for at, chord, s in ((0, (50, 57), 0.9), (0.9, (43, 50, 59, 62, 66), 1.4), (2.3, (38, 50, 57, 62, 66, 69), 2.6)):
        for i, m in enumerate(chord):
            who = 'cellos_loud' if m < 55 else 'violas' if m < 65 else 'violins_loud'
            d.play(who, m, at, s, 0.12, -0.5 + i * 0.2, 0.5, 0.08, 1.7, 4200)
    d.play('tuba', 43, 0.9, 1.3, 0.13, 0, 0.4, 0.05, 0.4)
    d.play('tuba', 38, 2.3, 2.3, 0.15, 0, 0.4, 0.05, 1.4)
    for i, m in enumerate((62, 66, 69, 74, 78, 81, 86)):
        d.play('harp', m, 2.3 + i * 0.07, 3, 0.16, -0.4 + i * 0.13, 0.5, 0.003, 1.5)
    d.play('glock', 90, 2.75, 3, 0.07, 0.3, 0.7, 0.002, 1.4)
    hit(d, 0.9, 0.36)
    hit(d, 2.3, 0.42)
    yield d.mix(3.4, 5200, 0.9)


def chapter():
    """The end of a chapter: the call as it is, played by everybody, and a long breath."""
    d = Desk(13.5)
    swell(d, 0.7, 0.7, 0.1)
    for (at, s), m, chord in zip(((0.7, 1.5), (2.2, 0.9), (3.1, 2.3), (5.4, 4.0)), CALL, ((47, 54, 62), (45, 52, 61), (43, 55, 59), (38, 50, 57, 62, 69))):
        brass(d, m, at, s, 0.18, -0.3, 2800)
        d.play('violins_loud', m + 12, at, s, 0.07, 0.4, 0.6, 0.15, 1.2, 4200)
        for i, c in enumerate(chord):
            d.play('cellos_loud' if c < 55 else 'violas', c, at, s, 0.11, -0.5 + i * 0.3, 0.5, 0.12, 1.4, 3600)
        d.play('bass', chord[0] if chord[0] < 45 else chord[0] - 12, at, s, 0.12, 0, 0.4, 0.1, 1.2, 600)
    hit(d, 0.7, 0.34)
    hit(d, 5.4, 0.4)
    for at, m, v in ((7.4, 74, .6), (8.2, 69, .5), (9, 66, .5), (9.8, 62, .5)):
        d.play('piano', m, at, 3.4, 0.4 * v, 0, 0.6, 0.004, 1.5, 3800)
    yield d.mix(5.0, 4200, 1.0)


def title():
    """The name of the game appears: a blow, and the call out of the depth."""
    d = Desk(11)
    hit(d, 0, 0.6, 'bdrum_fff_1.wav')
    for m, p in ((26, 0), (38, -0.3), (45, 0.3)):
        d.play('bass' if m < 40 else 'cellos_loud', max(m, 30), 0, 6, 0.2, p, 0.5, 0.05, 3, 900)
    d.play('tuba', 38, 0, 4.4, 0.16, 0, 0.5, 0.05, 2)
    d.play('cellos_trem', 50, 0.4, 5.6, 0.07, -0.4, 0.6, 1.5, 2.5, 2400)
    for at, m, s in ((1.2, 54, 1.0), (2.2, 52, 0.7), (2.9, 47, 1.5), (4.4, 50, 2.6)):
        brass(d, m, at, s, 0.17, -0.2, 1900)
    yield d.mix(6.0, 2600, 1.0)


def dead():
    """The hero falls."""
    d = Desk(9)
    hit(d, 0, 0.45, 'bdrum_f_1.wav')
    for m, p in ((38, -0.3), (45, 0.2), (53, 0.4), (56, -0.5)):
        d.play('cellos', m, 0.1, 4, 0.14, p, 0.7, 0.4, 3, 1300)
    keys(d, [(1.4, 54, .8), (2.5, 52, .7), (3.8, 46, .8)], 0.4, 1800, hall=0.8)
    yield d.mix(5.5, 2000, 1.0)


# How loud each one is made, in LUFS. The background is far below the voices, which lie near -18.
LEVEL = {'day': -27, 'wheel': -27, 'hymn': -27, 'still': -28, 'deep': -28, 'danger': -22, 'checkpoint': -22, 'task': -19, 'mission': -17, 'chapter': -18, 'title': -17, 'dead': -20}
PIECES = {f.__name__: f for f in (day, wheel, hymn, still, deep, danger, checkpoint, task, mission, chapter, title, dead)}


def write(name, folder):
    parts = list(PIECES[name]())
    # One measure for the whole piece, so that its quiet phrases stay quiet.
    gain = 10 ** ((LEVEL[name] - loudness(np.concatenate(parts))) / 20)
    for i, x in enumerate(parts):
        x = x * gain
        fade = int(0.4 * SR)
        x[-fade:] *= np.linspace(1, 0, fade)[:, None]
        peak = np.abs(x).max()
        if peak > 0.89:
            x *= 0.89 / peak
        path = os.path.join(folder, f'{name}-{i + 1}' if len(parts) > 1 else name)
        sf.write(path + '.wav', x, SR, subtype='PCM_24')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path + '.wav', '-c:a', 'libmp3lame', '-b:a', '112k', '-ar', str(SR), '-map_metadata', '-1', path + '.mp3'], check=True)
        print(f'{name}-{i + 1}: {len(x) / SR:.1f} s, peak {np.abs(x).max():.2f}, {loudness(x):.1f} LUFS, {os.path.getsize(path + ".mp3") // 1024} KB', flush=True)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for piece in sys.argv[2:] or PIECES:
        write(piece, out)
