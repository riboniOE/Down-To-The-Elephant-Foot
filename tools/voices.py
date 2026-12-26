"""Records every spoken line of the game with the open voice model Kokoro-82M (Apache 2.0).

  node tools/voice-lines.mjs lines.json
  pip install kokoro-onnx scipy pyworld 'setuptools<80'        (and ffmpeg)
  Download kokoro-v1.0.onnx and voices-v1.0.bin from
  https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0 into MODEL
  For the Russian lines: pip install sherpa-onnx, and unpack sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2 from
  https://github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models into MODEL/russian
  python tools/voices.py record MODEL lines.json CACHE 0 4     (0 of 4; start 1, 2 and 3 beside it)
  python tools/voices.py pack lines.json CACHE                 (writes public/voices and src/voices.json)

CACHE keeps finished recordings, so that only changed lines are recorded again. To start from what the game has already:
  python tools/voices.py unpack lines.json CACHE               (before the other two, and before you change a take; recordings of unchanged lines are taken over)
The pilot and the hero are recorded by tools/actors.py. Here their takes only get their effects.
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
    'PILOT': ('actor', 1., 'pilot'),
    'THE DOCTOR': ('actor', 1., 'ward'),
    'PAVEL': ('actor', 1., 'corridor'),
    'OKSANA': ('actor', 1., 'woods'),
    'MARKO': ('actor', 1., 'machine'),
    'TARAS': ('actor', 1., 'stone'),
    'NINA': ('actor', 1., 'dark'),
    'LOUDSPEAKER': ('af_kore', .88, 'horn'),
    'NIGHT SHIFT': ('bm_daniel', .95, 'ghost'),
    'CHILD ON THE BRIDGE': ('af_sky', 1.0, 'small'),
    'WOMAN ON THE BRIDGE': ('af_heart', .95, 'ghost'),
    'TEAM LEADER': ('am_adam', 1.1, 'harsh'),
    'TEAM': ('am_adam', 1.1, 'harsh'),
    'TEAM MEMBER': ('am_eric', 1.0, 'harsh'),
    'ALL TAPES': ('bm_lewis', .9, 'choir'),
}
FRIENDS = ('PAVEL', 'OKSANA', 'MARKO', 'TARAS', 'NINA', 'THE DOCTOR')
# Whatever is found written down is read out by the hero, inside his helmet.
PAPER = ('actor', 1., 'helmet')
TAKES = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'takes')
# Kokoro has no Russian. Those few lines are said by a woman of the model Supertonic 3.
RUSSIAN = 2


def cast(line):
    voice, speed, effect = CAST.get(line['who'], PAPER)
    # The doctor is on tape first. Before the last fight all six friends are people of light.
    if line['who'] == 'THE DOCTOR' and line['chapter'] == 'jupiter': effect = 'tape'
    if line['who'] in FRIENDS and line['chapter'] == 'defence': effect = 'light'
    # She takes her time over these words. They should sound close, and a little too sweet.
    if line['chapter'] == 'city' and 'my love' in line['text']: speed = .87
    # Kokoro cannot play a mood. Lines of hers that need one are acted and then turned into her voice; see tools/mood.py.
    if line['who'] == 'VERA' and os.path.exists(take(line)): voice, speed = 'actor', 1.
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

    def cockpit(x):
        # An old set in a shaking helicopter: narrow, driven hard, and never quite silent. No engine, because the game has its own.
        # He starts low and ends up shouting, so the noise stays where it is while he gets louder.
        x = trim(x); a, z = int(.07 * SR), int(.13 * SR); loud = np.sqrt((x ** 2).mean()); x = np.pad(x, (a, z)); n = len(x); t = np.arange(n) / SR
        y = np.tanh(bp(x, 400, 3400, 3) / loud * .55); y = .8 * y + .2 * bp(np.round(y * 7) / 7, 500, 3400, 2)
        # The signal comes and goes a little, and where it is weak the static comes up.
        weak = np.clip(.5 + lp(noise(n), 3) * 22, 0, 1); y *= 1 - .22 * weak
        hiss = bp(noise(n), 900, 4200, 2) * (.05 + .06 * weak); crackle = bp((rng.random(n) < 14 / SR) * rng.uniform(-1, 1, n), 700, 4500, 1) * 1.6
        y += hiss + crackle + .012 * np.sin(2 * np.pi * 400 * t)
        # The key is pressed, and let go with a burst.
        y[:a] += bp(noise(a), 1200, 3600, 2) * .3 * np.hanning(a); y[-z:] = y[-z:] * .3 + bp(noise(z), 1000, 3800, 2) * .3 * np.linspace(1, 0, z) ** 1.5
        return np.tanh(y / np.sqrt((y ** 2).mean()) * (.13 + .85 * loud)) * .95

    def breath(sec, out):
        n = int(sec * SR); e = np.sin(np.pi * np.linspace(0, 1, n) ** (.6 if out else 1.3)) ** 1.5
        b = bp(noise(n), *((250, 1500) if out else (500, 2600)), 2) * e; return b / np.abs(b).max()

    def helmet(x):
        # Heard from inside: close, a little muffled, the short ring of a shell around the head, and his breath.
        a, b = rng.uniform(.45, .7), rng.uniform(.75, 1.); x = np.pad(norm(trim(x)), (int((a + .1) * SR), int((b + .1) * SR)))
        i, o = breath(a, 0), breath(b, 1); x[:len(i)] += i * .1; x[-len(o):] += o * .085; y = x.copy()
        for ms, g in ((1.7, .42), (3.1, -.28), (4.9, .22), (7.3, .15), (11, .09)): d = int(ms * SR / 1000); y[d:] += g * x[:-d]
        y = lp(y, 3600, 1) + .35 * bp(y, 350, 900, 2); return np.tanh(sosfilt(butter(2, 95, 'high', fs=SR, output='sos'), y) * 1.1)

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

    def ghost(x): return verb(bp(norm(x), 180, 4200, 2), 2., .42, 3200)

    def higher(x):
        # A grown-up voice becomes a child's: the notes go up more than the size of the throat. There is no model of a child's voice.
        import pyworld as pw
        f0, t = pw.harvest(np.ascontiguousarray(x, float), SR); sp, ap = pw.cheaptrick(x, f0, t, SR), pw.d4c(x, f0, t, SR); n = sp.shape[1]
        i = np.minimum(np.arange(n) / 1.2, n - 1); at = i.astype(int)
        return pw.synthesize(f0 * 1.42, np.ascontiguousarray(sp[:, at]), np.ascontiguousarray(ap[:, at]), SR)

    # The six friends stand in front of him, each in a place of their own.
    def corridor(x): return verb(norm(x), .8, .17, 3500)

    def woods(x):
        x = np.pad(norm(x), (0, int(.05 * SR))); d = int(.034 * SR); y = x.copy(); y[d:] += .22 * bp(x, 900, 5000, 2)[:-d]; return verb(y, .6, .08, 4500)

    def tune(x, up=1., lively=1., throat=1.):
        # Higher or lower, with more or less melody, and out of a bigger or smaller throat.
        import pyworld as pw
        x = np.ascontiguousarray(x, float); f0, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=500); sp, ap = pw.cheaptrick(x, f0, t, SR), pw.d4c(x, f0, t, SR); v = f0 > 0; mid = np.exp(np.log(f0[v]).mean())
        f0[v] = mid * up * (f0[v] / mid) ** lively; n = sp.shape[1]; i = np.minimum(np.arange(n) / throat, n - 1).astype(int)
        return pw.synthesize(f0, np.ascontiguousarray(sp[:, i]), np.ascontiguousarray(ap[:, i]), SR)

    def machine(x):
        x = bp(norm(tune(x, lively=.3)), 190, 5000, 2); t = np.arange(len(x)) / SR; d = int(.0045 * SR); y = x.copy(); y[d:] += .45 * x[:-d]
        return np.round(norm(.8 * y + .3 * y * np.sin(2 * np.pi * 55 * t)) * 70) / 70

    def stone(x): x = norm(x); return verb(x + .35 * lp(x, 260), 1.1, .13, 1800)

    def dark(x):
        # Lower than she speaks, and under it the same voice once more, an octave down.
        y = norm(tune(norm(x), .84, 1., .95)); low = lp(norm(tune(norm(x), .42, 1., .9)), 2600); n = min(len(y), len(low)); return verb(y[:n] + .3 * low[:n], 1.7, .24, 2600)

    def ward(x): return verb(norm(x), .9, .1, 3000)

    def light(x): return verb(bp(norm(x), 160, 9000, 2), 2.8, .45, 6000)

    return dict(corridor=corridor, woods=woods, machine=machine, stone=stone, dark=dark, ward=ward, light=light, radio=radio, harsh=lambda x: radio(x, 1.7), pilot=cockpit, helmet=helmet, suit=suit, near=near, horn=horn, tape=tape, choir=choir,
                ghost=ghost, small=lambda x: ghost(higher(x)), dry=norm)


def level(x):
    """The same loudness for everybody."""
    loud = x[np.abs(x) > .02 * np.abs(x).max()]
    return np.tanh(x / np.sqrt((loud ** 2).mean()) * .195)


def trim(x):
    l = np.flatnonzero(np.abs(x) > .015 * np.abs(x).max()); x = np.array(x[max(0, l[0] - 600):l[-1] + 1800], float); x[-900:] *= np.linspace(1, 0, len(x[-900:])); return x


def take(line): return f"{TAKES}/{line['key']}.mp3"


def spoken(line): return f"{line['chapter']}-{line['key']}"


def stamp(line):
    said = line['text']
    for a, b in SAY: said = re.sub(a, b, said)
    return hashlib.sha1(json.dumps([said, cast(line), line.get('room'), SOUNDS, RUSSIAN if re.search('[а-я]', said) else 0, *([hashlib.sha1(open(take(line), 'rb').read()).hexdigest() if os.path.exists(take(line)) else 'none'] if cast(line)[0] == 'actor' else [])], ensure_ascii=False).encode()).hexdigest()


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


def write(x, base, mark):
    f = int(.03 * SR); x[-f:] *= np.linspace(1, 0, f)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', RATE, '-write_xing', '0', '-id3v2_version', '0', base + '.mp3'],
                   input=(np.clip(x, -1, 1) * 32000).astype('<i2').tobytes(), check=True)
    json.dump(round(len(x) / SR, 2), open(base + '.time', 'w')); open(base + '.mark', 'w').write(mark)


def unpack(lines, cache):
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); index = json.load(open(f'{root}/src/voices.json')); os.makedirs(cache, exist_ok=True); n = 0
    for line in lines:
        chapter = index.get(line['chapter'], {'clips': {}}); clip = chapter['clips'].get(line['key']); base = f'{cache}/{spoken(line)}'
        if not clip: continue
        i, start, size, seconds = clip; data = open(f"{root}/public/voices/{chapter['packs'][i]}", 'rb').read()[start:start + size]
        open(base + '.mp3', 'wb').write(data); json.dump(seconds, open(base + '.time', 'w')); open(base + '.mark', 'w').write(stamp(line)); n += 1
    print(n, 'taken over')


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
        if voice == 'actor':
            if not os.path.exists(take(line)): print('NO TAKE', line['chapter'], line['text'][:60], flush=True); continue
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', take(line), '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
            x = fx[effect](trim(np.frombuffer(raw, np.float32).astype(float)))
            # The pilot's takes are as loud as they should be: he starts low, and ends up shouting.
            write(x if effect == 'pilot' else level(x), base, mark); continue
        if foreign: speed = 1.
        p = sounds(k.tokenizer, line['text'], voice)
        say = lambda s: russian(model, line['text'], s) if foreign else k.create(p, voice=voice, speed=s, is_phonemes=True)[0]
        dry = say(speed); room = line.get('room')
        # A moment that does not wait: speak faster.
        spare = .25 if effect in ('radio', 'harsh') else .05
        if room and len(dry) / SR > room - spare:
            dry = say(min(1.45, speed * len(dry) / SR / (room - spare)))
        x = level(fx[effect](np.asarray(dry, float)))
        if room and len(x) / SR > room:
            over = len(dry) / SR + spare - room
            if over > .02: print('TOO LONG', line['chapter'], round(over, 2), line['text'][:60], flush=True)
            x = x[:int(max(room, len(dry) / SR + spare) * SR)]
        write(x, base, mark)
    print('done', part, flush=True)


def pack(lines, cache):
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); out = f'{root}/public/voices'; os.makedirs(out, exist_ok=True)
    for f in os.listdir(out): os.remove(f'{out}/{f}')
    index = {}; total = 0
    for line in lines:
        mark = f'{cache}/{spoken(line)}.mark'
        if not os.path.exists(mark) or open(mark).read() != stamp(line): print('LEFT OUT, not recorded:', line['text'][:70]); continue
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
    elif sys.argv[1] == 'unpack': unpack(json.load(open(sys.argv[2])), sys.argv[3])
    else: pack(json.load(open(sys.argv[2])), sys.argv[3])
