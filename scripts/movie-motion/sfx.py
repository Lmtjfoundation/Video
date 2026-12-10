#!/usr/bin/env python3
"""
Vueio SFX: the sounds of the effects in vfx.py, made from code and laid on the frame where each one happens.

  python sfx.py cues.json seconds out.wav

cues.json is what engine.py writes: [{"t": 3.27, "kind": "gunshot", "pan": -0.85, "gain": 1.0, "seed": 0}, ...]
out.wav is a 48 kHz stereo track as long as the film, silent between the effects, for the film's sound mix. It is
32-bit float so the loudest moments keep their true shape: the film's master limiter turns them down smoothly, where
clipping them here would add harsh highs.

Each sound is layered the way a sound designer builds one: a sharp transient for the attack, a body, a low thump or
boom you feel more than hear, and the space around it (early reflections off walls, then a reverb tail). Everything
comes from shaped noise and swept tones, so nothing is sampled or licensed and a film always sounds the same.

  gunshot    crack, muzzle blast, a low punch, slaps off the buildings and a long tail
  ricochet   a tick and a falling whine as a round sings off something hard
  explosion  crack, a deep boom and sub drop, a rolling roar, falling debris and a long rumble
  thunder    a ripping crack of several strokes, then a rumble that rolls and swells
  fire       the low roar of flames, their breath, crackle and pops, for as long as the shot
  sparks     a zap, a hiss and a shower of tiny crackles
  impact     a short whoosh into a punchy thump and smack
  splat      a wet slap with a dull thud and a few drops
"""
import json
import math
import struct
import sys

import numpy as np

SR = 48000
AIR = 16000  # the top of the effects' band (see air())
LEVEL = {"gunshot": 0.9, "ricochet": 0.4, "explosion": 1.0, "thunder": 0.85, "fire": 0.45, "sparks": 0.6, "impact": 0.8, "splat": 0.55}


def white(rng, n):
    return rng.standard_normal(n).astype(np.float32)


def band(x, lo=None, hi=None, order=2):
    """Zero-phase band-pass (a Butterworth-shaped response) in the frequency domain."""
    n = len(x)
    if n < 16:
        return x
    f = np.fft.rfftfreq(n, 1.0 / SR)
    H = np.ones_like(f)
    if hi:
        H /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        r = (np.maximum(f, 1e-6) / lo) ** order
        H *= r / np.sqrt(1 + r * r)
    return np.fft.irfft(np.fft.rfft(x) * H, n).astype(np.float32)


def unit(x):
    """Scale to unit RMS, so layers can be balanced by their weights."""
    return (x / (float(np.sqrt(np.mean(x * x))) + 1e-9)).astype(np.float32)


def env(n, attack, decay, delay=0.0, hold=0.0):
    """Silence until `delay`, rise over `attack` seconds, hold, then die away with time constant `decay`."""
    t = np.arange(n, dtype=np.float32) / SR - delay
    a = np.clip(t / attack, 0, 1) if attack > 0 else (t >= 0).astype(np.float32)
    return (a * np.exp(-np.maximum(0.0, t - attack - hold) / decay) * (t >= 0)).astype(np.float32)


def sweep(n, f0, f1, tau, vib=0.0, vib_rate=0.0):
    """A tone that slides from f0 Hz to f1 Hz with time constant tau: the punch of a shot, the drop of a boom."""
    t = np.arange(n) / SR
    f = (f1 + (f0 - f1) * np.exp(-t / tau)) * (1 + vib * np.sin(2 * np.pi * vib_rate * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32)


def wobble(rng, n, rate, depth):
    """A smooth random swell around 1 (rate: changes per second): thunder rolling, a fire breathing."""
    k = max(4, int(n / SR * rate) + 4)
    pts = rng.random(k)
    x = np.interp(np.linspace(0, k - 1, n), np.arange(k), pts)
    x = 0.5 - 0.5 * np.cos(np.pi * x)  # ease the corners
    return (1 - depth + 2 * depth * x).astype(np.float32)


def clicks(rng, n, rate, lo, hi, tau=(0.0005, 0.002), amp=1.0, start=0.0, decay=None):
    """Crackle: tiny bursts at random moments, most of them quiet and a few loud, band-limited to lo..hi Hz."""
    out = np.zeros(n, np.float32)
    dur = n / SR
    for t0 in rng.uniform(start, dur, rng.poisson(rate * max(0.0, dur - start))):
        if decay and rng.random() > math.exp(-(t0 - start) / decay):
            continue
        tt = rng.uniform(*tau)
        m = int(8 * tt * SR) + 8
        i = int(t0 * SR)
        if i + m >= n:
            continue
        a = amp * min(4.0, 0.25 + rng.pareto(1.7))
        out[i : i + m] += a * rng.standard_normal(m).astype(np.float32) * np.exp(-np.arange(m, dtype=np.float32) / (tt * SR))
    return band(out, lo, hi) / math.sqrt(max(1e-3, (hi - lo) / (SR / 2)))


def saturate(x, drive):
    """Soft clipping: rounds off the peaks and thickens the body, like a hot preamp."""
    return (np.tanh(x * drive) / math.tanh(drive)).astype(np.float32)


def peak(x, to=1.0):
    return (x * (to / (float(np.max(np.abs(x))) + 1e-9))).astype(np.float32)


# The sounds ---------------------------------------------------------------------------------------------------------


def gunshot(rng):
    n = int(0.6 * SR)
    crack = unit(band(white(rng, n), 1600, 13000)) * env(n, 0.0002, 0.0042)
    blast = unit(band(white(rng, n), 110, 2600)) * env(n, 0.0006, 0.032)
    punch = sweep(n, rng.uniform(150, 195), 44, 0.024) * env(n, 0.0006, 0.075)
    dry = peak(1.25 * crack + 0.95 * blast + 2.6 * punch)
    dry = peak(saturate(dry, 2.4))
    slap = rng.uniform(0.1, 0.17)
    return dry, {"rt": 1.8, "wet": 0.65, "early": [(0.009, 0.22), (0.021, 0.15), (slap, 0.24), (slap + rng.uniform(0.09, 0.15), 0.11)]}


def ricochet(rng):
    n = int(0.75 * SR)
    f0 = rng.uniform(3400, 4700)
    whine = sweep(n, f0, f0 * rng.uniform(0.36, 0.5), 0.13, vib=0.022, vib_rate=rng.uniform(22, 36))
    whine += 0.35 * sweep(n, 1.51 * f0, 0.7 * f0, 0.11, vib=0.03, vib_rate=31)
    whine *= env(n, 0.004, 0.15)
    tick = unit(band(white(rng, n), 1500, 11000)) * env(n, 0.0002, 0.0035)
    return peak(0.55 * whine + 0.9 * tick), {"rt": 1.3, "wet": 0.4, "early": [(0.012, 0.18)]}


def explosion(rng):
    n = int(6.5 * SR)
    crack = unit(band(white(rng, n), 450, 9000)) * env(n, 0.0006, 0.016)
    boom = unit(band(white(rng, n), 22, 170, order=3)) * env(n, 0.009, 0.7)
    sub = sweep(n, 78, 24, 0.42) * env(n, 0.005, 0.95)
    roar = unit(band(white(rng, n), 150, 1900)) * env(n, 0.02, 0.4) * wobble(rng, n, 14, 0.35)
    rumble = unit(band(white(rng, n), 18, 95, order=3)) * env(n, 0.25, 1.6) * wobble(rng, n, 2.0, 0.3)
    dry = peak(0.75 * crack + 1.9 * boom + 1.5 * sub + 0.6 * roar + 0.6 * rumble)
    dry = peak(saturate(dry, 2.0))
    debris = clicks(rng, n, 55, 1300, 9500, tau=(0.0003, 0.0015), amp=0.05, start=0.22, decay=1.1)
    debris += clicks(rng, n, 9, 300, 2600, tau=(0.003, 0.01), amp=0.09, start=0.35, decay=1.4)
    return peak(dry + debris), {"rt": 3.2, "wet": 0.38, "early": [(0.05, 0.2), (0.19, 0.14), (0.47, 0.1)]}


def thunder(rng):
    n = int(7.5 * SR)
    crack = np.zeros(n, np.float32)
    nz = unit(band(white(rng, n), 650, 11000))
    t0 = 0.0
    for k in range(int(rng.integers(5, 9))):  # a close strike tears in several strokes
        crack += nz * env(n, 0.0003, rng.uniform(0.004, 0.013), delay=t0) * (0.86**k)
        t0 += rng.uniform(0.006, 0.034)
    tear = unit(band(white(rng, n), 230, 3600)) * env(n, 0.004, 0.24) * wobble(rng, n, 45, 0.6)
    rumble = unit(band(white(rng, n), 20, 150, order=3)) * env(n, 0.3, 2.0, delay=0.06) * wobble(rng, n, 2.6, 0.55)
    sub = sweep(n, 62, 27, 1.1) * env(n, 0.15, 1.7, delay=0.05)
    dry = peak(1.0 * crack + 0.5 * tear + 0.9 * rumble + 0.5 * sub)
    return peak(saturate(dry, 1.6)), {"rt": 3.6, "wet": 0.42, "early": [(0.08, 0.15), (0.33, 0.12)]}


def fire(rng, dur):
    n = max(int(0.2 * SR), int(dur * SR))
    roar = unit(band(white(rng, n), 35, 420)) * wobble(rng, n, 3.0, 0.25)
    breath = unit(band(white(rng, n), 500, 2700)) * wobble(rng, n, 1.6, 0.6)
    crackle = clicks(rng, n, 17, 1800, 10000, tau=(0.0004, 0.002), amp=0.3)
    pops = clicks(rng, n, 1.7, 450, 3600, tau=(0.004, 0.012), amp=0.75)
    dry = 0.32 * roar + 0.08 * breath + crackle + pops
    t = np.arange(n) / SR
    dry *= np.clip(t / 0.35, 0, 1) * np.clip((n / SR - t) / 0.45, 0, 1)
    dry = dry * (0.25 / (float(np.sqrt(np.mean(dry * dry))) + 1e-9))  # a bed: set by its body, not its loudest pop
    return np.clip(dry, -1, 1), {"rt": 0.9, "wet": 0.2, "early": []}


def sparks(rng):
    n = int(1.7 * SR)
    zap = unit(band(white(rng, n), 1800, 12500)) * env(n, 0.0003, 0.008)
    hiss = unit(band(white(rng, n), 3500, 15500)) * env(n, 0.004, 0.33) * wobble(rng, n, 30, 0.7)
    crackle = clicks(rng, n, 75, 2500, 14500, tau=(0.0002, 0.001), amp=0.22, decay=0.5)
    return peak(0.8 * zap + 0.35 * hiss + 1.6 * crackle), {"rt": 1.0, "wet": 0.22, "early": [(0.015, 0.12)]}


def impact(rng):
    lead = 0.17
    n = int((lead + 0.9) * SR)
    i0 = int(lead * SR)
    t = np.arange(n) / SR
    whoosh = unit(band(white(rng, n), 350, 4200)) * (np.clip(t / lead, 0, 1) ** 3) * (t < lead)
    m = n - i0
    thump = sweep(m, rng.uniform(135, 165), 42, 0.034) * env(m, 0.0005, 0.075)
    smack = unit(band(white(rng, m), 420, 6500)) * env(m, 0.0003, 0.01)
    body = unit(band(white(rng, m), 60, 520)) * env(m, 0.001, 0.05)
    dry = 0.5 * whoosh
    dry[i0:] += 2.4 * thump + 0.75 * smack + 0.7 * body
    return peak(saturate(peak(dry), 1.8)), {"rt": 0.7, "wet": 0.18, "early": [(0.012, 0.12)], "lead": lead}


def splat(rng):
    n = int(0.65 * SR)
    slap = unit(band(white(rng, n), 900, 6200)) * env(n, 0.0003, 0.011)
    wet = unit(band(white(rng, n), 170, 1700)) * env(n, 0.0012, 0.055) * wobble(rng, n, 65, 0.5)
    thud = sweep(n, 130, 55, 0.03) * env(n, 0.0008, 0.05)
    drops = clicks(rng, n, 45, 1500, 7200, tau=(0.001, 0.003), amp=0.25, start=0.03, decay=0.09)
    return peak(0.6 * slap + 0.9 * wet + 1.2 * thud + drops), {"rt": 0.55, "wet": 0.12, "early": []}


SOUNDS = {"gunshot": gunshot, "ricochet": ricochet, "explosion": explosion, "thunder": thunder, "sparks": sparks, "impact": impact, "splat": splat}


# The space around a sound, and the whole track --------------------------------------------------------------------


def place(dry, pan, rng, rt, wet, early=()):
    """Pan a dry sound (constant power) and put it in a space: reflections, then a stereo reverb tail whose highs
    die first. Returns a (2, N) array a little longer than the sound."""
    n_ir = max(16, int(rt * SR))
    t = np.arange(n_ir) / SR
    tau = rt / 6.9  # rt is the time to fall 60 dB
    a = (max(-1.0, min(1.0, pan)) + 1) * math.pi / 4
    gains = (math.cos(a), math.sin(a))
    N = len(dry) + n_ir
    nfft = 1 << (N - 1).bit_length()
    D = np.fft.rfft(dry, nfft)
    out = np.zeros((2, N), np.float32)
    for ch in range(2):
        nz = white(rng, n_ir)
        tail = band(nz, lo=2200) * np.exp(-t / (0.45 * tau)) * 0.6 + band(nz, hi=2200) * np.exp(-t / tau)
        tail *= np.clip(t / 0.015, 0, 1)  # the tail builds up after the first reflections
        tail = tail / (float(np.sqrt(np.sum(tail * tail))) + 1e-9) * wet  # wet: the tail's share of the sound's energy, as an amplitude
        ir = tail.astype(np.float32)
        for d, g in early:  # walls: each side hears them a touch apart
            k = int(d * SR * (1 + (0.04 if ch else -0.04)))
            if 0 <= k < n_ir:
                ir[k] += g * (1.25 if (ch == 0) == (pan < 0) else 0.8)
        side = gains[ch]
        out[ch, : len(dry)] += dry * side
        out[ch] += np.fft.irfft(D * np.fft.rfft(ir, nfft), nfft)[:N].astype(np.float32) * (0.55 + 0.45 * side)
    return out


def air(st, block=1 << 20, pad=512):
    """Keep the track under AIR Hz with a steep, zero-phase low-pass, worked through in blocks so a long film needs
    little memory. AAC at 192 kb/s keeps only up to about 18 kHz; when the encoder cuts the top off a sharp crack, the
    crack's peaks overshoot (by up to 4 dB in tests, past full scale). Rolled off here, there's nothing left for the
    encoder to cut. The filter rings for well under `pad` samples (-80 dB within 64), so the blocks join seamlessly."""
    out = np.empty_like(st)
    n = st.shape[1]
    z = np.zeros(pad, np.float32)
    for s in range(0, n, block):
        e = min(n, s + block)
        a, b = max(0, s - pad), min(n, e + pad)
        for ch in range(st.shape[0]):
            seg = np.concatenate([z, st[ch, a:b], z])
            k = pad + s - a
            out[ch, s:e] = band(seg, hi=AIR, order=8)[k : k + e - s]
    return out


def bus_limit(st, ceiling=0.89, look=0.0015, release=0.09, B=32):
    """A look-ahead limiter on the effects bus, the way a mixer rides the effects fader: when shots pile up (a volley,
    each one's slap and tail on top of the next) the whole track is turned down just before the peak and back up
    over `release`, so it stays under `ceiling` (-1 dBFS) without clipping, which would add harsh highs.

    The gain is worked out per B samples: the most each block may have, held from `look` seconds before it to `look`
    seconds after, then eased back up; a moving average over the look-ahead turns those steps into ramps. Each
    sample's gain is the average of block gains that are all at or under its own block's limit, so no sample
    passes the ceiling."""
    n = st.shape[1]
    nb = -(-n // B)
    d = np.pad(np.abs(st).max(axis=0), (0, nb * B - n)).reshape(nb, B).max(axis=1)
    req = np.minimum(1.0, ceiling / np.maximum(d.astype(np.float64), 1e-9))
    if req.min() >= 1.0:
        return st
    la = max(1, int(round(look * SR / B)))
    h = req.copy()
    for k in range(1, la + 1):  # hold each limit over the blocks within the look-ahead, both sides
        h[:-k] = np.minimum(h[:-k], req[k:])
        h[k:] = np.minimum(h[k:], req[:-k])
    a = math.exp(-B / (release * SR))
    g = np.empty_like(h)
    cur = 1.0
    for i in range(nb):  # back up slowly after a peak
        cur = min(float(h[i]), 1.0 - (1.0 - cur) * a)
        g[i] = cur
    gs = np.repeat(g, B)
    W = la * B
    c = np.concatenate([[0.0], np.cumsum(np.concatenate([gs, np.full(W, gs[-1])]), dtype=np.float64)])  # float64: a long sum in float32 drifts
    gain = ((c[W : W + n] - c[:n]) / W).astype(np.float32)  # mean of gs[i .. i+W-1]
    return (st * gain).astype(np.float32)


def track(cues, seconds):
    n = int(max(0.1, seconds) * SR)
    out = np.zeros((2, n), np.float32)
    for c in cues:
        kind = c.get("kind")
        if kind != "fire" and kind not in SOUNDS:
            continue
        rng = np.random.default_rng(1009 + 7919 * int(c.get("seed", 0)) + int(round(float(c.get("t", 0)) * 1000)))
        if kind == "fire":
            dry, room = fire(rng, float(c.get("dur", 3.0)))
        else:
            dry, room = SOUNDS[kind](rng)
        dry = dry * LEVEL[kind] * float(c.get("gain", 1.0))
        st = place(dry, float(c.get("pan", 0.0)), rng, room["rt"], room["wet"], room.get("early", ()))
        i = int(round((float(c["t"]) - room.get("lead", 0.0)) * SR))
        j0 = max(0, -i)
        i = max(0, i)
        m = min(st.shape[1] - j0, n - i)
        if m > 0:
            out[:, i : i + m] += st[:, j0 : j0 + m]
    return bus_limit(air(out))


def write_wav(path, st):
    """A 32-bit float WAV (IEEE float, with its fact chunk), so peaks over full scale are kept, not clipped."""
    ch, n = st.shape
    data = np.ascontiguousarray(st.T, dtype="<f4").tobytes()
    fmt = struct.pack("<HHIIHHH", 3, ch, SR, SR * ch * 4, ch * 4, 32, 0)
    fact = struct.pack("<I", n)
    with open(path, "wb") as fh:
        fh.write(b"RIFF" + struct.pack("<I", 4 + 8 + len(fmt) + 8 + len(fact) + 8 + len(data)) + b"WAVE")
        fh.write(b"fmt " + struct.pack("<I", len(fmt)) + fmt)
        fh.write(b"fact" + struct.pack("<I", len(fact)) + fact)
        fh.write(b"data" + struct.pack("<I", len(data)) + data)


if __name__ == "__main__":
    with open(sys.argv[1]) as fh:
        cues = json.load(fh)
    write_wav(sys.argv[3], track(cues, float(sys.argv[2])))
