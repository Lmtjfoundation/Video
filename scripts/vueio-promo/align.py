#!/usr/bin/env python3
"""
Places every spoken word on the ad's clock, for the captions and the on-screen cues.

  python3 scripts/vueio-promo/align.py <voice dir>

Reads timeline.json (when each line's speech starts), lines.json/words.json (from voice.mjs and words.mjs) and the
WAVs; writes <voice dir>/timing.json. Whisper's word times are close but not exact (its first word always starts at
0), so each line's speech start comes from the audio itself and each boundary between two words moves to the
quietest moment nearby.
"""
import json
import os
import sys

import numpy as np
from scipy.io import wavfile

HERE = os.path.dirname(os.path.abspath(__file__))
vo_dir = sys.argv[1]
timeline = json.load(open(os.path.join(HERE, "timeline.json")))
lines = json.load(open(os.path.join(vo_dir, "words.json")))
HOP = 0.005  # 5 ms envelope


def envelope(x, sr):
    n = int(sr * HOP)
    m = len(x) // n
    e = np.sqrt(np.mean(x[: m * n].reshape(m, n) ** 2, axis=1))
    k = np.hanning(7)
    return 20 * np.log10(np.convolve(e, k / k.sum(), mode="same") + 1e-9)


out = {}
for l in lines:
    sr, x = wavfile.read(os.path.join(vo_dir, f"{l['id']}.wav"))
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    db = envelope(x, sr)
    voiced = np.where(db > db.max() - 38)[0]
    lead, tail = voiced[0] * HOP, (voiced[-1] + 1) * HOP
    words = [dict(w) for w in l["words"]]
    words[0]["s"] = lead
    words[-1]["e"] = min(max(words[-1]["e"], tail - 0.05), tail)
    for a, b in zip(words, words[1:]):
        guess = (a["e"] + b["s"]) / 2
        lo, hi = int((guess - 0.12) / HOP), int((guess + 0.12) / HOP)
        lo, hi = max(lo, int((a["s"] + 0.06) / HOP)), min(hi, int((b["e"] - 0.06) / HOP))
        if hi > lo:
            cut = (lo + int(np.argmin(db[lo:hi]))) * HOP
            # a pause between the words: the earlier word ends where the sound stops, the next starts where it returns
            quiet = db < db.max() - 38
            i = int(cut / HOP)
            j = i
            while i > 0 and quiet[i - 1]:
                i -= 1
            while j < len(quiet) - 1 and quiet[j]:
                j += 1
            a["e"], b["s"] = (i * HOP, j * HOP) if quiet[int(cut / HOP)] else (cut, cut)
    onset = timeline["vo"][l["id"]]
    offset = onset - lead  # where the WAV starts on the ad's clock
    out[l["id"]] = {
        "text": l["text"],
        "voice": l["voice"],
        "file": f"{l['id']}.wav",
        "offset": round(offset, 3),
        "start": round(onset, 3),
        "end": round(offset + tail, 3),
        "words": [{"w": w["w"], "s": round(offset + w["s"], 3), "e": round(offset + w["e"], 3)} for w in words],
    }
    print(l["id"], f"{onset:.2f}-{offset + tail:.2f}", " ".join(f"{w['w']}@{offset + w['s']:.2f}" for w in words))

json.dump(out, open(os.path.join(vo_dir, "timing.json"), "w"), indent=1)
