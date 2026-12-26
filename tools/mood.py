"""Records lines of Vera that need a mood, which her own voice model (Kokoro) cannot play.

An actress made by Qwen3-TTS-12Hz-1.7B-VoiceDesign (Apache 2.0) says the line the way it is described, and the voice converter of
Chatterbox (MIT, https://huggingface.co/ResembleAI/chatterbox) then gives it the sound of Vera.

  pip install qwen-tts chatterbox-tts                                     (and ffmpeg)
  python tools/mood.py say DESIGN OUT 1                                   (another number is another take)
  python tools/mood.py turn CHATTERBOX VERA.wav OUT                       (VERA.wav: ten clean seconds of hers, straight from Kokoro)

Listen, and put the best of every line into tools/takes under its key. tools/voices.py then takes it instead of asking Kokoro.
"""
import glob, os, sys
import soundfile as sf

WHO = 'A British woman of about thirty-five with a clear, warm, mid-low voice, standard southern English accent, speaking over a radio headset to a man she knows well. '
# The key of the line, what is said, and how.
MOODS = {
    'eft9s5': ("Sapper, it is Vera. I'm glad you accepted the mission. You did not even ask what it pays. You never do.",
        'Soft, tender and quiet, with a small smile, close to the microphone, unhurried.'),
    'r0hxwh': ('Six times I have sent you somewhere bad. Six times I have brought you home.',
        'Soft, tender and quiet, close to the microphone, unhurried, as if she went on from the sentence before. The first sentence is a little heavy, the second warm and proud, with a small smile.'),
    'ci0tv7': ('Things grow in there now... Things that should not exist. Animals that used to be something else, and even the ground is turning into something.',
        'Sad and tense. She speaks slowly and low, with dread in her voice, and hesitates before the word things.'),
    'cyqc5o': ("Something under the reactor hums. People call it the Elephant's Foot. Go down there, and silence it.",
        'Bossy and commanding, like an officer giving an order. Firm, clipped, strict, the last sentence is a hard command.'),
    'xct3gt': ('I would go myself, but one of us has to guide you. The suit is old but will keep you alive. Please be careful, things are not what they look like there.',
        'The first sentence is a playful joke, said teasingly with a laugh in the voice, amused. Then she becomes caring and a little serious.'),
    '1cgi4w0': ('In and out, like always. Then dinner is on me. You know I would not ask anybody else, my love.',
        'Hopeful and flirting, a little too sweet, smiling, honeyed at the last words.'),
}


def say(model, out, take):
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained(model, dtype=torch.bfloat16, device_map='auto' if torch.cuda.is_available() else 'cpu')
    if not torch.cuda.is_available(): m.model.float()
    os.makedirs(out, exist_ok=True); torch.manual_seed(int(take))
    sound, sr = m.generate_voice_design(text=[t for t, _ in MOODS.values()], language=['English'] * len(MOODS), instruct=[WHO + how for _, how in MOODS.values()], max_new_tokens=260)
    for key, x in zip(MOODS, sound): sf.write(f'{out}/{key}-{take}.wav', x, sr)


def turn(model, vera, out):
    import librosa, torch
    from chatterbox.models.s3gen import S3Gen
    from safetensors.torch import load_file
    g = S3Gen(); g.load_state_dict(load_file(f'{model}/s3gen.safetensors'), strict=False); g.eval()
    hers = g.embed_ref(librosa.load(vera, sr=24000)[0], 24000, device='cpu')
    for f in sorted(glob.glob(f'{out}/*-[0-9].wav')):
        with torch.inference_mode():
            tokens, _ = g.tokenizer(torch.from_numpy(librosa.load(f, sr=16000)[0]).float()[None]); x, _ = g.inference(speech_tokens=tokens, ref_dict=hers)
        sf.write(f[:-4] + '-vera.wav', x.squeeze().numpy(), 24000)


if __name__ == '__main__': {'say': say, 'turn': turn}[sys.argv[1]](*sys.argv[2:])
