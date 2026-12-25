"""Records the pilot and the hero with the open speech model Qwen3-TTS (Apache 2.0), which can be told how to act a line.

  node tools/voice-lines.mjs lines.json
  pip install qwen-tts                                          (and ffmpeg)
  Download the models Qwen3-TTS-12Hz-1.7B-Base and Qwen3-TTS-12Hz-1.7B-VoiceDesign from https://huggingface.co/Qwen into MODEL and DESIGN
  python tools/actors.py hero MODEL lines.json OUT 1            (everything found written down that has no take yet)
  python tools/actors.py pilot DESIGN OUT 1                     (all of the pilot's lines)

The last number changes the take. No two takes are alike, so record several and listen. Put the best one into tools/takes under
the key of its line (hero: that is its name already), and then let tools/voices.py add the effects and pack it.
"""
import json, os, re, subprocess, sys
import soundfile as sf
import voices as V

HERO = f'{V.TAKES}/hero.mp3'
HERO_SAYS = 'All seats taken. They were told three days, so they brought almost nothing. A girl asked who would feed the cat. I said I would drive back for it.'
PILOT = 'A man of about fifty, a veteran helicopter pilot. Deep, rough, gravelly voice, American accent. '
FLIGHT = [
    ('Going down. That light behind us comes out of the dome. Do not look at it. I never do.', 'He speaks fairly quickly, quietly and tensely, uneasy, hiding his nerves, close to the microphone.'),
    ('There is room beside the hotel. I will put you down like a tourist.', 'He forces a dry joke, but he is uneasy and wants to be gone.'),
    ("They have one eye each, and they're all looking at us! I'm losing my instruments!", 'He is suddenly very frightened, shouting, talking very fast, breathless, his voice rising in alarm.'),
    ('No, no, no! It has the tail! Hold on! Hold on!', 'He screams in sheer terror as the helicopter is hit. Panicked shouting, voice cracking, gasping for air.'),
    ("I can't climb, and I can't stay! There, the crossroads, by the town sign! It's the best I can do!", 'He shouts in panic over the roaring engine, fighting the controls, desperate, out of breath, voice shaking.'),
    ('This is as low as I go! The suit will take the fall! Go! Go!', 'He shouts at the top of his lungs, desperate and terrified, urging someone to jump right now.'),
]
# Numbers and signs, written the way they are read.
FIX = [
    ('1.90 metres', 'one metre ninety'), ('01:22:30', 'One twenty-two and thirty seconds'), ('01:23', 'One twenty-three'), ('01:24', 'one twenty-four'),
    ('14:00', 'fourteen hundred hours'), ('4,000', 'four thousand'), ('3,112', 'three thousand one hundred and twelve'), ('392 of 808', 'three hundred ninety-two of eight hundred and eight'),
    ('1986', 'nineteen eighty-six'), ('1998', 'nineteen ninety-eight'), ('286', 'Two hundred and eighty-six'), ('195', 'one hundred and ninety-five'), ('300', 'three hundred'),
    ('110', 'a hundred and ten'), ('26th', 'twenty-sixth'), ('26 April', 'the twenty-sixth of April'), ('27 April', 'The twenty-seventh of April'), ('On the twenty', 'On twenty'),
    ('7 November', 'the seventh of November'), ('IT IS BLIND', 'It is blind'), ('Flat 38', 'Flat thirty-eight'), ('Seat 14', 'Seat fourteen'), (': 12,', ': twelve,'), (' V.', ' Vee.'), ('’', "'"), ('–', ','),
]


def words(text):
    for a, b in FIX: text = text.replace(a, b)
    return text


def main(who, model, *rest):
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(model, dtype=torch.bfloat16, device_map='auto' if torch.cuda.is_available() else 'cpu')
    out, take = rest[-2], int(rest[-1]); os.makedirs(out, exist_ok=True); torch.manual_seed(take)
    save = lambda name, x, sr: (sf.write(f'{out}/{name}.wav', x, sr), subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{out}/{name}.wav', '-b:a', '64k', f'{out}/{name}.mp3'], check=True))
    if who == 'pilot':
        sound, sr = m.generate_voice_design(text=[t for t, _ in FLIGHT], language=['English'] * len(FLIGHT), instruct=[PILOT + how for _, how in FLIGHT], max_new_tokens=130)
        for i, x in enumerate(sound): save(f'pilot-{i + 1}', x, sr)
        return
    lines = [l for l in json.load(open(rest[0])) if l['who'] not in V.CAST and not os.path.exists(V.take(l))]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', HERO, '-ar', '24000', '-ac', '1', '-f', 'wav', '-'], capture_output=True, check=True).stdout
    import io
    voice = m.create_voice_clone_prompt(ref_audio=sf.read(io.BytesIO(raw)), ref_text=HERO_SAYS)
    lines.sort(key=lambda l: len(l['text']))
    for i in range(0, len(lines), 8):
        some = lines[i:i + 8]
        sound, sr = m.generate_voice_clone(text=[words(l['text']) for l in some], language=['English'] * len(some), voice_clone_prompt=voice, max_new_tokens=int(max(len(l['text']) for l in some) * 1.35) + 40)
        for l, x in zip(some, sound): save(l['key'], x, sr)
        print(min(i + 8, len(lines)), 'of', len(lines), flush=True)


if __name__ == '__main__': main(*sys.argv[1:])
