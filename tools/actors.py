"""Records everybody who is acted: the pilot, the hero and Vera's six friends. Uses the open speech model Qwen3-TTS (Apache 2.0).

  node tools/voice-lines.mjs lines.json
  pip install qwen-tts                                                    (and ffmpeg)
  Download Qwen3-TTS-12Hz-1.7B-Base from https://huggingface.co/Qwen into MODEL
  python tools/actors.py say MODEL lines.json OUT 1                       (every acted line that has no take yet)
  python tools/actors.py say MODEL lines.json OUT 2 "Hold still"          (again, only the lines that contain these words)

The number changes the take. No two takes are alike, so record several and listen. Put the best one into tools/takes under the key
of its line, which is its name already, and then let tools/voices.py add the effects and pack it.

Everybody sounds like his sample in tools/takes, in voice and in mood. The samples were made with Qwen3-TTS-12Hz-1.7B-VoiceDesign, from
the descriptions below:
  python tools/actors.py design DESIGN pavel OUT 1
"""
import ctypes, gc, io, json, os, subprocess, sys
import soundfile as sf
import voices as V

# Whose sample it is, what is said in it, and how the voice was described.
ACTORS = {
    'hero': ('All seats taken. They were told three days, so they brought almost nothing. A girl asked who would feed the cat. I said I would drive back for it.',
        'A tired man in his late forties, a former soldier. Low, worn, slightly hoarse voice, neutral American accent. He reads a note he has just found to himself, quietly, slowly, with restrained sadness, close to the microphone.'),
    'pilot': ("Approaching Pripyat square. That light behind us comes out of the dome. Do not look at it, it's not natural. I never do. Never. The square. There is room beside the hotel. I will put you down like a tourist. What is that? Those aren't supposed to be out here, and they're all coming at us! I'm losing all instruments! No, no, no! It hit our tail! Hold on! Hold on! We need to move now! I can't go up, and I can't stay here! There, the crossroads, by the town sign! It's the best I can do! This is as low as I go! Now it is on you! The suit will take the fall! Go! Go!",
        'A man of about thirty, a helicopter pilot. Clear, natural medium-pitched voice, American accent. He starts nervous and tries to joke. When he is attacked he panics: fast, breathless, frightened, his voice shaking and rising, desperate at the end. Natural and believable, like a film actor.'),
    'pavel': ('Vera? Is that you? It is so dark in here. You gave me this lamp. And you have forgotten me? But please stay. It is so dark.',
        'A man of about thirty with a soft, light tenor voice. He speaks like a small child who is afraid of the dark: timid, trembling, pleading, close to tears, half whispering, with short frightened breaths.'),
    'oksana': ('Everybody passes. Did I know you? I forget so much. I look at my watch every evening. It is always today. A garden. I think I had a garden.',
        'A woman of about forty with a soft, airy, slightly hoarse voice. She has lost her memory: absent, dreamy, confused, searching for words, slow, with long uncertain pauses, gently sad.'),
    'marko': ('Expedition calling. Is anybody on this line? Over. New station. Logged. Thank you for listening. Over. Calls: every night, at ten. Over.',
        'A man of about thirty-five, a radio operator. He speaks like a machine: robotic, monotone, scripted, every word clipped and evenly spaced, no emotion at all, flat pitch, clear medium-low voice.'),
    'taras': ('Friends know how many are asleep behind me. They are only asleep. Please do not shout. I build them a door wherever we sleep. Nobody gets in. I promised.',
        'A big man of about fifty with a very deep, warm, slow bass voice. Extremely calm, gentle and patient, unhurried, quiet, like someone guarding sleeping friends.'),
    'nina': ('Come closer. Hold still. You will be blurred. She smiled, that evening. People smile like that when they have already decided. I only saw it in the picture.',
        'A young woman with an unusually dark, deep, low contralto voice. Slow, cold, menacing, quiet and close, like a voice in a horror film speaking out of the dark.'),
    'doctor': ('Sit down. It does not hurt. Let me look at you. Stand still. Breathe in. You do not have to be afraid down there. That is my whole report.',
        'An elderly doctor of about sixty-five with a warm, low, slightly worn voice, British accent. Kind, gentle and reassuring, speaking slowly and softly to a patient at the bedside.'),
}


# How many lines are spoken together. More are faster, but six have been too much for 16 GB.
AT_ONCE = 2


def actor(line):
    """Which sample a line is spoken after."""
    who = line['who']
    if who == 'PILOT': return 'pilot'
    if who == 'THE DOCTOR': return 'doctor'
    return who.lower() if who in V.FRIENDS else 'hero'


# Numbers and signs, written the way they are read.
FIX = [
    ('01:23:40', 'one twenty-three and forty seconds'), ('AZ-5', 'ay zed five'), ('…', '...'),
    ('1.90 metres', 'one metre ninety'), ('01:22:30', 'One twenty-two and thirty seconds'), ('01:23', 'One twenty-three'), ('01:24', 'one twenty-four'),
    ('14:00', 'fourteen hundred hours'), ('4,000', 'four thousand'), ('3,112', 'three thousand one hundred and twelve'), ('392 of 808', 'three hundred ninety-two of eight hundred and eight'),
    ('1986', 'nineteen eighty-six'), ('1998', 'nineteen ninety-eight'), ('286', 'Two hundred and eighty-six'), ('195', 'one hundred and ninety-five'), ('300', 'three hundred'),
    ('110', 'a hundred and ten'), ('26th', 'twenty-sixth'), ('28th', 'twenty-eighth'), ('26 April', 'the twenty-sixth of April'), ('27 April', 'The twenty-seventh of April'), ('On the twenty', 'On twenty'),
    ('7 November', 'the seventh of November'), ('IT IS BLIND', 'It is blind'), ('WHAT THE HELL', 'What the hell'), ('HOLD ON', 'Hold on'), ('Flat 38', 'Flat thirty-eight'), ('Seat 14', 'Seat fourteen'), (': 12,', ': twelve,'), (' V.', ' Vee.'), ('’', "'"), ('–', ','),
]


def words(text):
    for a, b in FIX: text = text.replace(a, b)
    return text


def main(what, model, *rest):
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(model, dtype=torch.bfloat16, device_map='auto' if torch.cuda.is_available() else 'cpu')
    # Most processors are several times slower with bfloat16. Changed afterwards, piece by piece, it fits into 16 GB.
    if not torch.cuda.is_available(): m.model.float()

    def save(name, x, sr):
        sf.write(f'{out}/{name}.wav', x, sr); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{out}/{name}.wav', '-b:a', '64k', f'{out}/{name}.mp3'], check=True)

    if what == 'design':
        name, out, take = rest; os.makedirs(out, exist_ok=True); torch.manual_seed(int(take)); text, how = ACTORS[name]
        x, sr = m.generate_voice_design(text=text, language='English', instruct=how, max_new_tokens=700); save(name, x[0], sr); return
    lines, out, take, *only = rest; os.makedirs(out, exist_ok=True)
    lines = [l for l in json.load(open(lines)) if V.cast(l)[0] == 'actor' and (any(o in l['text'] for o in only) if only else not os.path.exists(V.take(l)))]
    lines = [l for l in {l['key']: l for l in lines}.values() if only or not os.path.exists(f"{out}/{l['key']}.wav")]
    for name in dict.fromkeys(actor(l) for l in lines):
        mine = sorted((l for l in lines if actor(l) == name), key=lambda l: len(l['text']))
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{V.TAKES}/{name}.mp3', '-ar', '24000', '-ac', '1', '-f', 'wav', '-'], capture_output=True, check=True).stdout
        voice = m.create_voice_clone_prompt(ref_audio=sf.read(io.BytesIO(raw)), ref_text=ACTORS[name][0])
        for i in range(0, len(mine), AT_ONCE):
            some = mine[i:i + AT_ONCE]; torch.manual_seed(int(take) * 100 + i)
            sound, sr = m.generate_voice_clone(text=[words(l['text']) for l in some], language=['English'] * len(some), voice_clone_prompt=voice, max_new_tokens=int(max(len(l['text']) for l in some) * 1.5) + 45)
            for l, x in zip(some, sound): save(f"{l['key']}", x, sr)
            del sound; gc.collect()
            if sys.platform == 'linux': ctypes.CDLL('libc.so.6').malloc_trim(0)
            print(name, min(i + AT_ONCE, len(mine)), 'of', len(mine), flush=True)


if __name__ == '__main__': main(*sys.argv[1:])
