"""Records every spoken line of the game with the open voice model Kokoro-82M (Apache 2.0).

  node tools/voice-lines.mjs lines.json
  pip install kokoro-onnx scipy pyworld 'setuptools<80'        (and ffmpeg)
  Download kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 into MODEL
  For the Russian lines: pip install sherpa-onnx, and unpack sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2 from
  https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models into MODEL/russian
  python tools/voices.py record MODEL lines.json CACHE 0 4     (0 of 4; start 1, 2 and 3 beside it)
  python tools/voices.py pack lines.json CACHE                 (writes public/voices and src/voices.json)

CACHE keeps finished recordings, so that only changed lines are recorded again.
"""
import hashlib, json, os, re, subprocess, sys
import numpy as np

SR = 24000
RATE = '40k'
PACK = 900_000

# ---------- Who sounds like what: voice, speed, effect ----------
CAST = {
    'VERA': ('bf_emma', .95, 'radio'),
    'SUIT': ('am_michael', .92, 'suit'),
    'THE VOICE': ('af_nicole', .95, 'near'),
    'PILOT': ('am_fenrir', 1.05, 'pilot'),
    'THE DOCTOR': ('bm_lewis', .9, 'tape'),
    'LOUDSPEAKER': ('af_kore', .88, 'horn'),
    'NIGHT SHIFT': ('bm_daniel', .95, 'ghost'),
    'TEAM LEADER': ('am_adam', 1.1, 'harsh'),
    'TEAM': ('am_adam', 1.1, 'harsh'),
    'TEAM MEMBER': ('am_eric', 1.0, 'harsh'),
    'ALL TAPES': ('bm_lewis', .9, 'choir'),
}
# Whatever is found written down is read out by the suit.
PAPER = CAST['SUIT']
# Kokoro has no Russian. Those few lines are said by a woman of the model Supertonic 3.
RUSSIAN = 2


# Lines said in fear: how they are said, speed, how much higher, how much livelier, how much the voice shakes, and a gasp before them in seconds.
FEAR = {
    'One eye each,': ('One eye each… and all of them on us! My instruments are going!', 1.12, 1.10, 1.25, .006, 0),
    'No. No, no.': ('No! No, no! Not here! Hold on to something!', 1.18, 1.32, 1.5, .014, .3),
    'I cannot climb': ('I cannot climb, and I cannot stay! There is the crossroads, by the town sign! It is the best I can do!', 1.2, 1.24, 1.4, .012, .35),
    'This is as low': ('This is as low as I go! The suit will take the fall! Go!', 1.18, 1.3, 1.45, .01, .25),
}


def fear(line): return next((f for start, f in FEAR.items() if line['who'] == 'PILOT' and line['text'].startswith(start)), None)


def afraid(x, up, wide, shake, gasp):
    """Raises the voice, lets it jump more and shake a little, and gives it a strained edge."""
    import pyworld as pw
    from scipy.signal import butter, sosfilt
    x = np.asarray(x, float); f, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=500); sp = pw.cheaptrick(x, f, t, SR); ap = pw.d4c(x, f, t, SR)
    v = f > 0; mid = np.exp(np.log(f[v]).mean()); g = f.copy(); n = np.flatnonzero(v) * .005
    g[v] = mid * up * (f[v] / mid) ** wide * (1 + shake * np.sin(2 * np.pi * 7.3 * n))
    hz = np.linspace(0, SR / 2, sp.shape[1]); k = (up - 1) / .25; q = 1 + .04 * k
    sp = np.array([np.interp(hz / q, hz, s) for s in sp]) * (1 + np.clip((hz - 900) / 1600, 0, 1) * 1.6 * k)
    y = pw.synthesize(np.ascontiguousarray(g), np.ascontiguousarray(sp), ap, SR)
    if not gasp: return y
    m = int(gasp * SR); e = np.linspace(0, 1, m); air = sosfilt(butter(2, [700, 3800], 'band', fs=SR, output='sos'), np.random.default_rng(3).standard_normal(m))
    return np.concatenate([air * e ** 1.5 * np.minimum(1, (1 - e) * 8) * np.abs(y).max() * .16, np.zeros(int(.05 * SR)), y])


def cast(line):
    voice, speed, effect = CAST.get(line['who'], PAPER)
    if line['who'] == 'VERA' and line['clear']:
        # What speaks without static in these chapters is not Vera. At the very end it is.
        if line['chapter'] in ('road', 'yaniv'): effect = 'near'
        if line['chapter'] == 'dome': effect = 'dry'
    return voice, speed, effect


# ---------- How it is pronounced ----------
SAY = [
    (r'\bAZ-5\b', 'ay zed five'), (r'\b305/2\b', 'three oh five, two'), (r'\b1\.90 metres', 'one metre ninety'),
    (r'\b14:00\b', 'fourteen hundred'),
    (r'\b01:(\d\d):(\d\d)\b', r'one \1 and \2 seconds'), (r'\b01:(\d\d)\b', r'one \1'),
    ('Would Sapper please', 'Would Sapper, please,'), ('IT IS BLIND', 'It is blind'), ('RUN FOR YOUR LIFE', 'Run for your life'),
    ('[«»]', ''), ('’', "'"), ('–', ','), ('^…', ''),
]
SOUNDS = [
    ('pɹˈɪpɪˌ(a|æ)t', 'pɹˈɪpjət'), ('lˈɪk(ə|o)ʊ', r'lˈiːk\1ʊ'), ('jˈ(a|æ)nɪv', 'jˈɑːnɪv'), ('pˈeɪvəl', 'pˈɑːvəl'), ('ʒˈʌk', 'ʒˈuːk'),
    ('kˌeɪˈeɪtʃmˈɛlnɪtskˌɪi', 'kmɛlnˈɪtski'), ('nˈ(a|æ)v(z?)(?![əɪɚa-z])', r'nˈɑːv\2'), ('kˈɪkɪmˌɔːɹə', 'kɪkˈɪmɔːɹə'),
    ('kjˈuːv(a|æ)ldə', 'kuvˈɑːldə'), ('ɡɹˈ(ə|o)ʊzə', 'ɡɹəʊzˈɑː'), ('s(ˈ)(a|æ)muːvˌɑːɹ?', r'sˈ\2məvˌɑːɹ'), ('sk(ˈ)(a|æ)([tɾ])(ə|ɚ)t', 'skˈɑːtɛɹt'),
    ('vˈ(ɒ|ɑː)dɪˌ(a|æ)nɔɪ', 'vˌɒdjənˈɔɪ'), ('xmʲinʲˈitskʲij', 'xmʲilʲnʲˈitskʲij'),
]


def sounds(tokenizer, text, voice):
    lang = 'ru' if re.search('[а-я]', text) else 'en-gb' if voice[0] == 'b' else 'en-us'
    for a, b in SAY: text = re.sub(a, b, text)
    text = re.sub(r'(one )(\d\d)( and )(\d\d) seconds', r'\1\2\3\4 seconds', text)
    p = tokenizer.phonemize(text.strip(), lang)
    for a, b in SOUNDS: p = re.sub(a, b, p)
    return p


# ---------- Effects ----------
def effects():
    from scipy.signal import butter, fftconvolve, sosfilt
    rng = np.random.default_rng(7)
    bp = lambda x, lo, hi, o=4: sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
    lp = lambda x, f, o=2: sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
    norm = lambda x, p=.9: x / max(1e-6, np.abs(x).max()) * p
    noise = lambda n: rng.standard_normal(n)

    def verb(x, t, mix, hi):
        n = int(t * SR); ir = lp(noise(n) * np.exp(-6.9 * np.arange(n) / n), hi); ir /= np.sqrt((ir ** 2).sum())
        x = np.pad(x, (0, n)); return x + mix * fftconvolve(x, ir)[:len(x)]

    def warp(x, depth, rate):
        t = np.arange(len(x)); return np.interp(t + depth * np.sin(2 * np.pi * rate * t / SR), t, x)

    def radio(x, dirt=1.):
        x = np.pad(x, (int(.12 * SR), int(.12 * SR))); x = np.tanh(bp(norm(x), 320, 3300) * 3 * dirt) / 1.5
        x = x + bp(noise(len(x)), 1200, 4200) * (.012 + .02 * np.clip(lp(noise(len(x)), 2) * 60, 0, 1)) * dirt
        b = int(.11 * SR); x[:b] += bp(noise(b), 1500, 3500) * .16 * np.hanning(b); return x

    def pilot(x):
        x = radio(x, 1.3); t = np.arange(len(x)) / SR; return x + lp(noise(len(x)), 260) * .55 * (.4 + .6 * ((t * 12.5) % 1))

    def suit(x):
        x = norm(x); t = np.arange(len(x)) / SR; d = int(.006 * SR); y = x.copy(); y[d:] += .75 * x[:-d]; y[2 * d:] += .45 * x[:-2 * d]
        y = .72 * y + .4 * y * np.sin(2 * np.pi * 62 * t); return bp(np.round(norm(y) * 90) / 90, 140, 6500, 2)

    def near(x):
        x = norm(x); d = int(.021 * SR); y = x.copy(); y[d:] += .35 * lp(x, 2200)[:-d]; return verb(y, .9, .16, 3500)

    def horn(x):
        x = np.tanh(bp(norm(x), 420, 2900) * 3) / 1.4; n = int(1.1 * SR); x = np.pad(x, (0, n)); y = x.copy()
        for d, g in ((.19, .38), (.37, .22), (.61, .12)): k = int(d * SR); y[k:] += g * x[:-k]
        return verb(y, 1.4, .18, 2500)

    def tape(x):
        x = np.pad(norm(x), (int(.3 * SR), int(.3 * SR))); x = np.tanh(bp(warp(warp(x, 14, .7), 1.6, 7), 130, 4200, 2) * 1.8)
        return x + bp(noise(len(x)), 900, 7000) * .018

    def choir(x):
        # Forty recorders, not quite together.
        n = int(.35 * SR); y = np.zeros(len(x) + n)
        for _ in range(12):
            k = rng.uniform(.93, 1.07); v = np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x); s = int(rng.uniform(0, .08) * SR)
            v = v[:len(y) - s]; y[s:s + len(v)] += v
        return tape(y)

    return dict(radio=radio, harsh=lambda x: radio(x, 1.7), pilot=pilot, suit=suit, near=near, horn=horn, tape=tape, choir=choir,
                ghost=lambda x: verb(bp(norm(x), 180, 4200, 2), 2., .42, 3200), dry=norm)


def level(x):
    """The same loudness for everybody."""
    loud = x[np.abs(x) > .02 * np.abs(x).max()]
    return np.tanh(x / np.sqrt((loud ** 2).mean()) * .195)


def spoken(line): return f"{line['chapter']}-{line['key']}"


def stamp(line):
    said = line['text']
    for a, b in SAY: said = re.sub(a, b, said)
    return hashlib.sha1(json.dumps([said, cast(line), line.get('room'), SOUNDS, RUSSIAN if re.search('[а-я]', said) else 0, *([fear(line)] if fear(line) else [])], ensure_ascii=False).encode()).hexdigest()


def russian(model, text, speed):
    import sherpa_onnx as so
    from scipy.signal import resample_poly
    if not hasattr(russian, 'voice'):
        files = [f'{model}/russian/{n}' for n in ('duration_predictor.int8.onnx', 'text_encoder.int8.onnx', 'vector_estimator.int8.onnx', 'vocoder.int8.onnx', 'tts.json', 'unicode_indexer.bin', 'voice.bin')]
        c = so.OfflineTtsModelConfig(); c.supertonic = so.OfflineTtsSupertonicModelConfig(*files); russian.voice = so.OfflineTts(so.OfflineTtsConfig(model=c))
    g = so.GenerationConfig(); g.sid = RUSSIAN; g.speed = speed; g.num_steps = 12; g.extra = {'lang': 'ru'}
    a = russian.voice.generate(re.sub('[«»]', '', text), g); x = np.asarray(a.samples)
    loud = np.flatnonzero(np.abs(x) > .02 * np.abs(x).max())
    return resample_poly(x[loud[0]:loud[-1] + 1], 80, 147) if a.sample_rate == 44100 else None


def record(model, lines, cache, part, of):
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    so = ort.SessionOptions(); so.intra_op_num_threads = max(1, os.cpu_count() // of)
    k = Kokoro.from_session(ort.InferenceSession(f'{model}/kokoro-v1.0.onnx', so, providers=['CPUExecutionProvider']), f'{model}/voices-v1.0.bin')
    fx = effects(); os.makedirs(cache, exist_ok=True)
    for line in lines[part::of]:
        base = f'{cache}/{spoken(line)}'; mark = stamp(line)
        if os.path.exists(base + '.mark') and open(base + '.mark').read() == mark: continue
        voice, speed, effect = cast(line); foreign = re.search('[а-я]', line['text'])
        if foreign: speed = 1.
        scared = fear(line)
        p = sounds(k.tokenizer, scared[0] if scared else line['text'], voice)
        if scared: speed = scared[1]
        say = lambda s: russian(model, line['text'], s) if foreign else k.create(p, voice=voice, speed=s, is_phonemes=True)[0]
        dry = say(speed); room = line.get('room')
        if scared: dry = afraid(dry, *scared[2:])
        # A moment that does not wait: speak faster.
        spare = .25 if effect in ('radio', 'pilot', 'harsh') else .05
        if room and len(dry) / SR > room - spare and not scared:
            dry = say(min(1.45, speed * len(dry) / SR / (room - spare)))
        x = level(fx[effect](np.asarray(dry, float)))
        if room and len(x) / SR > room:
            over = len(dry) / SR + spare - room
            if over > .02: print('TOO LONG', line['chapter'], round(over, 2), line['text'][:60], flush=True)
            x = x[:int(max(room, len(dry) / SR + spare) * SR)]
        f = int(.03 * SR); x[-f:] *= np.linspace(1, 0, f)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', RATE, '-write_xing', '0', '-id3v2_version', '0', base + '.mp3'],
                       input=(np.clip(x, -1, 1) * 32000).astype('<i2').tobytes(), check=True)
        json.dump(round(len(x) / SR, 2), open(base + '.time', 'w')); open(base + '.mark', 'w').write(mark)
    print('done', part, flush=True)


def pack(lines, cache):
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = f'{root}/public/voices'; os.makedirs(out, exist_ok=True)
    for f in os.listdir(out): os.remove(f'{out}/{f}')
    index = {}; total = 0
    for line in lines:
        assert open(f'{cache}/{spoken(line)}.mark').read() == stamp(line), line['text']
        chapter = index.setdefault(line['chapter'], {'packs': [], 'clips': {}}); data = open(f'{cache}/{spoken(line)}.mp3', 'rb').read()
        if not chapter['packs'] or size + len(data) > PACK: chapter['packs'].append([]); size = 0
        chapter['clips'][line['key']] = [len(chapter['packs']) - 1, size, len(data), json.load(open(f'{cache}/{spoken(line)}.time'))]
        chapter['packs'][-1].append(data); size += len(data)
    for id, chapter in index.items():
        for i, parts in enumerate(chapter['packs']):
            data = b''.join(parts); total += len(data)
            # The name changes with the content, so browsers never mix old and new.
            chapter['packs'][i] = name = f'{id}-{i + 1}-{hashlib.sha1(data).hexdigest()[:8]}.mp3'
            open(f'{out}/{name}', 'wb').write(data)
    with open(f'{root}/src/voices.json', 'w') as f: json.dump(index, f, separators=(',', ':')); f.write('\n')
    print(f'{len(lines)} lines, {total / 1e6:.1f} MB')


if __name__ == '__main__':
    if sys.argv[1] == 'record': record(sys.argv[2], json.load(open(sys.argv[3])), sys.argv[4], int(sys.argv[5]), int(sys.argv[6]))
    else: pack(json.load(open(sys.argv[2])), sys.argv[3])
