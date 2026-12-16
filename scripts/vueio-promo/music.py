#!/usr/bin/env python3
"""
The ad's score, sound design and final mix, all synthesised here (48 kHz stereo): no samples or stock audio, so every
sound is original and the mix can be remade exactly.

  python3 scripts/vueio-promo/music.py <voice dir> <out.wav> [--stems <dir>]

A 120 BPM track in A minor that follows the edit: a driving opening, a lighter "building" groove under the app, a dark
half-time bed under the true story, the drive again for characters, a cinematic hit for the film, a lift into the
end card, which lands on Vueio's end sting (assets/brand/vueio-end-sting.flac, C add9, the same as on every
watermarked video). Story moments get their own sounds: the street lights' hum dying, glass breaking on "one axe",
a car going up in flames. The app gets keys, a click, five chimes (one per finished step), pops for the networks.
The voiceover (timing.json) sits on top and the music ducks under it, its level set by measured loudness (ITU-R
BS.1770). Master: -14 LUFS integrated, true peak at most -2.5 dBTP, so it stays under -1 dBTP after AAC encoding.
Needs numpy, scipy and ffmpeg.
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt, sosfilt_zi

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SR = 48000
TL = json.load(open(os.path.join(HERE, "timeline.json")))
DUR = TL["duration"]
N = int(DUR * SR)
BEAT = 60.0 / TL["bpm"]
rng = np.random.default_rng(20261216)

vo_dir, out_wav = sys.argv[1], sys.argv[2]
stems = sys.argv[sys.argv.index("--stems") + 1] if "--stems" in sys.argv else None
TM = json.load(open(os.path.join(vo_dir, "timing.json")))


# ---------------------------------------------------------------- tools

def sos_lp(f, o=2):
    return butter(o, min(f, SR * 0.45), fs=SR, output="sos")


def sos_hp(f, o=2):
    return butter(o, f, btype="high", fs=SR, output="sos")


def lp(x, f, o=2):
    return sosfilt(sos_lp(f, o), x)


def hp(x, f, o=2):
    return sosfilt(sos_hp(f, o), x)


def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, min(b, SR * 0.45)], btype="band", fs=SR, output="sos"), x)


def sweep_lp(x, f_of_t, block=256, o=2):
    """A low-pass whose cutoff moves (f_of_t gives the cutoff at each block start, in Hz)."""
    y = np.zeros_like(x)
    zi = None
    for i in range(0, len(x), block):
        sos = sos_lp(float(f_of_t(i / SR)), o)
        if zi is None:
            zi = sosfilt_zi(sos) * 0.0
        y[i:i + block], zi = sosfilt(sos, x[i:i + block], zi=zi)
    return y


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def saw(freq, n, phase=0.0):
    """Band-limited sawtooth (PolyBLEP); freq is a number or an array per sample."""
    f = np.broadcast_to(np.asarray(freq, dtype=np.float64), (n,))
    dt = f / SR
    ph = (phase + np.cumsum(dt)) % 1.0
    y = 2.0 * ph - 1.0
    m = ph < dt
    x = ph[m] / dt[m]
    y[m] -= x + x - x * x - 1.0
    m = ph > 1.0 - dt
    x = (ph[m] - 1.0) / dt[m]
    y[m] -= x * x + x + x + 1.0
    return y


def square(freq, n, phase=0.0):
    """Band-limited square: two band-limited saws half a cycle apart."""
    return saw(freq, n, phase) - saw(freq, n, phase + 0.5)


def sine(freq, n, phase=0.0):
    f = np.broadcast_to(np.asarray(freq, dtype=np.float64), (n,))
    return np.sin(2 * np.pi * (phase + np.cumsum(f) / SR))


def adsr(n, a, d, s, r, hold):
    """Attack, decay, sustain level, release (seconds); the note is held for `hold` seconds, then released."""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = np.clip((t - hold) / max(r, 1e-4), 0, 1)
    return e * (1 - rel) ** 2 * (t < hold + r)


def put(bus, x, at, gain=1.0, pan=0.0):
    """Adds a mono (n,) or stereo (2, n) sound to a stereo bus at time `at`; pan -1..1 for mono sounds."""
    if x.ndim == 1:
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        x = np.vstack([x * l * 1.4142, x * r * 1.4142])
    i = int(round(at * SR))
    j0 = max(0, -i)
    i = max(i, 0)
    k = min(bus.shape[1], i + x.shape[1] - j0)
    if k > i:
        bus[:, i:k] += x[:, j0:j0 + (k - i)] * gain


def bus():
    return np.zeros((2, N))


def make_ir(rt60, damp=3500.0, pre=0.015, width=1.0):
    n = int(rt60 * SR)
    t = np.arange(n) / SR
    dec = np.exp(-6.91 * t / rt60)
    out = []
    for _ in range(2):
        z = rng.standard_normal(n) * dec
        dark = lp(z, damp)
        w = np.clip(t / (rt60 * 0.4), 0, 1)
        z = z * (1 - w) + dark * w
        z[: int(0.004 * SR)] *= np.linspace(0, 1, int(0.004 * SR))
        out.append(np.concatenate([np.zeros(int(pre * SR)), z]))
    ir = np.vstack(out)
    mid = ir.mean(axis=0)
    ir = mid + (ir - mid) * width
    return ir / np.sqrt(np.sum(ir ** 2) / 2)


IR_HALL = make_ir(2.4, 4200, 0.02)
IR_ROOM = make_ir(0.9, 6000, 0.008)


def verb(x, ir, wet):
    y = np.vstack([fftconvolve(x[0], ir[0])[: x.shape[1]], fftconvolve(x[1], ir[1])[: x.shape[1]]])
    return y * wet


def delay(x, sec, fb, wet, pingpong=True):
    d = int(sec * SR)
    y = np.zeros_like(x)
    tap = x.copy()
    g = wet
    for k in range(6):
        tap = np.roll(tap, d, axis=1)
        tap[:, :d] = 0
        if pingpong:
            tap = tap[::-1]
        y += tap * g
        g *= fb
    return lp(y, 5000)


# ---------------------------------------------------------------- instruments

def kick(level=1.0, n_sec=0.5):
    n = int(n_sec * SR)
    t = np.arange(n) / SR
    f = 47 + 105 * np.exp(-t * 30) + 20 * np.exp(-t * 6)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.5)
    click = hp(rng.standard_normal(n), 3000) * np.exp(-t * 900) * 0.35
    k = np.tanh(1.8 * (body + click)) / np.tanh(1.8)
    return k * level


def clap():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    z = bp(rng.standard_normal(n), 900, 5200)
    env = np.zeros(n)
    for off in (0.0, 0.0095, 0.019, 0.029):
        i = int(off * SR)
        env[i:] = np.maximum(env[i:], np.exp(-t[: n - i] / 0.0065))
    env = np.maximum(env, 0.55 * np.exp(-(t - 0.029) / 0.13) * (t >= 0.029))
    return z * env * 0.9


def snare():
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * 182 * t) + 0.5 * np.sin(2 * np.pi * 331 * t)) * np.exp(-t * 28)
    z = bp(rng.standard_normal(n), 1400, 9000) * np.exp(-t * 14)
    return np.tanh(1.4 * (0.6 * tone + 0.85 * z))


HAT_F = np.array([205.3, 304.4, 369.6, 522.7, 540.0, 800.0]) * 1.73


def hat(open_=False, level=1.0):
    n = int((0.32 if open_ else 0.09) * SR)
    t = np.arange(n) / SR
    metal = sum(square(f, n, rng.uniform()) for f in HAT_F)
    x = bp(metal, 7000, 14000) * 0.25 + hp(rng.standard_normal(n), 8000) * 0.6
    return x * np.exp(-t / (0.11 if open_ else 0.022)) * level


def tom(f0=96):
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    f = f0 * (0.62 + 0.38 * np.exp(-t * 9))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.2)
    skin = bp(rng.standard_normal(n), 200, 1800) * np.exp(-t * 30) * 0.4
    return np.tanh(1.5 * (body + skin))


def impact(size=1.0):
    n = int(2.6 * SR)
    t = np.arange(n) / SR
    f = 27 + 38 * np.exp(-t * 3.2)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.9) * (1 - np.exp(-t * 400))
    crack = lp(rng.standard_normal(n), 2600) * np.exp(-t * 11) * 0.55
    body = bp(rng.standard_normal(n), 60, 400) * np.exp(-t * 5) * 0.5
    x = np.tanh(1.3 * (sub + crack + body)) * size
    return np.vstack([x, x])


def whoosh(dur=0.5, lo=350, hi=6000, up=True):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = []
    for side in range(2):
        w = np.zeros(n)
        bands = 10
        for k in range(bands):
            u = k / (bands - 1)
            c = lo * (hi / lo) ** (u if up else 1 - u)
            centre = (k + 0.5) / bands * dur * 0.8
            w += bp(rng.standard_normal(n), c * 0.7, c * 1.4) * np.exp(-((t - centre) / (dur * 0.13)) ** 2)
        env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
        out.append(w * env)
    x = np.vstack(out)
    return x / (np.abs(x).max() + 1e-9)


def riser(dur=1.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    u = t / dur
    noise = sweep_lp(hp(rng.standard_normal(n), 200), lambda s: 400 * (9000 / 400) ** (s / dur))
    tone = sum(saw(220 * (6 ** u) * d, n) for d in (0.995, 1.0, 1.006)) / 3
    tone = sweep_lp(tone, lambda s: 600 * (8000 / 600) ** (s / dur))
    env = u ** 2.2 * (1 - np.clip((t - dur + 0.03) / 0.03, 0, 1))
    x = (0.8 * noise + 0.3 * tone) * env
    return np.vstack([x, np.roll(x, 37)]) / (np.abs(x).max() + 1e-9)


def downlifter(dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sweep_lp(rng.standard_normal(n), lambda s: 7000 * (250 / 7000) ** (s / dur))
    x *= np.exp(-t * 3.2) * (1 - np.exp(-t * 200))
    return np.vstack([x, np.roll(x, 53)]) / (np.abs(x).max() + 1e-9)


def key_tap():
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    f = rng.uniform(2600, 4600)
    ping = np.sin(2 * np.pi * f * t) * np.exp(-t * rng.uniform(260, 420))
    tick = hp(rng.standard_normal(n), 2500) * np.exp(-t * 900)
    thock = np.sin(2 * np.pi * rng.uniform(140, 190) * t) * np.exp(-t * 120)
    return (0.5 * ping + 0.7 * tick + 0.5 * thock) * rng.uniform(0.55, 1.0)


def ui_click():
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    tick = np.sin(2 * np.pi * 3200 * t) * np.exp(-t * 700) + hp(rng.standard_normal(n), 3000) * np.exp(-t * 1500) * 0.6
    thock = np.sin(2 * np.pi * 125 * t) * np.exp(-t * 45)
    return 0.6 * tick + 0.9 * thock


def chime(f):
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1.0, 3.2), (2.0, 0.42, 5.5), (3.01, 0.22, 8.0), (4.17, 0.12, 12.0)))
    return x * (1 - np.exp(-t * 900))


def pop(f=520):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    fr = f * (1 + 1.1 * (1 - np.exp(-t * 60)))
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 38) * (1 - np.exp(-t * 2000))


def tap(f=320):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    body = np.sin(2 * np.pi * f * t) * np.exp(-t * 55)
    z = bp(rng.standard_normal(n), 700, 3500) * np.exp(-t * 160)
    return 0.7 * body + 0.5 * z


def glass(dur=1.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((2, n))
    crack = hp(rng.standard_normal(n), 1200) * np.exp(-t * 60)
    out += np.vstack([crack, crack]) * 0.8
    for _ in range(90):
        at = rng.exponential(0.09)
        if at > dur * 0.6:
            continue
        f = rng.uniform(2200, 11000)
        d = rng.uniform(0.02, 0.22)
        m = n - int(at * SR)
        tt = np.arange(m) / SR
        ping = np.sin(2 * np.pi * f * tt + rng.uniform(0, 6.28)) * np.exp(-tt / d) * rng.uniform(0.15, 0.6) * np.exp(-at * 4)
        pan = rng.uniform(-0.8, 0.8)
        out[0, int(at * SR):] += ping * (1 - pan) / 2
        out[1, int(at * SR):] += ping * (1 + pan) / 2
    return out / (np.abs(out).max() + 1e-9)


def hum(dur, fade_at):
    """Mains hum of street lights that dies with a falling pitch at `fade_at` (seconds into the sound)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    drop = np.where(t < fade_at, 1.0, np.exp(-(t - fade_at) * 2.2) * 0.45 + 0.55 * np.exp(-(t - fade_at) * 7))
    f = 50 * np.where(t < fade_at, 1.0, 0.62 + 0.38 * np.exp(-(t - fade_at) * 4))
    ph = np.cumsum(f) / SR
    x = sum(a * np.sin(2 * np.pi * k * ph) for k, a in ((1, 0.6), (2, 1.0), (3, 0.5), (4, 0.35), (6, 0.2)))
    buzz = bp(rng.standard_normal(n), 1800, 6000) * (0.5 + 0.5 * np.sin(2 * np.pi * 100 * ph)) * 0.25
    env = np.clip(t / 0.6, 0, 1) * np.clip(np.where(t < fade_at, 1, drop), 0, 1)
    return (x + buzz) * env


def breaker():
    n = int(0.6 * SR)
    t = np.arange(n) / SR
    clunk = np.sin(2 * np.pi * 70 * t) * np.exp(-t * 18) + lp(rng.standard_normal(n), 1500) * np.exp(-t * 40) * 0.8
    snap = hp(rng.standard_normal(n), 2500) * np.exp(-t * 400) * 0.6
    return clunk + snap


def fire(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    roar = bp(rng.standard_normal(n), 250, 1300) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.7 * t + 1))
    rumble = lp(rng.standard_normal(n), 140) * 2.0
    out = np.vstack([roar + rumble, np.roll(roar, 811) + rumble])
    for _ in range(int(dur * 30)):
        at = rng.uniform(0, dur - 0.02)
        m = int(0.012 * SR)
        tt = np.arange(m) / SR
        c = bp(rng.standard_normal(m), 1000, 7000) * np.exp(-tt / rng.uniform(0.0015, 0.006)) * min(rng.pareto(2.5), 3.0) * 0.6
        pan = rng.uniform(-0.9, 0.9)
        i = int(at * SR)
        out[0, i:i + m] += c * (1 - pan) / 2
        out[1, i:i + m] += c * (1 + pan) / 2
    return out / (np.abs(out).max() + 1e-9)


def ignite():
    """A burst of flame: a breathy whoomp that opens up, over a low thump."""
    n = int(1.6 * SR)
    t = np.arange(n) / SR
    body = sweep_lp(rng.standard_normal(n), lambda s: 300 + 3200 * (1 - np.exp(-s * 9)) * np.exp(-s * 1.2))
    body *= (1 - np.exp(-t * 35)) * np.exp(-t * 2.4)
    thump = np.sin(2 * np.pi * np.cumsum(60 + 40 * np.exp(-t * 20)) / SR) * np.exp(-t * 7) * 0.8
    x = body / (np.abs(body).max() + 1e-9) + thump
    return np.vstack([x, np.roll(x, 97)])


def shimmer(dur):
    """A bright glint sweeping upward, for the shine across the button."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sweep_lp(hp(rng.standard_normal(n), 5000), lambda s: 7000 + 9000 * s / dur) * np.sin(np.pi * t / dur) ** 2
    return np.vstack([x, np.roll(x, 29)]) / (np.abs(x).max() + 1e-9)


def braam(root=33, dur=2.4):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for m, a in ((root, 1.0), (root + 12, 0.8), (root + 19, 0.45), (root + 24, 0.3)):
        for d in (-0.08, 0.0, 0.07):
            x += saw(hz(m + d), n, rng.uniform()) * a
    x = sweep_lp(x, lambda s: 180 + 2200 * np.exp(-s * 2.2) * (1 - np.exp(-s * 30)))
    x = np.tanh(0.9 * x / 3)
    env = (1 - np.exp(-t * 60)) * np.exp(-t * 1.1)
    return np.vstack([x * env, np.roll(x, 61) * env])


# ---------------------------------------------------------------- the score

CH = {  # bass note, then the pad's notes (MIDI)
    "Am": (45, [57, 60, 64, 71]),
    "F": (41, [53, 57, 60, 67]),
    "C": (48, [55, 60, 64, 74]),
    "G": (43, [55, 59, 62, 69]),
    "Dm": (38, [53, 57, 62, 64]),
    "E": (40, [52, 56, 59, 62]),
}
S = TL["scenes"]
SECTIONS = [
    ("drive", S["hook"], ["Am", "F"]),
    ("build", S["ui"], ["C", "G", "Am"]),
    ("dark", S["story"], ["Am", "F", "Dm", "E", "Am", "F"]),
    ("drive", S["chars"], ["C", "G"]),
    ("epic", S["film"], ["Am", "F"]),
    ("drive", S["auto"], ["F", "G"]),
    ("end", S["end"], ["C"]),
]

drums, bass, pads, keys, fx = bus(), bus(), bus(), bus(), bus()
kicks = []


def pad_chord(notes, dur, cutoff, level, attack=0.25):
    n = int((dur + 0.9) * SR)
    out = np.zeros((2, n))
    for m in notes:
        for side in range(2):
            v = sum(saw(hz(m + c / 100), n, rng.uniform()) for c in ((-11, 0, 7) if side == 0 else (-6, 4, 12)))
            out[side] += v / 3
    out = np.vstack([lp(out[0], cutoff), lp(out[1], cutoff)])
    env = adsr(n, attack, 0.8, 0.75, 0.8, dur)
    return out * env * level / len(notes)


def pluck(m, level=1.0, bright=4500):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    x = 0.65 * saw(hz(m), n) + 0.35 * square(hz(m), n)
    dark, light = lp(x, 650), lp(x, bright)
    w = np.exp(-t / 0.05)
    return (dark * (1 - w) + light * w) * np.exp(-t / 0.16) * (1 - np.exp(-t * 3000)) * level


def bass_note(m, dur, level=1.0, drive=2.0):
    n = int((dur + 0.08) * SR)
    t = np.arange(n) / SR
    f = hz(m)
    sub = np.sin(2 * np.pi * f * t)
    top = np.tanh(drive * (np.sin(4 * np.pi * f * t) + 0.3 * saw(2 * f, n))) / np.tanh(drive)
    top = lp(top, 1100)
    env = adsr(n, 0.006, 0.25, 0.8, 0.06, dur)
    return (0.85 * sub + 0.45 * top) * env * level


for style, (a, b), chords in SECTIONS:
    beats = int(round((b - a) / BEAT))
    for k in range(beats):
        tb = a + k * BEAT
        ci = min(k // 4, len(chords) - 1)
        root, notes = CH[chords[ci]]
        new_chord = k % 4 == 0
        span = min(4, beats - (k // 4) * 4) * BEAT  # this chord's length
        if style == "drive":
            put(drums, kick(1.0), tb)
            kicks.append(tb)
            if k % 2 == 1:
                put(drums, clap(), tb, 0.55, 0.0)
            put(drums, hat(level=0.5), tb + BEAT / 2, 1.0, 0.25)
            put(drums, hat(level=0.18), tb + BEAT / 4, 1.0, -0.2)
            put(drums, hat(level=0.22), tb + 3 * BEAT / 4, 1.0, 0.2)
            for e in range(2):
                put(bass, bass_note(root - 12 + (12 if e == 1 else 0), BEAT / 2 - 0.03, 0.55), tb + e * BEAT / 2)
            if new_chord:
                put(pads, pad_chord(notes, span, 3200, 0.55), tb)
            arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[3], notes[2] + 12, notes[1] + 12, notes[3] + 12, notes[2] + 12]
            for s16 in range(4):
                put(keys, pluck(arp[(k * 4 + s16) % 8], 0.32), tb + s16 * BEAT / 4, 1.0, 0.35 if s16 % 2 else -0.35)
        elif style == "build":
            u = (tb - a) / (b - a)
            if new_chord:
                c = 700 + 2600 * ((k / beats) ** 1.4)
                put(pads, pad_chord(notes, span, c, 0.5, attack=0.4), tb)
                put(bass, bass_note(root - 12, span - 0.05, 0.42, 1.2), tb)
            for s16 in range(4):
                put(drums, hat(level=0.12 + 0.16 * u + (0.1 if s16 == 2 else 0)), tb + s16 * BEAT / 4, 1.0, 0.3 if s16 % 2 else -0.3)
            arp = [notes[0] + 12, notes[2] + 12, notes[1] + 12, notes[3] + 12]
            for s16 in range(4):
                put(keys, pluck(arp[(k * 4 + s16) % 4], 0.18 + 0.12 * u, 2500 + 4000 * u), tb + s16 * BEAT / 4, 1.0, 0.4 if s16 % 2 else -0.4)
            if k >= beats - 4:  # the drums come back in a rising roll
                for s16 in range(4 if k < beats - 2 else 8):
                    step = BEAT / (4 if k < beats - 2 else 8)
                    put(drums, snare() * 0.12 * (0.4 + u), tb + s16 * step, 1.0, 0.0)
        elif style == "dark":
            bar_pos = k % 4
            if bar_pos == 0:
                put(drums, kick(0.95), tb)
                kicks.append(tb)
            if bar_pos == 1:
                put(drums, kick(0.6), tb + BEAT / 2)
                kicks.append(tb + BEAT / 2)
            if bar_pos == 2:
                put(drums, snare(), tb, 0.38)
            put(drums, hat(level=0.16), tb + BEAT / 2, 1.0, 0.3)
            if new_chord:
                put(pads, pad_chord(notes, span, 950, 0.62, attack=0.5), tb)
                put(pads, pad_chord([notes[-1] + 12], span, 2400, 0.16, attack=0.9), tb)
                put(bass, bass_note(root - 12, span - 0.05, 0.62, 1.4), tb)
                put(keys, pluck(notes[0] + 24, 0.14, 2200), tb + BEAT * 1.5, 1.0, -0.3)
                put(keys, pluck(notes[2] + 12, 0.11, 2200), tb + BEAT * 2.5, 1.0, 0.3)
        elif style == "epic":
            put(drums, kick(1.05), tb)
            kicks.append(tb)
            put(drums, tom(92 if k % 2 == 0 else 74), tb + BEAT / 2, 0.55, -0.2 if k % 2 else 0.2)
            if k % 2 == 1:
                put(drums, clap(), tb, 0.6)
            put(drums, hat(level=0.42), tb + BEAT / 2, 1.0, 0.25)
            for e in range(2):
                put(bass, bass_note(root - 12, BEAT / 2 - 0.03, 0.6, 2.6), tb + e * BEAT / 2)
            if new_chord:
                put(pads, pad_chord(notes, span, 2600, 0.55), tb)
        elif style == "end":
            pass

# Cadence into the end card: a G with a rising roll, then C add9 for the logo.
a_end = S["end"][0]
put(pads, pad_chord([55, 60, 64, 74, 79], DUR - a_end - 0.6, 2800, 0.75, attack=0.06), a_end)
end_bass = bass_note(36, DUR - a_end, 0.7, 1.4)
end_bass *= np.clip((DUR - 0.2 - a_end - np.arange(end_bass.size) / SR) / 1.6, 0, 1)  # rings out with the picture's fade
put(bass, end_bass, a_end)
for i, s16 in enumerate(np.arange(S["auto"][1] - 1.0, S["auto"][1], BEAT / 4)):
    put(drums, snare() * (0.08 + 0.3 * i / 8), s16, 1.0)

# ---------------------------------------------------------------- sound design

# hook: an impact to open, a swish on every cut
put(fx, impact(0.85), 0.0)
for c in TL["hookCuts"][1:]:
    put(fx, whoosh(0.28, 800, 9000), c - 0.14, 0.22)
put(fx, downlifter(0.9), S["ui"][0] - 0.12, 0.35)

# the app: keys, the click, a chime per finished step
ui = TL["ui"]
r_ = 7
gaps = []
for ch in TL["idea"]:
    r_ = (r_ * 16807) % 2147483647
    gaps.append((1.5 if ch == " " else 1.0) * (0.6 + r_ / 2147483647 * 0.8))
acc = np.cumsum(gaps) / sum(gaps)
for ch, f_ in zip(TL["idea"], acc):
    put(fx, key_tap() * (1.25 if ch == " " else 1.0), ui["typeStart"] + (ui["typeEnd"] - ui["typeStart"]) * f_, 0.3, rng.uniform(-0.25, 0.25))
put(fx, ui_click(), ui["click"], 0.55)
put(fx, whoosh(0.35, 500, 5000), ui["click"] + 0.1, 0.12)
a3 = TM["a3"]["words"]
ticks = [a3[1]["s"] + 0.1, a3[3]["s"] + 0.1, a3[5]["s"] + 0.1, a3[8]["s"] + 0.1, ui["zoom"] - 0.12]
for i, (tk, f) in enumerate(zip(ticks, (1318.5, 1568.0, 1760.0, 2093.0, 2637.0))):
    put(fx, chime(f), tk, 0.16, -0.3 + 0.15 * i)
put(fx, riser(1.6), S["story"][0] - 1.55, 0.42)
put(fx, whoosh(0.4, 300, 7000), ui["zoom"], 0.3)

# the true story: street-light hum that dies, glass on "axe", the burning car
st = S["story"][0]
n1 = TM["n1"]["words"]
dark_at = n1[-1]["s"] + 0.05
put(fx, impact(0.7), st + 0.03)
put(fx, hum(dark_at - st + 1.4, dark_at - st), st, 0.075)
put(fx, breaker(), dark_at, 0.35)
put(fx, whoosh(0.5, 250, 3000, up=False), TL["storyCuts"][1] - 0.25, 0.14)
axe = TM["n2"]["words"][3]["s"] + 0.04
put(fx, glass(), axe, 0.3)
put(fx, whoosh(0.5, 250, 3000, up=False), TL["storyCuts"][2] - 0.25, 0.14)
fire_len = S["story"][1] - TL["storyCuts"][2] + 0.5
f = fire(fire_len)
fenv = np.clip(np.arange(f.shape[1]) / SR / 0.5, 0, 1) * np.clip((fire_len - np.arange(f.shape[1]) / SR) / 0.4, 0, 1)
put(fx, f * fenv, TL["storyCuts"][2] - 0.1, 0.16)
put(fx, ignite(), TM["n3"]["words"][5]["s"] - 0.06, 0.5)

# characters: a swish for the move, a soft tap as each card lands, a blip for each check
ch0 = S["chars"][0]
put(fx, whoosh(0.45, 400, 8000), ch0 - 0.25, 0.3)
put(fx, whoosh(0.35, 600, 6000), ch0 + 0.62, 0.12)
for i, d in enumerate((0.0, 0.2, 0.4)):
    t0 = ch0 + 0.85 + d
    put(fx, whoosh(0.3, 700, 7000), t0 - 0.05, 0.12, (-0.5, 0.0, 0.5)[i])
    put(fx, tap(300 + 40 * i), t0 + 0.42, 0.22, (-0.5, 0.0, 0.5)[i])
    put(fx, pop(900 + 120 * i), t0 + 0.47, 0.14, (-0.5, 0.0, 0.5)[i])

# film: a cinematic hit, swishes on the cuts
fi = S["film"][0]
put(fx, braam(33), fi, 0.32)
put(fx, impact(1.0), fi, 0.75)
for c in TL["filmCuts"][1:]:
    put(fx, whoosh(0.3, 600, 8000), c - 0.15, 0.2)
put(fx, whoosh(0.5, 300, 6000, up=False), S["film"][1] - 0.2, 0.22)

# autopilot: the switch, posts dropping into the week, the networks popping in
au = S["auto"][0]
put(fx, ui_click(), au + 0.32, 0.4)
for i in range(7):
    put(fx, tap(420 + 25 * i), au + 0.42 + i * 0.085 + 0.2, 0.16, -0.6 + i * 0.2)
for i in range(6):
    t0 = au + 0.85 + i * 0.1
    put(fx, pop(480 + 60 * i), t0 + 0.04, 0.2, (-0.4, 0, 0.4)[i % 3])
put(fx, riser(1.3), S["end"][0] - 1.25, 0.45)

# end card: the impact, Vueio's own sting (its logo lands 0.30 s in), sparkle
put(fx, impact(1.0), a_end, 0.8)
tmp = tempfile.mkdtemp()
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(ROOT, "assets", "brand", "vueio-end-sting.flac"), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_f32le", os.path.join(tmp, "sting.wav")], check=True)
_, sting = wavfile.read(os.path.join(tmp, "sting.wav"))
brand = bus()
put(brand, sting.T.astype(np.float64), a_end - 0.30)
at_cta = TM["a7"]["words"][1]["s"] - 0.08
put(fx, pop(660), at_cta + 0.03, 0.16)
put(fx, shimmer(0.75), at_cta + 0.7, 0.06)
put(fx, shimmer(0.75), at_cta + 2.2, 0.04)
for _ in range(26):
    at = a_end + 0.1 + rng.exponential(0.35)
    if at < DUR - 1.0:
        put(fx, chime(hz(rng.choice([84, 86, 88, 91, 93, 96]))) * 0.25, at, rng.uniform(0.05, 0.14), rng.uniform(-0.8, 0.8))

# ---------------------------------------------------------------- loudness (ITU-R BS.1770-4)

def kweight(x):
    x = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585], x, axis=-1)
    return lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], x, axis=-1)


def lu(p):
    return -0.691 + 10 * np.log10(np.asarray(p) + 1e-30)


def blocks(x, size=0.4, hop=0.1):
    """Mean K-weighted power of each block, channels summed."""
    p = (kweight(x) ** 2).sum(axis=0)
    c = np.concatenate([[0.0], np.cumsum(p)])
    b, h = int(size * SR), int(hop * SR)
    s = np.arange(0, max(1, len(p) - b + 1), h)
    return (c[np.minimum(s + b, len(p))] - c[s]) / b


def lufs(x):
    """Integrated loudness with the absolute (-70) and relative (-10 LU) gates."""
    ms = blocks(x)
    ms = ms[lu(ms) > -70]
    if not len(ms):
        return -np.inf
    ms = ms[lu(ms) > lu(ms.mean()) - 10]
    return float(lu(ms.mean()))


def true_peak(x, ov=4):
    """Per-sample peak of the 4x oversampled signal (the inter-sample peaks a DAC would make)."""
    u = np.abs(resample_poly(x, ov, 1, axis=1)).max(axis=0)
    return u[: x.shape[1] * ov].reshape(-1, ov).max(axis=1)


def limiter(x, ceiling_db=-1.5, look=0.005, release=0.12):
    """Look-ahead true-peak limiter: the gain is down before each peak arrives and recovers smoothly after."""
    c = 10 ** (ceiling_db / 20)
    g = np.minimum(1.0, c / np.maximum(true_peak(x), 1e-12))
    if g.min() >= 1.0:
        return x, 0.0
    L = int(look * SR)
    w = np.lib.stride_tricks.sliding_window_view(np.concatenate([g, np.ones(L - 1)]), L).min(axis=1)
    step = 32
    m = -(-len(w) // step)
    wb = np.concatenate([w, np.ones(m * step - len(w))]).reshape(m, step).min(axis=1)
    k = np.exp(-step / (release * SR))
    out = np.empty(m)
    cur = 1.0
    for i in range(m):
        cur = wb[i] if wb[i] < cur else wb[i] + (cur - wb[i]) * k
        out[i] = cur
    env = np.repeat(out, step)[: x.shape[1]]
    env = np.convolve(np.concatenate([np.ones(L - 1), env]), np.ones(L) / L, mode="valid")
    return x * env, float(20 * np.log10(env.min()))


# ---------------------------------------------------------------- voice

def load_voice(id_):
    sr, x = wavfile.read(os.path.join(vo_dir, TM[id_]["file"]))
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    x = resample_poly(x, SR, sr)
    x = hp(x, 75, 2)
    x = x + 0.3 * bp(x, 2400, 4500, 1)  # about +2 dB of presence
    # gentle level riding: 3:1 above -20 dBFS (30 ms RMS), smoothed
    win = int(0.03 * SR)
    db = 10 * np.log10(np.convolve(x ** 2, np.ones(win) / win, mode="same") + 1e-12)
    gr = np.where(db > -20, (db + 20) * (1 / 3 - 1), 0.0)
    return x * 10 ** (lp(gr, 12, 1) / 20)


def even_out(v2, target=-20.0, plr=11.0):
    """Every line equally loud (target LUFS), its peaks held within plr dB of that, as broadcast voice processing does."""
    for _ in range(3):
        v2 = v2 * 10 ** ((target - lufs(v2)) / 20)
        v2, _ = limiter(v2, ceiling_db=target + plr, look=0.003, release=0.06)
    return v2 * 10 ** ((target - lufs(v2)) / 20)


dry = bus()
for id_ in TM:
    v = load_voice(id_)
    put(dry, even_out(np.vstack([v, v])), TM[id_]["offset"])
voice = dry + verb(dry, IR_ROOM, 0.06)

# ---------------------------------------------------------------- mix

# sidechain: the music breathes with the kick
sc = np.ones(N)
t_all = np.arange(N) / SR
for tk in kicks:
    i = int(tk * SR)
    j = min(N, i + int(0.35 * SR))
    sc[i:j] = np.minimum(sc[i:j], 1 - 0.55 * np.exp(-(t_all[i:j] - tk) / 0.09))

pads_w = pads * sc + verb(pads, IR_HALL, 0.35)
keys_w = keys + delay(keys, BEAT * 0.75, 0.38, 0.32) + verb(keys, IR_HALL, 0.22)
bass_w = bass * (0.35 + 0.65 * sc)
drums_w = drums + verb(drums, IR_ROOM, 0.12)
music = drums_w * 0.8 + bass_w * 0.72 + pads_w * 0.55 + keys_w * 0.5
music = np.vstack([hp(music[0], 28), hp(music[1], 28)])
# section trims, so the bed sits at a similar depth under the voice whether the arrangement is busy or sparse
trim_db = {"drive": -1.5, "build": 3.5, "dark": 0.0, "epic": -1.0, "end": 0.0}
trim = np.zeros(N)
for style, (a, b), _ in SECTIONS:
    trim[int(a * SR): int(b * SR)] = trim_db[style]
music = music * 10 ** (lp(trim, 6, 1) / 20)
fx_w = fx + verb(fx, IR_HALL, 0.25)

# where the voice speaks (10 ms steps); the music dips 8 dB, 60 ms before each phrase, and holds through short gaps
step = 480
env = np.sqrt(lp(dry[0] ** 2, 8, 1).clip(0))
speaking = env[::step] > 0.01
held = np.lib.stride_tricks.sliding_window_view(np.concatenate([np.zeros(25, bool), speaking, np.zeros(6, bool)]), 32).max(axis=1)
g = np.ones(len(held))
cur = 1.0
for i, v in enumerate(held):
    target = 10 ** (-8 / 20) if v else 1.0
    cur += (target - cur) * (0.45 if target < cur else 0.06)
    g[i] = cur
duck = np.interp(np.arange(N), np.arange(len(g)) * step, g)
mask = np.repeat(speaking, step)[:N]

# levels set by measured loudness, relative to the voice:
#   music under speech -11 LU; effects' loudest moment +1 LU; the sting's loudest moment level with the voice
pv = (kweight(voice) ** 2).sum(axis=0)
Lv, Lv_speech = lufs(voice), float(lu(pv[mask].mean()))
md = music * duck
g_music = 10 ** ((Lv_speech - 11 - lu((kweight(md) ** 2).sum(axis=0)[mask].mean())) / 20)
fxd = fx_w * (0.55 + 0.45 * duck)
g_fx = 10 ** ((Lv + 1 - lu(blocks(fxd).max())) / 20)
bd = brand * (0.6 + 0.4 * duck)
g_brand = 10 ** ((Lv - lu(blocks(bd).max())) / 20)
parts = {"voice": voice, "music": md * g_music, "fx": fxd * g_fx, "sting": bd * g_brand}
mix = sum(parts.values())
mix = sosfilt(sos_hp(30, 4), mix, axis=-1)  # nothing below 30 Hz: no speaker plays it, and it only costs headroom

# fade the tail to silence by the last frame
tail = int(1.4 * SR)
fade = np.ones(N)
fade[-tail:] = np.linspace(1, 0, tail) ** 2
fade[: int(0.003 * SR)] = np.linspace(0, 1, int(0.003 * SR))
mix = mix * fade

# master: -14 LUFS integrated. Ceiling -2.5 dBTP: AAC adds about 1 dB of peak, and the delivered files keep under -1.
CEILING_DB = -2.5
gain = 10 ** ((-14 - lufs(mix)) / 20)
for _ in range(5):
    out, gr = limiter(mix * gain, ceiling_db=CEILING_DB)
    L = lufs(out)
    if abs(L + 14) < 0.05:
        break
    gain *= 10 ** ((-14 - L) / 20)
tp = 20 * np.log10(true_peak(out).max())
print(f"voice {Lv:.1f} LUFS; gains music {20*np.log10(g_music):+.1f} dB, fx {20*np.log10(g_fx):+.1f} dB, sting {20*np.log10(g_brand):+.1f} dB; "
      f"master {20*np.log10(gain):+.1f} dB, limiter max {gr:.1f} dB; result {L:.2f} LUFS, {tp:.2f} dBTP")
for name, (a, b) in TL["scenes"].items():
    i, j = int(a * SR), int(b * SR)
    print(f"  {name:6s} {a:5.1f}-{b:4.1f}s  {lufs(out[:, i:j]):6.1f} LUFS   music under voice {lu((kweight(parts['music'][:, i:j]) ** 2).sum(axis=0)[mask[i:j]].mean() if mask[i:j].any() else 0) - lu(pv[i:j][mask[i:j]].mean() if mask[i:j].any() else 1):+.1f} LU")
if stems:
    os.makedirs(stems, exist_ok=True)
    for name, x in parts.items():
        wavfile.write(os.path.join(stems, f"{name}.wav"), SR, (x * fade * gain).T.astype(np.float32))

raw = os.path.join(tmp, "mix.wav")
wavfile.write(raw, SR, out.T.astype(np.float32))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-c:a", "pcm_s24le", out_wav], check=True)
chk = subprocess.run(["ffmpeg", "-hide_banner", "-i", out_wav, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
print("ffmpeg check:", " ".join(chk[chk.rindex("Summary:"):].split()))
