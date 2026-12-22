"""Records every sentence of the site with an offline Vietnamese voice.

    node scripts/phrases.mjs > phrases.json
    pip install piper-tts sherpa-onnx numpy
    python scripts/make-audio.py phrases.json VOICE.onnx ASR_DIR

VOICE    vi_VN-vais1000-medium (Piper; trained on VAIS-1000, CC BY 4.0)
ASR_DIR  sherpa-onnx-zipformer-vi-int8-2025-04-20
Both are release files of github.com/k2-fsa/sherpa-onnx (tags tts-models, asr-models).
Needs ffmpeg.

A speech recogniser listens to every take; the take it understands best is kept. The
sentences it never got right are printed at the end: listen to those yourself. Sentences
that already have a clip are skipped, so delete a clip to record it again.
"""

import difflib
import hashlib
import json
import re
import subprocess
import sys
import unicodedata
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "audio"
LIST = ROOT / "src" / "content" / "audio.json"
# Slower than normal speech, for small children.
SPEEDS = [1.3, 1.4, 1.2, 1.5]
TAKES = 16
_voice = _ear = None


def start(voice_path, asr_dir):
    global _voice, _ear
    import sherpa_onnx
    from piper import PiperVoice

    def model(name):
        files = sorted(Path(asr_dir).glob(f"{name}*.onnx"), key=lambda p: "int8" not in p.name)
        return str(files[0])

    _voice = PiperVoice.load(voice_path)
    _ear = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=model("encoder"),
        decoder=model("decoder"),
        joiner=model("joiner"),
        tokens=str(Path(asr_dir) / "tokens.txt"),
        num_threads=1,
    )


def spoken(text):
    """How the voice should read a name it does not know."""
    return text.replace("Mina", "Mi Na")


def words(text):
    return re.sub(r"[^\w ]", "", unicodedata.normalize("NFC", text).lower()).split()


def hear(samples, rate):
    quiet = np.zeros(rate // 2, "float32")
    stream = _ear.create_stream()
    stream.accept_waveform(rate, np.concatenate([quiet, samples, quiet]))
    _ear.decode_stream(stream)
    return stream.result.text


def record(text):
    from piper import SynthesisConfig

    best = (-1.0, "", None)
    rate = _voice.config.sample_rate
    for take in range(TAKES):
        config = SynthesisConfig(length_scale=SPEEDS[take % len(SPEEDS)])
        samples = np.concatenate([c.audio_float_array for c in _voice.synthesize(spoken(text), config)])
        heard = hear(samples.astype("float32"), rate)
        score = difflib.SequenceMatcher(None, words(spoken(text)), words(heard)).ratio()
        if score > best[0]:
            best = (score, heard.lower(), samples)
        if score == 1:
            break
    name = hashlib.sha1(text.encode()).hexdigest()[:10] + ".mp3"
    pad = np.zeros(int(rate * 0.06), "float32")
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1"]
        + ["-i", "-", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", str(rate), "-b:a", "40k", str(OUT / name)],
        input=np.concatenate([pad, best[2], pad]).astype("float32").tobytes(),
        check=True,
    )
    return text, name, best[0], best[1]


def main():
    phrases = [unicodedata.normalize("NFC", p) for p in json.loads(Path(sys.argv[1]).read_text())]
    OUT.mkdir(parents=True, exist_ok=True)
    old = json.loads(LIST.read_text()) if LIST.exists() else {}
    clips = {p: old[p] for p in phrases if p in old and (OUT / old[p]).exists()}
    todo = [p for p in phrases if p not in clips]
    unsure = []
    with ProcessPoolExecutor(4, initializer=start, initargs=sys.argv[2:4]) as pool:
        for text, name, score, heard in pool.map(record, todo):
            clips[text] = name
            if score < 1:
                unsure.append((score, text, heard))
    for extra in OUT.glob("*.mp3"):
        if extra.name not in clips.values():
            extra.unlink()
    LIST.write_text(json.dumps(clips, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    print(f"{len(clips)} clips, {len(unsure)} not recognised word for word:")
    for score, text, heard in sorted(unsure):
        print(f"  {score:.2f}  {text}  ->  {heard}")


if __name__ == "__main__":
    main()
