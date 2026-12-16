#!/usr/bin/env python3
"""
The sound of Vueio's end card (src/lib/watermark.ts): 3.2 seconds, 48 kHz stereo.

A soft whoosh carries the cross-fade from the video into the card, the logo lands on a warm sub and a bright bell
chord (C add9, strummed), and the tail rings out in a small room until the card ends. Everything is synthesised here,
so the sound is Vueio's own and can be remade exactly.

  python3 scripts/make-end-sting.py [assets/brand/vueio-end-sting.flac]

Needs numpy, scipy and ffmpeg (for the FLAC and the loudness check).
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 48000
DUR = 3.2
LAND = 0.30  # when the logo lands (the card's logo starts rising at 0.22 s)
rng = np.random.default_rng(20261216)


def lp(x, f, o=2):
    return sosfilt(butter(o, f, fs=SR, output="sos"), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, btype="high", fs=SR, output="sos"), x)


def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, b], btype="band", fs=SR, output="sos"), x)


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


n = int(SR * DUR)
t = np.arange(n) / SR
dry_L = np.zeros(n)
dry_R = np.zeros(n)
verb_L = np.zeros(n)
verb_R = np.zeros(n)


def put(buf, x, at, g=1.0):
    i = int(round(at * SR))
    j = min(len(buf), i + len(x))
    if 0 <= i < len(buf):
        buf[i:j] += x[: j - i] * g


# 1. Whoosh: noise through a band that sweeps up, swelling into the landing, moving a little from left to right.
m = int(0.55 * SR)
tt = np.arange(m) / SR
env = np.sin(np.pi * np.clip(tt / 0.42, 0, 1) / 2) ** 2 * np.exp(-np.clip(tt - 0.32, 0, None) * 14)


def whoosh():
    w = np.zeros(m)
    for k in range(12):  # a band that sweeps up, built from overlapping slices
        a = 450 * (4500 / 450) ** (k / 11)
        w += bp(rng.standard_normal(m), a * 0.75, min(a * 1.35, 20000), 2) * np.exp(-((tt - (k + 0.5) / 12 * 0.42) / 0.06) ** 2)
    return w / (np.abs(w).max() + 1e-9) * env


pan = np.clip(tt / 0.42, 0, 1)
put(dry_L, whoosh() * (1.0 - 0.35 * pan), 0.0, 0.95)  # independent noise per side: no comb filtering in mono
put(dry_R, whoosh() * (0.65 + 0.35 * pan), 0.0, 0.95)

# 2. Landing: a soft sub that falls in pitch, and a short felt "body".
m = int((DUR - LAND) * SR)
tt = np.arange(m) / SR
sub = np.sin(2 * np.pi * np.cumsum(46 + 44 * np.exp(-tt * 16)) / SR) * np.exp(-tt * 4.2) * (1 - np.exp(-tt * 600))
knock = np.sin(2 * np.pi * np.cumsum(118 + 90 * np.exp(-tt * 30)) / SR) * np.exp(-tt * 11) * (1 - np.exp(-tt * 900))  # heard on phone speakers
body = lp(rng.standard_normal(m), 1800) * np.exp(-tt * 38)
land = sub * 0.32 + knock * 0.14 + body * 0.10
put(dry_L, land, LAND)
put(dry_R, land, LAND)


# 3. The chord: bell-like voices (a few inharmonic partials, each with its own decay), strummed upward.
def bell(f, dur, bright=1.0):
    mm = int(dur * SR)
    x = np.arange(mm) / SR
    partials = [(1.0, 1.0, 2.1), (2.0, 0.40, 1.15), (3.0, 0.17, 0.62), (4.07, 0.09 * bright, 0.34), (5.43, 0.05 * bright, 0.18)]
    out = np.zeros(mm)
    for ratio, amp, dec in partials:
        out += amp * np.sin(2 * np.pi * f * ratio * x + rng.uniform(0, 2 * np.pi)) * np.exp(-x / dec)
    return out * (1 - np.exp(-x * 900))


notes = [(72, 0.0, 0.9), (76, 0.034, 0.85), (79, 0.068, 0.8), (86, 0.108, 0.55)]  # C5 E5 G5 D6
for i, (mid, off, g) in enumerate(notes):
    v = bell(hz(mid), DUR - LAND - off + 0.01)
    spread = (i - 1.5) / 1.5 * 0.25  # low notes a touch left, high notes a touch right
    put(dry_L, v * (1 - spread) * g, LAND + off, 0.16)
    put(dry_R, v * (1 + spread) * g, LAND + off, 0.16)
    put(verb_L, v * g, LAND + off, 0.16)
    put(verb_R, v * g, LAND + off, 0.16)

# 4. A warm bed under the chord (C major, an octave down), swelling in and fading with the card.
m = int((DUR - LAND) * SR)
tt = np.arange(m) / SR
bed = sum(np.sin(2 * np.pi * hz(mid) * tt + rng.uniform(0, 6.28)) for mid in (48, 55, 60, 64)) / 4
bed = lp(bed, 1400) * (1 - np.exp(-tt / 0.22)) * np.exp(-tt / 2.4)
put(dry_L, bed, LAND, 0.10)
put(dry_R, bed, LAND, 0.10)
put(verb_L, bed, LAND, 0.06)
put(verb_R, bed, LAND, 0.06)

# 5. Room: a short synthetic stereo reverb (decaying noise, darker as it fades) on the chord and bed.
ir_n = int(1.9 * SR)
it = np.arange(ir_n) / SR
pre = int(0.018 * SR)


def ir():
    x = rng.standard_normal(ir_n) * np.exp(-it * 6.9 / 1.7)
    early = lp(x, 7500)
    late = lp(x, 2600)
    mix = np.clip(it / 0.5, 0, 1)
    y = early * (1 - mix) + late * mix
    y = np.concatenate([np.zeros(pre), y])
    return y / np.sqrt(np.sum(y**2))


wet_L = fftconvolve(verb_L, ir())[:n]
wet_R = fftconvolve(verb_R, ir())[:n]
L = dry_L + wet_L * 0.55
R = dry_R + wet_R * 0.55

# Master: clear rumble, gentle glue, fade out over the last 0.45 s so the card ends cleanly.
L = hp(L, 32)
R = hp(R, 32)
tail = np.clip((DUR - t) / 0.45, 0, 1) ** 1.5
L *= tail
R *= tail
L = np.tanh(L * 1.6) / 1.6
R = np.tanh(R * 1.6) / 1.6
peak = max(np.abs(L).max(), np.abs(R).max())
L, R = L / peak * 0.80, R / peak * 0.80  # -1.9 dBFS peak before loudness trim


def write_wav(path, l, r):
    pcm = np.stack([l, r], 1)
    pcm = np.clip(pcm, -1, 1)
    dither = (rng.random(pcm.shape) - rng.random(pcm.shape)) / 32768.0  # TPDF dither to 16-bit
    data = np.round((pcm + dither) * 32767).astype("<i2")
    with wave.open(path, "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(data.tobytes())


def loudness(path):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    summary = out[out.rfind("Summary:"):]
    i = float(summary.split("I:")[1].split("LUFS")[0])
    tp = float(summary.split("Peak:")[1].split("dBFS")[0])
    return i, tp


TARGET = -16.0  # a touch under Vueio's -14 LUFS masters, so the card never jumps out louder than the video
out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "brand", "vueio-end-sting.flac")
with tempfile.TemporaryDirectory() as d:
    probe = os.path.join(d, "probe.wav")
    write_wav(probe, L, R)
    i, tp = loudness(probe)
    gain = 10 ** ((TARGET - i) / 20)
    gain = min(gain, 10 ** ((-1.0 - tp) / 20))  # keep the true peak at or under -1 dBTP
    final = os.path.join(d, "final.wav")
    write_wav(final, L * gain, R * gain)
    i2, tp2 = loudness(final)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", final, "-c:a", "flac", "-compression_level", "8", out_path], check=True)
print(f"{out_path}: {DUR:.1f} s, {i2:.1f} LUFS integrated, {tp2:.1f} dBTP peak")
