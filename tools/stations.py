"""Makes the radio stations: what they say in Russian, their music, and the sound of an old transmitter.

  pip install qwen-tts faster-whisper num2words mido scipy soundfile               (and ffmpeg, fluidsynth and fluid-soundfont-gm)
  Download Qwen3-TTS-12Hz-1.7B-VoiceDesign from https://huggingface.co/Qwen into MODEL, and
  https://huggingface.co/Systran/faster-whisper-small into EARS
  python tools/stations.py say MODEL OUT 1 morning                       (take 1 of a station, or of all without a name)
  python tools/stations.py cut EARS OUT/morning-1.wav morning            (finds its lines, and keeps them in tools/takes/stations)
  python tools/stations.py make                                          (writes public/stations and src/stations.json)

No two takes are alike, so record several and listen. The voices are Qwen3-TTS (Apache 2.0), and the music is our own, played with
the instruments of FluidR3 (MIT).
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np

SR = 24000
HERE = os.path.dirname(os.path.abspath(__file__))
TAKES, OUT, INDEX = f'{HERE}/takes/stations', f'{HERE}/../public/stations', f'{HERE}/../src/stations.json'

# ---------- Where it is on the dial, who speaks, and what is said: Russian, and what the suit makes of it ----------
STATIONS = {
    'morning': ('1152 kHz', 'A Soviet radio announcer in 1986, a woman of about forty. Warm, bright, friendly velvet voice, perfect Moscow diction, unhurried, smiling, close to an old ribbon microphone. Towards the end the smile stays, but the voice becomes strangely quiet and careful.', [
        ('Доброе утро, товарищи! Говорит Припять.', 'Good morning, comrades! This is Pripyat.'),
        ('Сегодня суббота, двадцать шестое апреля. Плюс двадцать два, ветра почти нет.', 'Today is Saturday, the 26th of April. Twenty-two degrees, and hardly any wind.'),
        ('Первого мая в парке откроется колесо обозрения. Приходите всей семьёй.', 'The Ferris wheel in the park opens on the first of May. Bring the whole family.'),
        ('Окна сегодня лучше не открывать.', 'Today it is better not to open your windows.'),
        ('Детей со двора позовите домой. Всех. И тех, кого вы не узнаёте.', 'Call the children in from the yard. All of them. The ones you do not recognise, too.'),
        ('А теперь, музыка.', 'And now, music.'),
    ]),
    'exercise': ('873 kHz', 'A Soviet radio sports instructor of the 1980s, a man of about fifty. Cheerful, energetic, resonant baritone, rhythmic commands, crisp diction. In the second half he becomes slow, serious and hushed, as if he had noticed something in the room.', [
        ('Здравствуйте, товарищи! Начинаем утреннюю гимнастику.', 'Hello, comrades! We begin our morning exercises.'),
        ('Встаньте прямо. Плечи разверните. Дышите свободно.', 'Stand up straight. Shoulders back. Breathe freely.'),
        ('Раз, два, три, четыре! Раз, два, три, четыре!', 'One, two, three, four! One, two, three, four!'),
        ('Глубокий вдох... и выдох.', 'A deep breath in… and out.'),
        ('Вдох... и не выдыхайте.', 'Breathe in… and do not breathe out.'),
        ('Не выдыхайте. Оно ещё в воздухе.', 'Do not breathe out. It is still in the air.'),
        ('Раз. Два. Три. Вас стало меньше.', 'One. Two. Three. There are fewer of you now.'),
    ]),
    'numbers': ('4614 kHz', 'A Russian numbers station operator, a woman of about thirty-five. Cold, flat, monotone, mechanical voice without any emotion. Every word separate and evenly spaced, very slow and precise, military radio dictation.', [
        ('Сапёр. Сапёр. Сапёр.', 'Sapper. Sapper. Sapper.'),
        ('Двадцать шесть. Ноль четыре. Восемьдесят шесть.', 'Two six. Zero four. Eight six.'),
        ('Ноль один. Двадцать три. Сорок.', 'Zero one. Two three. Four zero.'),
        ('Шесть раз туда. Шесть раз обратно.', 'Six times there. Six times back.'),
        ('Седьмой раз туда. Обратно, нет данных.', 'The seventh time, there. Back: no data.'),
        ('Конец связи.', 'End of transmission.'),
    ]),
    'requests': ('549 kHz', 'A Soviet night radio host of the 1980s, a man of about sixty. Deep, soft, velvety, tender bass voice, very close to the microphone, slow and intimate, with quiet sadness.', [
        ('В эфире концерт по вашим заявкам.', 'You are listening to music at your request.'),
        ('Галя просит песню для мужа. Он сегодня в ночной смене, на четвёртом блоке.', 'Galya asks for a song for her husband. He is on the night shift tonight, at Block Four.'),
        ('Она пишет: ужин на плите, я не сплю.', 'She writes: supper is on the stove, and I am still awake.'),
        ('Галя пишет нам каждый вечер. Сорок лет.', 'Galya writes to us every evening. For forty years.'),
        ('Если вы нас слышите, вас ждут дома.', 'If you can hear us: somebody is waiting for you at home.'),
    ]),
    'listener': ('7020 kHz', 'A Soviet military radio operator of the 1980s, a young man of about twenty-five with headphones on, at night. Low, tense, hushed voice, almost whispering, dictating a report, afraid of being heard.', [
        ('Пост номер семь. Принимаю сигнал.', 'Post number seven. I am receiving a signal.'),
        ('Дыхание. Шаги. Тяжёлые, как у машины.', 'Breathing. Footsteps. Heavy, like a machine’s.'),
        ('Объект идёт на сигнал. Он нас слышит.', 'The subject is walking towards the signal. It can hear us.'),
        ('Дыхание одно. Сердца два.', 'One breath. Two hearts.'),
        ('Сапёр, второе сердце не ваше.', 'Sapper, the second heart is not yours.'),
        ('Не оборачивайтесь. Продолжаю запись.', 'Do not turn round. I am still recording.'),
    ]),
    'rivers': ('198 kHz', 'A Soviet radio announcer of the 1980s, a woman of about fifty, reading the daily table of river levels. Calm, dry, even, official alto voice, slow and clear dictation, no emotion at all.', [
        ('Передаём уровень воды на реках.', 'Here are the water levels of the rivers.'),
        ('Днепр, у Киева: девяносто один сантиметр. Без изменений.', 'The Dnieper at Kyiv: 91 centimetres. No change.'),
        ('Припять, у Чернобыля: сто двенадцать. Без изменений.', 'The Pripyat at Chernobyl: 112. No change.'),
        ('Пруд-охладитель: вода тёплая. Рыба поднялась и смотрит.', 'The cooling pond: the water is warm. The fish have come up, and are watching.'),
        ('Под четвёртым блоком: воды нет. Уровень растёт.', 'Under Block Four: no water. The level is rising.'),
    ]),
    'time': ('171 kHz', 'A famous Soviet state radio announcer, a man of about fifty-five. Very deep, solemn, majestic, powerful bass voice with a metallic ring, grave and slow, perfect diction, as in an official announcement.', [
        ('Говорит Москва.', 'This is Moscow.'),
        ('Московское время, один час двадцать три минуты.', 'Moscow time: one twenty-three.'),
        ('Московское время, один час двадцать три минуты.', 'Moscow time: one twenty-three.'),
        ('Московское время, один час двадцать три минуты.', 'Moscow time: one twenty-three.'),
        ('Следующая минута отменяется.', 'The next minute is cancelled.'),
    ]),
}


# ---------- Voices ----------
def say(model, out, seeds, *names):
    import soundfile as sf, torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(model, dtype=torch.bfloat16, device_map='auto' if torch.cuda.is_available() else 'cpu')
    if not torch.cuda.is_available(): m.model.float()
    os.makedirs(out, exist_ok=True)
    for seed in seeds.split(','):
        for name in names or STATIONS:
            _, how, lines = STATIONS[name]; text = '\n\n'.join(ru for ru, _ in lines); torch.manual_seed(int(seed))
            x, sr = m.generate_voice_design(text=text, language='Russian', instruct=how, max_new_tokens=int(len(text) * 1.6) + 80)
            sf.write(f'{out}/{name}-{seed}.wav', x[0], sr); print(name, seed, round(len(x[0]) / sr, 1), 's', flush=True)


def load(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ar', str(sr), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def plain(text):
    from num2words import num2words
    return re.sub('[^а-я]', '', re.sub(r'\d+', lambda m: num2words(int(m[0]), lang='ru'), text.lower()).replace('ё', 'е'))


def align(ears, path, name):
    """Where each line begins and ends in a take, and what a listener understood."""
    from difflib import SequenceMatcher
    from faster_whisper import WhisperModel
    if not hasattr(align, 'ear'): align.ear = WhisperModel(ears, device='cpu', compute_type='int8')
    lines = [ru for ru, _ in STATIONS[name][2]]
    parts, _ = align.ear.transcribe(load(path, 16000).astype(np.float32), language='ru', word_timestamps=True, beam_size=5, initial_prompt='Сапёр, Припять, пруд-охладитель.', condition_on_previous_text=False)
    said = [w for p in parts for w in p.words]; chars, owner = '', []
    for i, w in enumerate(said): t = plain(w.word) or ''; chars += t; owner += [i] * len(t)
    whole = ''.join(map(plain, lines)); where = {}
    for a, b, n in SequenceMatcher(None, whole, chars, autojunk=False).get_matching_blocks():
        for k in range(n): where[a + k] = owner[b + k]
    spans, at = [], 0
    for line in lines:
        n = len(plain(line)); hits = [where[k] for k in range(at, at + n) if k in where]; at += n
        spans.append((said[min(hits)].start, said[max(hits)].end, len(hits) / n) if hits else None)
    return spans, ' '.join(w.word.strip() for w in said)


def cut(ears, path, name):
    import soundfile as sf
    spans, heard = align(ears, path, name); x = load(path); os.makedirs(TAKES, exist_ok=True); print(heard)
    quiet = np.convolve(np.abs(x), np.ones(480) / 480, 'same')
    for i, s in enumerate(spans):
        # Cut in the quietest place between two lines.
        def pause(a, b): a, b = int(max(0, a) * SR), int(min(len(x) / SR, b) * SR); return a + int(np.argmin(quiet[a:b])) if b > a + 10 else a
        a = pause(spans[i - 1][1] - .1, s[0] + .1) if i else 0; b = pause(s[1] - .1, spans[i + 1][0] + .1) if i + 1 < len(spans) else len(x)
        with tempfile.NamedTemporaryFile(suffix='.wav') as f:
            sf.write(f.name, x[a:b], SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-b:a', '80k', f'{TAKES}/{name}-{i + 1}.mp3'], check=True)
        print(f'{name}-{i + 1}: {(b - a) / SR:.1f} s, {s[2]:.0%} understood')


# ---------- Music ----------
def play(notes, tempo, instruments, reverb=.5):
    """Notes are (channel, beat, beats, pitch, loudness). Instruments are numbers of General MIDI."""
    import mido
    mid = mido.MidiFile(ticks_per_beat=480); track = mido.MidiTrack(); mid.tracks.append(track); track.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(tempo)))
    for c, p in instruments.items(): track.append(mido.Message('program_change', channel=c, program=p))
    rng = np.random.default_rng(len(notes)); events = []
    for c, at, long, pitch, loud in notes:
        # No hand is a machine.
        at = max(0, at + rng.normal(0, .012)); loud = int(np.clip(loud + rng.normal(0, 4), 1, 120))
        events += [(at, 1, c, pitch, loud), (at + long * .96, 0, c, pitch, 0)]
    now = 0
    for at, on, c, pitch, loud in sorted(events):
        t = int(at * 480); track.append(mido.Message('note_on' if on else 'note_off', channel=c, note=pitch, velocity=loud, time=t - now)); now = t
    with tempfile.TemporaryDirectory() as d:
        mid.save(f'{d}/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.7', '-R', '1', '-C', '0', '-o', f'synth.reverb.level={reverb}', '-r', '48000', '-F', f'{d}/a.wav', '/usr/share/sounds/sf2/FluidR3_GM.sf2', f'{d}/a.mid'], check=True, capture_output=True)
        x = load(f'{d}/a.wav')
    return norm(trim(x))


def waltz(tune, chords, bass=43, loud=72):
    """A tune over a bass on one and chords on two and three. Channel 0 sings, 1 strums, 2 is the bass."""
    out, at = [], 0.
    for pitch, long in tune:
        if pitch: out.append((0, at, long, pitch, loud + (8 if at % 3 == 0 else 0)))
        at += long
    for bar, (root, *rest) in enumerate(chords):
        out.append((2, bar * 3, 1.4, root, loud - 6)); out += [(1, bar * 3 + beat, .7, p, loud - 26) for beat in (1, 2) for p in rest]
    return out


def songs():
    A, B, C, D, E, F, G = 69, 71, 72, 74, 76, 77, 79
    music = {}
    # The call of the town's station: seven notes that do not come home.
    music['call'] = play([(0, i * .75, 3, p, 84) for i, p in enumerate((67, 74, 71, 79, 78, 74, 76))] + [(1, i * .75, 3, p - 12, 60) for i, p in enumerate((67, 74, 71, 79, 78, 74, 76))] + [(1, 5.25, 4, p, 50) for p in (52, 59, 64)], 84, {0: 8, 1: 11}, .8)
    # Bright, with strings and accordion: the music of a day off.
    major = waltz([(76, 2), (79, 1), (84, 2), (83, 1), (81, 1), (83, 1), (81, 1), (79, 3), (77, 2), (81, 1), (86, 2), (84, 1), (83, 1), (81, 1), (77, 1), (79, 3)],
        [(48, 60, 64, 67), (45, 60, 64, 69), (41, 60, 65, 69), (43, 59, 62, 67), (50, 62, 65, 69), (43, 59, 65, 67), (43, 59, 62, 65), (48, 60, 64, 67)])
    music['holiday'] = play(major + [(3, at, long, p - 12, 62) for c, at, long, p, _ in major if c == 0], 168, {0: 21, 1: 0, 2: 32, 3: 48}, .5)
    # A slow one in a minor key, for somebody who is late.
    minor = waltz([(69, 2), (72, 1), (76, 4), (74, 1), (72, 1), (71, 3), (68, 2), (71, 1), (74, 4), (72, 1), (71, 1), (69, 3), (69, 2), (74, 1), (77, 4), (76, 1), (74, 1), (76, 2), (72, 1), (69, 2), (72, 1), (71, 2), (68, 1), (69, 6)],
        [(45, 57, 60, 64), (45, 57, 60, 64), (40, 56, 59, 62), (40, 56, 59, 64), (40, 56, 62, 64), (40, 56, 59, 64), (45, 57, 60, 64), (50, 57, 62, 65), (50, 57, 62, 65), (45, 57, 60, 64), (45, 57, 60, 64), (40, 56, 59, 64), (45, 57, 60, 64), (45, 57, 60, 64)], loud=66)
    music['late'] = play(minor + [(3, at + 12, long, p - 12, 44) for c, at, long, p, _ in minor if c == 0 and at < 30], 104, {0: 21, 1: 24, 2: 32, 3: 40}, .7)
    # The piano of the gymnastics hour: a march for people in vests.
    march, steps = [], [(76, 79), (77, 81), (79, 84), (77, 81), (76, 79), (74, 77), (72, 76), (74, 79)]
    for bar in range(12):
        root = (48, 43, 48, 43, 41, 43, 48, 43)[bar % 8]; hi, top = steps[bar % 8]
        march += [(0, bar * 2, .4, root - 12, 80), (0, bar * 2 + 1, .4, root - 5, 72)] + [(0, bar * 2 + b, .3, p, 60) for b in (.5, 1.5) for p in ((60, 64, 67) if root == 48 else (59, 62, 67) if root == 43 else (60, 65, 69))]
        march += [(0, bar * 2 + b, .3, p, 88) for b, p in ((0, hi), (.5, top), (.75, hi), (1, top), (1.5, hi))]
    music['march'] = play(march, 112, {0: 1}, .35)
    # A music box that calls the listeners of the numbers.
    music['box'] = play([(0, i * .5, 1.5, p, 78) for i, p in enumerate((76, 83, 81, 76, 79, 78, 71, 76, 83, 81, 76, 79, 78, 77))], 96, {0: 10}, .5)
    music['levels'] = play([(0, i, 3, p, 70) for i, p in enumerate((72, 67, 69, 64))], 76, {0: 11}, .7)
    music['bell'] = play([(0, i * 2.4, 5, p, 96) for i, p in enumerate((55, 62, 60, 55))], 80, {0: 14}, .9)
    return music


# ---------- The studio and the transmitter ----------
def norm(x, p=.9): return x / max(1e-9, np.abs(x).max()) * p


def trim(x):
    loud = np.flatnonzero(np.abs(x) > .01 * np.abs(x).max()); x = x[max(0, loud[0] - 240):loud[-1] + 2400].copy(); n = min(len(x), 1200); x[-n:] *= np.linspace(1, 0, n); return x


def level(x):
    loud = x[np.abs(x) > .03 * np.abs(x).max()]; return x / np.sqrt((loud ** 2).mean()) * .16


def tone(f, sec, loud=.3, edge=.006):
    t = np.arange(int(sec * SR)) / SR; n = int(edge * SR); x = np.sin(2 * np.pi * f * t) * loud; x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n); return x


def drag(x, start, sec, to=.05):
    """From `start` seconds on, somebody holds the reel, until it stands still after `sec` more."""
    k = np.concatenate([np.ones(int(start * SR)), np.linspace(1, to, int(sec * SR)) ** 1.3]); at = np.cumsum(k); at = at[at < len(x) - 1]
    y = np.interp(at, np.arange(len(x)), x); n = min(len(y), int(sec * .5 * SR)); y[-n:] *= np.linspace(1, 0, n) ** .6; return y


class Tape:
    """Everything that is broadcast, one thing after the other. `at` is where the next one begins."""
    def __init__(self, name): self.name, self.x, self.at, self.cues, self.take = name, np.zeros(150 * SR), 0., [], 0

    def put(self, x, at=None, loud=1.):
        i = int((self.at if at is None else at) * SR); self.x[i:i + len(x)] += x[:len(self.x) - i] * loud; return len(x) / SR

    def wait(self, sec): self.at += sec; return self

    def music(self, x, loud=1.): self.at += self.put(level(x), loud=loud); return self

    def say(self, after=.7, loud=1., change=lambda x: x):
        ru, en = STATIONS[self.name][2][self.take]; self.take += 1; x = change(level(trim(load(f'{TAKES}/{self.name}-{self.take}.mp3')))); long = self.put(x, loud=loud)
        self.cues.append({'from': round(self.at - .1, 2), 'to': round(self.at + long + min(.5, after * .8), 2), 'ru': ru.replace('...', '…').replace('Обратно, нет', 'Обратно: нет').replace('время, один', 'время: один').replace('теперь, музыка', 'теперь музыка'), 'en': en}); self.at += long + after; return self


def programmes(music):
    rng = np.random.default_rng(86)
    t = Tape('morning'); t.wait(.8).music(music['call'], .8).wait(-1.2).say(.8).say(.9).say(1.2).say(1.5).say(1.4).say(.5); t.music(drag(music['holiday'], 7.5, 3.2)).wait(2.5); yield t

    t = Tape('exercise'); t.wait(.8).say(.5).say(.6); march = drag(music['march'], 11, 2.6); start = t.at; t.put(level(march), loud=.5); t.wait(1.1).say(.9).say(.7)
    t.at = max(t.at, start + 11.4); t.say(1.6).say(1.4)
    # The piano still knows one chord.
    for k in range(4): t.put(level(drag(music['march'][:int(1.05 * SR)], .1, 1.6, .25)), at=t.at + k * 1.7 - .8, loud=.3)
    t.wait(.6).say(3); yield t

    def buzz(sec): n = int(sec * SR); s = np.arange(n) / SR; x = np.sign(np.sin(2 * np.pi * 98 * s)) * .5 + np.sin(2 * np.pi * 294 * s) * .3 + np.sin(2 * np.pi * 492 * s) * .15; e = np.minimum(1, np.minimum(s, sec - s) / .03); return x * e * .22
    t = Tape('numbers')
    for _ in range(3): t.put(buzz(1.1)); t.wait(1.9)
    t.music(music['box'], .55).wait(-.6).say(1.3).say(1.5).say(1.5).say(1.5).say(1.6).say(1.2)
    for _ in range(3): t.put(buzz(1.1)); t.wait(1.9)
    yield t

    t = Tape('requests'); t.wait(1).say(.9).say(.9).say(.5); start = t.at; song = level(music['late']); t.put(song, loud=.95)
    # He speaks again over the end of the song.
    t.at = start + len(song) / SR - 6.5; n = int(2 * SR); a = int((start + len(song) / SR - 8) * SR); t.x[a:a + n] *= np.linspace(1, .45, n); t.x[a + n:a + n + 10 * SR] *= .45; t.say(1.2).say(4); yield t

    t = Tape('listener'); t.wait(1.2).say(1.4).say(1.3).say(1.6).say(2.4).say(1.8).say(3.5); end = t.at
    # The antenna knocks ten times a second, and somebody's heart twice as often as it should.
    knock = np.exp(-np.arange(900) / 90) * np.sin(2 * np.pi * 170 * np.arange(900) / SR); swell = lambda s: .5 + .5 * np.sin(2 * np.pi * s / 9 - 1.4)
    for k in range(int(end * 10)): t.put(knock * .16 * swell(k / 10), at=k / 10)
    beat = np.exp(-np.arange(4000) / 900) * np.sin(2 * np.pi * (52 + 30 * np.exp(-np.arange(4000) / 500)) * np.arange(4000) / SR); beat += .35 * np.exp(-np.arange(4000) / 400) * np.sin(2 * np.pi * 150 * np.arange(4000) / SR); first = t.cues[2]['to']
    for k in range(int((end - first) / .92)):
        for late, loud in ((0, .55), (.26, .4)): t.put(beat * loud, at=first + k * .92 + late)
        if first + k * .92 > t.cues[3]['from'] + 1.2:
            for late, loud in ((.45, .42), (.62, .3)): t.put(beat[::1] * loud, at=first + k * .92 + late)
    yield t

    t = Tape('rivers'); t.wait(1).music(music['levels'], .6).wait(-1.5).say(1.1).say(1.2).say(1.3).say(1.8); start = t.at; t.say(4.5); n = int((t.at - start + 6) * SR)
    # Something fills up.
    from scipy.signal import butter, sosfilt
    s = np.arange(n) / SR; water = sosfilt(butter(2, [90, 420], 'band', fs=SR, output='sos'), rng.standard_normal(n)) * (.6 + .4 * np.sin(2 * np.pi * .7 * s)) * np.linspace(0, 1, n) ** 1.5; water[-SR:] *= np.linspace(1, 0, SR); t.put(water * .5, at=t.at - n / SR)
    for k in range(int(t.at)): t.put(rng.standard_normal(60) * np.linspace(1, 0, 60) * (.05 if k % 2 else .035), at=k + .2)
    yield t

    t = Tape('time'); t.wait(.8).music(music['bell'], .7).wait(-3.2).say(1.2)
    for k in range(3):
        t.say(.6, change=lambda x, k=k: np.interp(np.arange(0, len(x) - 1, 1 - .035 * k), np.arange(len(x)), x))
        for i in range(6): t.put(tone(1000, .5 if i == 5 else .1, .17)); t.wait(1 + .09 * k)
        t.wait(.5)
    # The last tone does not end until the tape does.
    t.say(1.4); long = tone(1000, 7, .15, .02); s = np.arange(len(long)) / SR; t.put(np.sin(2 * np.pi * np.cumsum(1000 * (1 - .06 * (s / 7) ** 3)) / SR) * .15 * np.minimum(1, (7 - s) / 2.5)); t.wait(8); yield t


def transmitter(x):
    """Medium wave: a narrow band, driven hard, off a tape that does not run quite evenly."""
    from scipy.signal import butter, fftconvolve, sosfilt
    rng = np.random.default_rng(4); sos = lambda x, *a, **k: sosfilt(butter(*a, **k, fs=SR, output='sos'), x); n = len(x); t = np.arange(n)
    x = np.interp(t + 9 * np.sin(2 * np.pi * .6 * t / SR) + 1.2 * np.sin(2 * np.pi * 5.3 * t / SR), t, x)
    # A small studio with curtains.
    m = int(.35 * SR); ir = sos(rng.standard_normal(m) * np.exp(-6.9 * np.arange(m) / m), 2, 2600, 'low'); x = x + .1 * fftconvolve(x, ir / np.sqrt((ir ** 2).sum()))[:n]
    x = sos(sos(x, 3, 130, 'high'), 5, 4900, 'low'); x = x + .35 * sos(x, 1, [1400, 3200], 'band')
    # The automatic gain turns up whatever is quiet.
    loud = np.sqrt(np.maximum(1e-6, sos(x ** 2, 1, 3, 'low'))); x = x * (.11 / np.maximum(loud, .035)) ** .5
    x = np.tanh(x * 2.6) / 2.2 + .006 * np.sin(2 * np.pi * 100 * t / SR) + sos(rng.standard_normal(n), 2, [500, 4500], 'band') * .004
    return norm(sos(x, 4, 5200, 'low'), .85)


def make(*names):
    os.makedirs(OUT, exist_ok=True); index = json.load(open(INDEX)) if os.path.exists(INDEX) else {}; music = songs()
    for t in programmes(music):
        if names and t.name not in names: continue
        x = transmitter(t.x[:int(t.at * SR)]); f = int(.05 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '56k', '-write_xing', '0', '-id3v2_version', '0', f'{OUT}/{t.name}.mp3'], input=(x * 32000).astype('<i2').tobytes(), check=True)
        index[t.name] = {'file': f'{t.name}.mp3', 'dial': STATIONS[t.name][0], 'seconds': round(len(x) / SR, 2), 'cues': t.cues}; print(t.name, index[t.name]['seconds'], 's')
    json.dump({n: index[n] for n in STATIONS if n in index}, open(INDEX, 'w'), ensure_ascii=False, indent=1); open(INDEX, 'a').write('\n')


if __name__ == '__main__': {'say': say, 'cut': cut, 'make': make}[sys.argv[1]](*sys.argv[2:])
