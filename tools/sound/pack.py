"""Puts the finished effects and music where the game looks for them.

python3 tools/sound/pack.py <effects folder> <music folder> [main song]

The folders are what `fx.py` and `score.py` wrote. Effects become a few packs in `public/sounds`, with `src/sounds.json`
to find each one in them. The main song (`day` unless another is named) goes into `public/music` with everything else that
is played in the game, and the other songs into `options/music`, where only the test version finds them.
"""
import glob, hashlib, json, os, re, shutil, subprocess, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SONGS = ['day', 'wheel', 'hymn', 'still']
MOODS = {'deep': 26, 'danger': 32 * 60 / 92}
TONES = ['checkpoint', 'task', 'mission', 'chapter', 'title', 'dead']
# Loaded in this order: what is heard first comes first. Whatever fits no other pack is a creature.
PACKS = {'guns': r'eagle|gvozd|kuvalda|groza|samovar|dry_|reload_|swap_|casing|flesh|hurt$', 'zone': r'wind|gust|metal'}
CREATURES = 3


def emptied(folder):
    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    return folder


def kept(data, name, folder):
    """Writes a file whose name changes with its content, so that browsers never mix old and new."""
    name = f'{name}-{hashlib.sha1(data).hexdigest()[:8]}.mp3'
    with open(f'{folder}/{name}', 'wb') as f: f.write(data)
    return name


def written(path, data):
    with open(path, 'w') as f:
        json.dump(data, f, separators=(',', ':'))
        f.write('\n')


def effects(source):
    out, clips, packs = emptied(f'{ROOT}/public/sounds'), {}, {}
    names = sorted({re.sub(r'-\d+\.wav$', '', os.path.basename(p)) for p in glob.glob(f'{source}/*.wav')})
    encoded = {}
    for name in names:
        # Air and distant iron need less than a shot does.
        rate = '64k' if re.match(PACKS['zone'], name) else '96k'
        for path in sorted(glob.glob(f'{source}/{name}-*.wav')):
            encoded.setdefault(name, []).append(subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-map_metadata', '-1', '-b:a', rate, '-id3v2_version', '0', '-write_id3v1', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout)
    beasts = [n for n in names if not any(re.match(p, n) for p in PACKS.values())]
    total, half = sum(len(d) for n in beasts for d in encoded[n]), 0
    for name in names:
        pack = next((k for k, p in PACKS.items() if re.match(p, name)), None)
        if not pack:
            pack = f'beasts{min(CREATURES, 1 + half * CREATURES // total)}'
            half += sum(map(len, encoded[name]))
        data = packs.setdefault(pack, bytearray())
        for clip in encoded[name]:
            clips.setdefault(name, []).append([pack, len(data), len(clip)])
            data += clip
    order = ['guns', *sorted(p for p in packs if p.startswith('beasts')), 'zone']
    files = [kept(bytes(packs[p]), p, out) for p in order]
    written(f'{ROOT}/src/sounds.json', {'packs': files, 'clips': {n: [[order.index(p), a, b] for p, a, b in c] for n, c in clips.items()}})
    print(len(names), 'effects,', {p: round(len(d) / 1e6, 2) for p, d in packs.items()}, 'MB')


def music(source, main):
    def song(name, folder, step):
        files = sorted(glob.glob(f'{source}/{name}-*.mp3'))
        return {'step': round(step, 4), 'files': [kept(open(f, 'rb').read(), os.path.basename(f)[:-4], folder) for f in files]}
    out, options = emptied(f'{ROOT}/public/music'), emptied(f'{ROOT}/options/music')
    played = {'day': song(main, out, 26), **{n: song(n, out, s) for n, s in MOODS.items()}}
    tones = {n: kept(open(f'{source}/{n}.mp3', 'rb').read(), n, out) for n in TONES}
    written(f'{ROOT}/src/music.json', {'songs': played, 'tones': tones})
    written(f'{ROOT}/options/music.json', {n: song(n, options, 26) for n in SONGS if n != main})


if __name__ == '__main__':
    effects(sys.argv[1])
    music(sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else SONGS[0])
