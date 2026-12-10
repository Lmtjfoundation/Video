#!/usr/bin/env python3
"""
Vueio VFX: special effects the motion engine (engine.py) draws over a shot.

Every effect is made from code (noise, particles and a little physics), not stock footage, so it fits any picture,
costs nothing per film and comes out the same on every render. Effects are worked out at half resolution where that
can't be seen, and only around the moment they happen, so a frame stays quick on a CPU.

  blood       a splatter hits the lens: a wet blob, flying droplets and a fine mist, then it runs   (fiction only)
  blood_drip  blood runs down from the top of the frame                                               (fiction only)
  gunfire     shots from just off screen: muzzle flashes, the light they throw, recoil, ricochets and gun smoke
  explosion   a white flash, a fireball behind the people in the shot, a shockwave, burning debris and smoke
  fire        flames burning in the foreground, heat haze above them and flickering firelight
  smoke       smoke drifting through the shot, a haze that hangs in the light
  sparks      showers of hot sparks that arc and fall
  lightning   a branching bolt and a double flash of storm light
  impact      a hit: a flash, a punch-in, a colour split and a jolt

For each frame the engine calls zoom(t) on the camera, warp(f, t) on the raw shot, light(f, t, depth) before the
colour grade, shake(t) with its own camera shake, and lens(f, t) after the shake: what's on the lens doesn't move
when the camera does.
"""
import math

import cv2
import numpy as np

NAMES = ("blood", "blood_drip", "gunfire", "explosion", "fire", "smoke", "sparks", "lightning", "impact")
GORE = ("blood", "blood_drip")
TAU = 2 * math.pi


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def tile_noise(w, h, seed, beta=2.2, stretch=1.0, low=0.0):
    """Seamless fractal noise in 0..1: it wraps at the edges, so it can scroll forever. stretch > 1 makes the shapes
    tall (flames); low > 0 takes out the shapes bigger than about 1/low pixels."""
    rng = np.random.default_rng(seed)
    spec = np.fft.rfft2(rng.standard_normal((h, w)))
    fy = np.fft.fftfreq(h)[:, None] * stretch
    fx = np.fft.rfftfreq(w)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1.0
    amp = f ** (-beta / 2)
    if low > 0:
        amp = amp * (1 - np.exp(-((f / low) ** 2)))
    amp[0, 0] = 0.0
    n = np.fft.irfft2(spec * amp, s=(h, w))
    n = (n - n.mean()) / max(1e-9, float(n.std()))
    return np.clip(0.5 + 0.2 * n, 0, 1).astype(np.float32)


def sample(tex, X, Y):
    """Read a wrapping texture at (X, Y), with sub-pixel smoothness."""
    return cv2.remap(tex, X, Y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def blur(img, sigma):
    """A Gaussian blur; wide ones are done on a smaller copy, which looks the same and is much quicker."""
    if sigma < 6:
        return cv2.GaussianBlur(img, (0, 0), sigma)
    h, w = img.shape[:2]
    k = 4 if sigma >= 16 else 2
    small = cv2.resize(img, (max(1, w // k), max(1, h // k)), interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), sigma / k)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_LINEAR)


# Colour of burning things by heat: black, deep red, orange, yellow, white-hot.
_HEAT_KEYS = np.array(
    [[0.00, 0.00, 0.00, 0.00], [0.18, 0.24, 0.02, 0.00], [0.38, 0.74, 0.13, 0.01], [0.58, 1.00, 0.40, 0.04],
     [0.76, 1.00, 0.67, 0.16], [0.90, 1.00, 0.87, 0.50], [1.00, 1.00, 0.97, 0.86]], np.float32)
HEAT = np.stack([np.interp(np.linspace(0, 1, 256), _HEAT_KEYS[:, 0], _HEAT_KEYS[:, c]) for c in (1, 2, 3)], -1).astype(np.float32)


def heat_rgb(h):
    return HEAT[(np.clip(h, 0, 1) * 255).astype(np.uint8)]


def canvas(h, w):
    """An 8-bit drawing surface: OpenCV only smooths (anti-aliases) shapes on 8-bit pictures."""
    return np.zeros((h, w), np.uint8)


def pt(x, y):
    """A point for OpenCV drawing with 2 bits of sub-pixel precision (shift=2)."""
    return int(round(x * 4)), int(round(y * 4))


def bolt(rng, p0, p1, disp, levels):
    """A jagged lightning path from p0 to p1 by midpoint displacement."""
    pts = np.array([p0, p1], np.float32)
    for _ in range(levels):
        d = pts[1:] - pts[:-1]
        length = np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-6
        normal = np.stack([-d[:, 1], d[:, 0]], 1) / length
        mid = (pts[:-1] + pts[1:]) / 2 + normal * rng.normal(0, disp, (len(d), 1)).astype(np.float32)
        out = np.empty((len(pts) + len(mid), 2), np.float32)
        out[0::2], out[1::2] = pts, mid
        pts, disp = out, disp * 0.52
    return pts


def fold_x(pts, lo, hi):
    """Fold a path's points that stray past lo..hi (in x) back inside, so it keeps its jagged shape."""
    x = pts[:, 0]
    x = np.where(x < lo, 2 * lo - x, x)
    pts[:, 0] = np.clip(np.where(x > hi, 2 * hi - x, x), lo, hi)
    return pts


class Burst:
    """Particles thrown from one point, slowed by the air and pulled down by gravity: hot sparks or dark debris."""

    def __init__(self, rng, t0, x, y, n, speed, life, angle=-math.pi / 2, spread=math.pi, gravity=0.0, drag=1.5, kind="spark", size=1, streak=1.3):
        a = angle + rng.uniform(-spread, spread, n)
        s = rng.uniform(speed[0], speed[1], n)
        self.vx, self.vy = np.cos(a) * s, np.sin(a) * s
        self.life = rng.uniform(life[0], life[1], n)
        self.tint = rng.random(n)
        self.t0, self.x, self.y, self.g, self.k, self.kind, self.size, self.streak = t0, x, y, gravity, drag, kind, size, streak

    def at(self, age):
        e = (1 - math.exp(-self.k * age)) / self.k
        gk = self.g / self.k
        return self.x + self.vx * e, self.y + gk * age + (self.vy - gk) * e

    def draw(self, age, fps, light, dark):
        live = np.flatnonzero(age < self.life)
        if not len(live):
            return
        x1, y1 = self.at(age)
        x0, y0 = self.at(max(0.0, age - self.streak / fps))  # a streak as long as the shutter is open: motion blur
        heat = np.clip(1 - age / self.life, 0, 1)
        for i in live:
            if self.kind == "spark":
                hh = float(heat[i])
                b = 255 * 0.5 * (0.45 + 0.75 * hh) * (0.6 + 0.6 * float(self.tint[i]))  # half scale: room above white
                col = (min(255.0, b), min(255.0, b * (0.42 + 0.55 * hh)), min(255.0, b * (0.08 + 0.6 * hh * hh)))
                cv2.line(light, pt(x0[i], y0[i]), pt(x1[i], y1[i]), col, self.size, cv2.LINE_AA, 2)
            else:
                cv2.line(dark, pt(x0[i], y0[i]), pt(x1[i], y1[i]), 230, self.size + 1, cv2.LINE_AA, 2)


class Layers:
    """What the effects add to one frame, at half resolution, before it is scaled up and laid on the picture."""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.gain = self.over_c = self.over_a = self.screen = self.add = None

    def get(self, name):
        v = getattr(self, name)
        if v is None:
            v = np.zeros((self.h, self.w) if name == "over_a" else (self.h, self.w, 3), np.float32)
            setattr(self, name, v)
        return v

    def over(self, box, colour, alpha):
        """Lay a colour (an RGB triple, or an image the size of box) over what's there, with alpha (box-sized)."""
        c, a = self.get("over_c"), self.get("over_a")
        al = alpha[..., None]
        c[box] = c[box] * (1 - al) + colour * al
        a[box] = a[box] + alpha * (1 - a[box])

    def compose(self, f, W, H):
        def up(x):
            return cv2.resize(x, (W, H), interpolation=cv2.INTER_LINEAR)

        if self.gain is not None:  # light falling on the scene
            f = f * (1 + up(self.gain))
        if self.over_a is not None:  # smoke and debris in front of it
            a = np.clip(up(self.over_a), 0, 1)[..., None]
            f = f * (1 - a) + up(self.over_c)
        if self.screen is not None:  # flames and fireballs glow through
            f = np.clip(f, 0, 1)
            light = np.clip(up(self.screen), 0, 1)
            f = f + light * (1 - f)
        if self.add is not None:  # sparks, muzzle flashes, lightning
            f = f + up(self.add)
        return f


class SceneVFX:
    """The effects of one shot. Everything random is drawn from the shot's seed, so a re-render matches."""

    def __init__(self, names, W, H, dur, fps=30, focus=(0.5, 0.45), seed=0, fiction=False):
        names = set(names or ()) & set(NAMES)
        if not fiction:
            names -= set(GORE)
        self.names = names
        self.W, self.H, self.fps = int(W), int(H), float(fps)
        self.dur = max(0.5, float(dur))
        self.w, self.h = max(8, self.W // 2), max(8, self.H // 2)
        self.s = min(self.w, self.h) / 540.0  # 1.0 at 1080p, either way up
        self.focus = (float(focus[0]), float(focus[1]))
        self.rng = np.random.default_rng(7919 + 131 * int(seed))
        self.Y, self.X = np.mgrid[0 : self.h, 0 : self.w].astype(np.float32)
        self.shakes, self.punches, self.flashes, self.pulses, self.splits, self.bursts = [], [], [], [], [], []
        self.jolt = self.rng.normal(0, 1, (int(self.dur * self.fps) + 4, 2))
        self.hit = None  # the moment something hits; blood splats then
        self._grid = self._guess = None
        for name in ("gunfire", "explosion", "impact", "lightning", "fire", "smoke", "sparks", "blood", "blood_drip"):
            if name in names:
                getattr(self, "_init_" + name)()

    # Timing helpers -------------------------------------------------------------------------------------------------

    @staticmethod
    def _decay(events, t):
        """The sum of amount * e^(-(t - start) / decay) over the events that have started."""
        v = 0.0
        for t0, amount, d in events:
            if 0 <= t - t0 < 8 * d:
                v += amount * math.exp(-(t - t0) / d)
        return v

    def shake(self, t):
        """Extra camera shake (full-resolution pixels) from hits, shots and blasts."""
        amp = self._decay(self.shakes, t)
        if amp < 0.05:
            return 0.0, 0.0
        j = self.jolt[min(len(self.jolt) - 1, max(0, int(t * self.fps)))]
        return float(amp * j[0]), float(amp * j[1])

    def zoom(self, t):
        """A punch-in on hits and blasts: multiplies the camera's zoom."""
        return 1.0 + self._decay(self.punches, t)

    def _box(self, cx, cy, rx, ry=None):
        ry = rx if ry is None else ry
        x0, x1 = max(0, int(cx - rx)), min(self.w, int(cx + rx) + 1)
        y0, y1 = max(0, int(cy - ry)), min(self.h, int(cy + ry) + 1)
        return None if x1 <= x0 or y1 <= y0 else (slice(y0, y1), slice(x0, x1))

    def _far(self, dep):
        """1 for what's far from the camera (behind the people), 0 for what's near."""
        return smoothstep(0.68, 0.42, dep)

    def _guess_depth(self):
        """Without a depth map: the subject (at the focus point, and their body below it) is near, the ground nearer
        toward the bottom, and the rest (the sky, the back wall) far. Good enough to put a blast behind someone."""
        if self._guess is None:
            fx, fy = self.focus
            X, Y = self.X / self.w, self.Y / self.h
            head = np.exp(-(((X - fx) / 0.26) ** 2 + ((Y - fy) / 0.2) ** 2))
            body = np.exp(-(((X - fx) / 0.34) ** 2)) * smoothstep(fy - 0.05, fy + 0.15, Y)
            self._guess = np.clip(np.maximum(0.25 + 0.5 * Y, np.maximum(head, body)), 0, 1).astype(np.float32)
        return self._guess

    # Gunfire ----------------------------------------------------------------------------------------------------------

    def _init_gunfire(self):
        r, w, h, s = self.rng, self.w, self.h, self.s
        side = -1 if r.random() < 0.5 else 1  # the shooter is just off the left (-1) or right (+1) of the frame
        mx, my = w * (0.04 if side < 0 else 0.96), h * r.uniform(0.5, 0.68)
        base = 0.0 if side < 0 else math.pi
        aim = math.atan2(self.focus[1] * h - my, self.focus[0] * w - mx)
        aim = base + max(-0.35, min(0.35, (aim - base + math.pi) % TAU - math.pi))
        t = min(1.0, max(0.25, self.dur * 0.18))
        shots = list(t + np.cumsum([0.0] + list(r.uniform(0.085, 0.13, int(r.integers(2, 4))))))
        if self.dur > 2.8:
            t2 = max(shots[-1] + 0.7, self.dur * 0.58)
            shots += list(t2 + np.cumsum([0.0] + list(r.uniform(0.09, 0.14, int(r.integers(1, 3))))))
        self.shots = [x for x in shots if x < self.dur - 0.12] or [self.dur * 0.3]
        self.muzzles = []
        for _ in self.shots:
            length, width = r.uniform(85, 140) * s, r.uniform(20, 30) * s
            u = np.linspace(0, 1, 14)
            prof = width * np.sin(np.pi * u ** 0.7) * (0.75 + 0.5 * r.random(14))  # a ragged teardrop of flame
            plume = (r.normal(0, 0.05), length, u, prof)
            spikes = [(r.uniform(-1.15, 1.15), r.uniform(40, 115) * s, r.uniform(3.5, 7) * s) for _ in range(int(r.integers(5, 9)))]
            if r.random() < 0.6:  # side vents
                vent = r.uniform(22, 38) * s
                spikes += [(math.pi / 2, vent, 6 * s), (-math.pi / 2, vent, 6 * s)]
            self.muzzles.append((plume, spikes))
        self.g_pos, self.g_aim, self.g_side = (mx, my), aim, side
        self.g_light = np.exp(-(((self.X - mx) ** 2 + (self.Y - my) ** 2) / (2 * (0.65 * max(w, h)) ** 2))).astype(np.float32)
        self.g_tex = tile_noise(w, h, int(r.integers(1 << 30)), beta=3.0)
        self.g_hits = []
        for ts in self.shots:
            self.shakes.append((ts, 7.0 * s, 0.05))  # recoil
            hx = w * (r.uniform(0.55, 0.92) if side < 0 else r.uniform(0.08, 0.45))
            hy = h * r.uniform(0.3, 0.82)
            th = ts + r.uniform(0.02, 0.05)
            self.bursts.append(Burst(r, th, hx, hy, int(r.integers(10, 20)), (0.25 * h, 0.9 * h), (0.12, 0.4), spread=1.3, gravity=1.6 * h, drag=2.5, streak=0.8))
            self.g_hits.append((th, hx))
        if self.hit is None:
            self.hit = self.shots[0] + 0.04

    def _gunfire(self, t, layers, dep):
        mx, my = self.g_pos
        light = 0.0
        puff = None
        for j, ts in enumerate(self.shots):
            a = t - ts
            if a < 0:
                continue
            if a < 0.3:
                light += math.exp(-a / 0.04)
            if a < 2.0 / self.fps:
                self._muzzle(layers, self.muzzles[j], 1.0 if a < 1.0 / self.fps else 0.35)
            if a < 3.5:  # each shot leaves a puff of gun smoke drifting into the frame
                ca, sa = math.cos(self.g_aim), math.sin(self.g_aim)
                go = (40 + 70 * a) * self.s
                cx, cy = mx + ca * go, my + sa * go - 34 * a * self.s
                rho = (24 + 95 * math.sqrt(a)) * self.s
                amp = 0.22 * (1 - math.exp(-a / 0.06)) * math.exp(-a / 1.6)
                box = self._box(cx, cy, 2.6 * rho, 2.2 * rho)
                if box is not None and amp > 0.004:
                    puff = np.zeros((self.h, self.w), np.float32) if puff is None else puff
                    X, Y = self.X[box], self.Y[box]
                    g = np.exp(-(((X - cx) / rho) ** 2 + ((Y - cy) / (0.8 * rho)) ** 2))
                    n = sample(self.g_tex, X + (17 * t * self.s) % self.w, Y + (40 * t * self.s) % self.h)
                    puff[box] += amp * g * np.clip(0.3 + 1.4 * n, 0, 1.4)
        if puff is not None:
            full = (slice(None), slice(None))
            layers.over(full, np.array([0.66, 0.66, 0.65], np.float32), np.clip(puff, 0, 0.4))
        if light > 0.01:
            g = layers.get("gain")
            g += (light * 1.6 * self.g_light * (0.5 + 0.8 * dep))[..., None] * np.array([1.0, 0.78, 0.5], np.float32)

    def _muzzle(self, layers, shape, m):
        """One muzzle flash: a white-hot core, a ragged plume of flame forward, a star of spikes, and an orange bloom."""
        mx, my = self.g_pos
        s = self.s
        box = self._box(mx, my, 200 * s)
        if box is None:
            return
        (pd, length, u, prof), spikes = shape
        y0, x0 = box[0].start, box[1].start
        hh, ww = box[0].stop - y0, box[1].stop - x0
        c = canvas(hh, ww)
        lx, ly = mx - x0, my - y0
        a = self.g_aim + pd
        ca, sa = math.cos(a), math.sin(a)
        side = [pt(lx + ca * length * k - sa * w_, ly + sa * length * k + ca * w_) for k, w_ in zip(u, prof)]
        other = [pt(lx + ca * length * k + sa * w_, ly + sa * length * k - ca * w_) for k, w_ in zip(u[::-1], prof[::-1])]
        cv2.fillPoly(c, [np.array(side + other, np.int32)], 215, cv2.LINE_AA, 2)
        for d, slen, width in spikes:
            b = self.g_aim + d
            px, py = -math.sin(b) * width, math.cos(b) * width
            poly = np.array([pt(lx + px, ly + py), pt(lx + math.cos(b) * slen, ly + math.sin(b) * slen), pt(lx - px, ly - py)], np.int32)
            cv2.fillConvexPoly(c, poly, 235, cv2.LINE_AA, 2)
        cv2.circle(c, pt(lx, ly), int(4 * 12 * s), 255, -1, cv2.LINE_AA, 2)
        shape_ = cv2.GaussianBlur(c.astype(np.float32) / 255, (0, 0), 1.8 * s)
        fire = heat_rgb(shape_ * 1.08) * 1.4
        g1, g2 = blur(shape_, 8 * s), blur(shape_, 26 * s)
        add = layers.get("add")
        add[box] += m * (fire + g1[..., None] * np.array([1.6, 0.85, 0.28], np.float32) + g2[..., None] * np.array([2.0, 0.85, 0.22], np.float32))

    # Explosion --------------------------------------------------------------------------------------------------------

    def _init_explosion(self):
        r, w, h, s = self.rng, self.w, self.h, self.s
        t0 = min(1.4, max(0.25, self.dur * 0.22))
        fx = self.focus[0]
        side = -1 if fx > 0.5 else 1  # beside and above the subject, on the roomier side, so it reads as behind them
        cx = w * (0.5 + side * r.uniform(0.36, 0.44))  # partly out of frame, as a camera catches a blast
        cy = h * r.uniform(0.13, 0.22)
        # Billows reach about 1.24 R from the centre: this keeps the fireball in the upper corner, clear of the
        # subject's head and shoulders (it is drawn over the picture, so it can't pass behind them).
        self.e_t0, self.e_c, self.e_R = t0, (cx, cy), 0.23 * min(w, h)
        # The fireball is a cluster of billows that burst out, roll upward, cool and turn to smoke.
        self.e_puffs = [(r.uniform(0, TAU), r.uniform(0.0, 0.62) ** 0.8, r.uniform(0.32, 0.56), r.uniform(0.6, 1.5), r.uniform(0.75, 1.0)) for _ in range(18)]
        self.e_tex = tile_noise(w, h, int(r.integers(1 << 30)), beta=2.7)
        self.e_light = np.exp(-(((self.X - cx) ** 2 + (self.Y - cy) ** 2) / (2 * (0.7 * max(w, h)) ** 2))).astype(np.float32)
        self.shakes.append((t0, 30.0 * s, 0.32))
        self.punches.append((t0, 0.05, 0.22))
        self.flashes.append((t0, 1.1, 0.07))
        self.bursts.append(Burst(r, t0, cx, cy, 110, (0.3 * h, 1.4 * h), (0.5, 1.6), gravity=0.9 * h, drag=1.8, streak=0.6))
        self.bursts.append(Burst(r, t0, cx, cy, 26, (0.25 * h, 1.0 * h), (0.9, 2.2), gravity=1.2 * h, drag=1.2, kind="debris", size=2, streak=0.35))
        if self.hit is None:
            self.hit = t0

    def _explosion(self, t, layers, dep):
        a = t - self.e_t0
        if a < 0 or a > 9:
            return
        cx, cy = self.e_c
        s, h = self.s, self.h
        R = self.e_R * (1 - math.exp(-a / 0.12)) * (1 + 0.06 * a)
        if R < 2:
            return
        cool = math.exp(-a / 0.55)
        lift = 0.07 * h * a  # the whole cloud rises
        reach = R * 1.9 + 0.12 * h * a
        box = self._box(cx, cy - lift, reach, reach)
        if box is not None:
            X, Y = self.X[box], self.Y[box]
            dens = np.zeros(X.shape, np.float32)
            heat = np.zeros(X.shape, np.float32)
            for ang, d, size, rise, hot in self.e_puffs:
                px = cx + math.cos(ang) * d * R * (1 + 0.1 * a)
                py = cy + math.sin(ang) * d * R * 0.85 - lift * rise
                pr = size * R * (1 + 0.12 * a)
                q = 1 - ((X - px) ** 2 + (Y - py) ** 2) / (pr * pr)
                sphere = np.clip(q, 0, 1) ** 0.75
                dens = np.maximum(dens, sphere)
                heat = np.maximum(heat, sphere * hot * (1 - 0.35 * d))
            n = sample(self.e_tex, X + (12 * a * s) % self.w, Y + (55 * a * s) % self.h)
            fb = self._far(dep[box])
            dens = np.clip(dens * (0.75 + 0.6 * n), 0, 1) * fb
            body = smoothstep(0.05, 0.35, dens)
            temp = heat * (0.55 + 0.6 * n) * (0.15 + 1.05 * cool) + body * math.exp(-a / 0.18) * 0.6
            fire = heat_rgb(temp * 1.05) * (body * smoothstep(0.12, 0.35, temp))[..., None]  # only what's still hot glows
            if a > 0.1:  # the cooling billows turn to thick black smoke, lit from inside while they still burn
                smoke = smoothstep(0.05, 0.6, dens) * min(1.0, (a - 0.1) / 0.4) * (1 - 0.8 * cool) * 0.78 * math.exp(-max(0.0, a - 2.0) / 3.0)
                glow = fire @ np.array([0.3, 0.5, 0.2], np.float32)
                top = smoothstep(cy - lift + R, cy - lift - 1.5 * R, Y)  # billow tops catch the light
                grey = 0.045 + 0.17 * (0.35 + 0.65 * n) * top
                col = grey[..., None] * np.array([1.0, 0.97, 0.94], np.float32) + glow[..., None] * np.array([0.3, 0.12, 0.03], np.float32)
                layers.over(box, col, smoke)
            sc = layers.get("screen")
            sc[box] = np.maximum(sc[box], fire)
        light = 1.8 * math.exp(-a / 0.25) + 0.45 * math.exp(-a / 1.4)
        if light > 0.01:
            far = self._far(dep)
            g = layers.get("gain")
            g += (light * ((0.35 + 0.9 * self.e_light) + 0.25 * (1 - far)))[..., None] * np.array([1.0, 0.62, 0.3], np.float32)

    # Impact ------------------------------------------------------------------------------------------------------------

    def _init_impact(self):
        t0 = self.hit if self.hit is not None else min(1.2, max(0.2, self.dur * 0.28))
        s = self.s
        self.i_t0 = t0
        self.shakes.append((t0, 16.0 * s, 0.1))
        self.punches.append((t0, 0.07, 0.09))
        self.flashes.append((t0, 0.7, 0.035))
        self.splits.append((t0, 9.0 * s, 0.12))
        self.pulses.append((t0, 0.28, 0.16))
        if self.hit is None:
            self.hit = t0

    # Lightning ---------------------------------------------------------------------------------------------------------

    def _init_lightning(self):
        r, w, h = self.rng, self.w, self.h
        times = [min(max(0.25, self.dur * 0.25), self.dur - 0.4)] + ([self.dur * 0.68] if self.dur > 3.2 else [])
        self.strikes = []
        for ts in times:
            fx = self.focus[0]
            side = r.choice([-1, 1]) if 0.4 < fx < 0.6 else (-1 if fx > 0.5 else 1)
            # The sky beside the subject: the bolt is drawn over the picture, so it stays in the outer third of the frame,
            # forks outward, and any bend toward the middle is folded back, never across a face.
            lo, hi = (0.64 * w, 0.985 * w) if side > 0 else (0.015 * w, 0.36 * w)
            x0 = w * (0.5 + side * r.uniform(0.31, 0.41))
            x1, y1 = x0 + w * side * r.uniform(-0.02, 0.05), h * r.uniform(0.2, 0.32)
            main = fold_x(bolt(r, (x0, -0.02 * h), (x1, y1), 0.035 * h, 7), lo, hi)
            branches = []
            for _ in range(int(r.integers(3, 6))):
                i = int(r.integers(int(len(main) * 0.12), int(len(main) * 0.7)))
                d = main[min(i + 4, len(main) - 1)] - main[i]
                a = math.atan2(d[1], d[0]) - side * r.uniform(0.35, 0.9)  # forks lean away from the subject
                a = min(math.pi - 0.25, max(0.25, a))  # and head down, not up
                length = h * r.uniform(0.05, 0.14)
                end = (main[i][0] + math.cos(a) * length, main[i][1] + math.sin(a) * length)
                branches.append((fold_x(bolt(r, tuple(main[i]), end, 0.02 * h, 5), lo, hi), r.uniform(0.35, 0.7)))
            pattern = [1.0, 0.16, 0.95, 0.5, 0.22, 0.08, 0.03]
            self.strikes.append((ts, main, branches, pattern))

    def _lightning(self, t, layers, dep):
        for ts, main, branches, pattern in self.strikes:
            i = int((t - ts) * self.fps)
            if not 0 <= i < len(pattern):
                continue
            light = pattern[i]
            if light > 0.3:
                c = canvas(self.h, self.w)
                cv2.polylines(c, [np.round(main * 4).astype(np.int32)], False, 255, max(1, round(2 * self.s)), cv2.LINE_AA, 2)
                for b, wgt in branches:
                    cv2.polylines(c, [np.round(b * 4).astype(np.int32)], False, int(255 * wgt), 1, cv2.LINE_AA, 2)
                core = c.astype(np.float32) / 255 * self._far(dep)
                glow = blur(core, 3 * self.s)[..., None] * np.array([1.4, 1.5, 1.8], np.float32)
                glow += blur(core, 12 * self.s)[..., None] * np.array([0.9, 1.05, 1.6], np.float32)
                glow += blur(core, 40 * self.s)[..., None] * np.array([0.6, 0.75, 1.4], np.float32)
                layers.get("add")[...] += light * (core[..., None] * 1.6 + glow)
            g = layers.get("gain")
            g += (light * (0.6 + 1.4 * (1 - dep)))[..., None] * np.array([0.8, 0.87, 1.0], np.float32)

    # Fire -----------------------------------------------------------------------------------------------------------

    def _init_fire(self):
        r, w, h = self.rng, self.w, self.h
        self.f_tex = tile_noise(w, h, int(r.integers(1 << 30)), beta=2.0, stretch=2.6, low=0.004)
        self.f_tex2 = tile_noise(w, h, int(r.integers(1 << 30)), beta=2.4, stretch=1.4)
        self.f_phase = r.uniform(0, TAU, 4)
        self.f_H = (0.24 if h > w else 0.32) * h  # how high the flames reach, on average

    def _fire_rows(self):
        return max(0, int(self.h - 2.3 * self.f_H))

    def _fire(self, t, layers, dep):
        w, h, s = self.w, self.h, self.s
        y0 = self._fire_rows()
        box = (slice(y0, h), slice(0, w))
        X, Y = self.X[box], self.Y[box]
        ph = self.f_phase
        u = self.X[0] / w * TAU
        tall = 1 + 0.28 * np.sin(u * 1.7 + ph[0] + t * 1.1) + 0.16 * np.sin(u * 4.3 + ph[1] - t * 2.3) + 0.08 * np.sin(u * 9.1 + ph[2] + t * 3.7)
        yb = (h - 1 - Y) / (self.f_H * tall[None, :])
        wob = (sample(self.f_tex2, X, Y + (0.35 * h * t) % h) - 0.5) * 28 * s
        n = sample(self.f_tex, X + wob, Y + (0.95 * h * t) % h)
        n2 = sample(self.f_tex, X + 0.5 * w + 0.6 * wob, Y + (1.6 * h * t) % h)
        flick = 0.94 + 0.04 * math.sin(t * 13.0 + ph[3]) + 0.03 * math.sin(t * 29.0)
        heat = np.clip((1 - yb) * 1.1 + (0.62 * n + 0.38 * n2 - 0.5) * 2.0, 0, 1) ** 1.2 * flick
        fire = heat_rgb(heat)
        sc = layers.get("screen")
        sc[box] = np.maximum(sc[box], fire)
        layers.get("add")[box] += blur(fire, 10 * s) * 0.45
        g = layers.get("gain")
        lf = 0.86 + 0.1 * math.sin(t * 11.0 + ph[3]) + 0.06 * math.sin(t * 23.0 + ph[0])
        warm = lf * (0.2 + 0.55 * (self.Y / h) ** 2) * (0.7 + 0.5 * dep)
        g += warm[..., None] * np.array([1.0, 0.6, 0.26], np.float32)

    # Smoke ----------------------------------------------------------------------------------------------------------

    def _init_smoke(self):
        r = self.rng
        self.k_tex = tile_noise(self.w, self.h, int(r.integers(1 << 30)), beta=3.3, stretch=0.55)
        self.k_tex2 = tile_noise(self.w, self.h, int(r.integers(1 << 30)), beta=2.8, stretch=0.7)

    def _smoke(self, t, layers, dep):
        w, h, s = self.w, self.h, self.s
        X, Y = self.X, self.Y
        n = sample(self.k_tex, X + (9 * t * s) % w, Y + (0.07 * h * t) % h)
        n2 = sample(self.k_tex2, X - (14 * t * s) % w + (n - 0.5) * 40 * s, Y + (0.12 * h * t) % h)
        d = smoothstep(0.36, 0.72, 0.6 * n + 0.4 * n2)
        band = 0.6 + 0.4 * np.abs(Y / h - 0.5) * 2  # thickest at the top and bottom, thinner across the middle
        a = (0.08 + 0.5 * d) * band * min(1.0, t / 0.8 + 0.3) * (1 - 0.55 * (1 - self._far(dep)))
        # smoke scatters the light in the room: a soft grey that lifts the shadows, lighter where it's thick
        col = (0.2 + 0.16 * d + 0.06 * (n - 0.5))[..., None] * np.array([0.97, 0.98, 1.0], np.float32)
        layers.over((slice(None), slice(None)), col, a)

    # Sparks ---------------------------------------------------------------------------------------------------------

    def _init_sparks(self):
        r, w, h = self.rng, self.w, self.h
        n = max(2, min(5, int(self.dur / 1.4)))
        self.sp_at = []
        for i in range(n):
            tb = self.dur * (i + r.uniform(0.15, 0.6)) / n
            side = -1 if i % 2 == 0 else 1
            x, y = w * (0.5 + side * r.uniform(0.28, 0.44)), h * r.uniform(0.55, 0.88)
            tilt = side * r.uniform(0.15, 0.5)  # up and out, away from the middle of the frame
            self.bursts.append(Burst(r, tb, x, y, int(r.integers(55, 90)), (0.25 * h, 1.0 * h), (0.35, 1.15), angle=-math.pi / 2 + tilt, spread=1.15, gravity=1.5 * h, drag=1.2))
            self.sp_at.append((tb, x, y))

    def _bursts(self, t, layers):
        light = dark = None
        for b in self.bursts:
            age = t - b.t0
            if age < 0 or age > float(b.life.max()):
                continue
            if light is None:
                light, dark = np.zeros((self.h, self.w, 3), np.uint8), canvas(self.h, self.w)
            b.draw(age, self.fps, light, dark)
        for tb, x, y in getattr(self, "sp_at", ()):  # a hot flare where each shower starts
            a = t - tb
            box = self._box(x, y, 40 * self.s)
            if 0 <= a < 0.12 and box is not None:
                g = np.exp(-(((self.X[box] - x) ** 2 + (self.Y[box] - y) ** 2) / (2 * (9 * self.s) ** 2))) * (1 - a / 0.12) * 1.6
                layers.get("add")[box] += g[..., None] * np.array([1.0, 0.85, 0.55], np.float32)
        if light is None:
            return
        if dark.any():
            layers.over((slice(None), slice(None)), np.array([0.05, 0.04, 0.035], np.float32), dark.astype(np.float32) / 255)
        if light.any():
            lf = light.astype(np.float32) / 127.5  # drawn at half scale; back to full brightness
            layers.get("add")[...] += lf * 1.25 + blur(lf, 2.0 * self.s) * 1.4 + blur(lf, 7 * self.s) * 0.9

    # Blood ----------------------------------------------------------------------------------------------------------

    def _init_blood(self):
        r, w, h, s = self.rng, self.w, self.h, self.s
        t0 = self.hit if self.hit is not None else min(1.2, max(0.2, self.dur * 0.3))
        if self.hit is None:
            self.hit = t0
            self.shakes.append((t0, 8.0 * s, 0.07))
        self.b_t0 = t0
        self.pulses.append((t0, 0.22, 0.09))
        fx = self.focus[0]
        cx = w * ((0.8 if fx <= 0.5 else 0.2) + r.uniform(-0.05, 0.05))  # on the far side from the face
        cy = h * r.uniform(0.3, 0.68)
        S = r.uniform(0.09, 0.115) * min(w, h) * (1.15 if h > w else 1.0)
        out = math.atan2(cy - h / 2, cx - w / 2) + r.normal(0, 0.35)  # the spray flies outward
        box = self._box(cx, cy, 4.6 * S)
        y0, x0 = box[0].start, box[1].start
        X, Y = self.X[box] - x0, self.Y[box] - y0
        bh, bw = X.shape
        lx, ly = cx - x0, cy - y0
        # The main splash: a few heavy masses and lobes around them, with a wobbly outline.
        Xw = X + (tile_noise(bw, bh, int(r.integers(1 << 30)), beta=2.8) - 0.5) * 1.1 * S
        Yw = Y + (tile_noise(bw, bh, int(r.integers(1 << 30)), beta=2.8) - 0.5) * 1.1 * S
        field = np.zeros((bh, bw), np.float32)
        masses = [(r.uniform(0, TAU), S * r.uniform(0, 0.3), S * r.uniform(0.45, 0.7)) for _ in range(int(r.integers(3, 5)))]
        masses += [(out + r.normal(0, 1.2) if r.random() < 0.7 else r.uniform(0, TAU), S * r.uniform(0.55, 1.05), S * r.uniform(0.18, 0.4)) for _ in range(int(r.integers(8, 14)))]
        ca, sa = math.cos(out), math.sin(out)
        for a, d, rad in masses:
            dx, dy = Xw - (lx + math.cos(a) * d), Yw - (ly + math.sin(a) * d)
            along, across = (dx * ca + dy * sa) / (1.25 * rad), (-dx * sa + dy * ca) / rad
            field += np.exp(-(along * along + across * across))
        field = cv2.GaussianBlur(field, (0, 0), 1.2 * s)
        solid = cv2.morphologyEx((field > 0.5).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
        blob = smoothstep(0.3, 0.7, cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 0.9))  # a clean, crisp outline
        pool = tile_noise(bw, bh, int(r.integers(1 << 30)), beta=3.4)
        height = smoothstep(0.5, 1.6, field) * (0.85 + 0.3 * pool) * blob  # a thick, smooth pool with sloped edges
        spray = canvas(bh, bw)
        for _ in range(int(r.integers(9, 15))):  # tendrils that shoot out of the splash
            a0 = out + r.normal(0, 0.9)
            length, w0, ph = S * r.uniform(0.7, 1.9), S * r.uniform(0.1, 0.2), r.uniform(0, TAU)
            for i in range(13):
                u = i / 12
                a = a0 + 0.15 * math.sin(u * 3 + ph)
                rr = 0.55 * S + length * u
                cv2.circle(spray, pt(lx + math.cos(a) * rr, ly + math.sin(a) * rr), int(4 * (w0 * (1 - u) ** 1.3 + 0.6)), 255, -1, cv2.LINE_AA, 2)
            if r.random() < 0.6:
                rr = 0.55 * S + length + S * r.uniform(0.15, 0.5)
                cv2.circle(spray, pt(lx + math.cos(a0) * rr, ly + math.sin(a0) * rr), int(4 * w0 * r.uniform(0.4, 0.9)), 255, -1, cv2.LINE_AA, 2)
        for _ in range(int(r.integers(45, 80))):  # droplets, stretched by how fast they flew
            a = out + r.normal(0, 1.1) if r.random() < 0.75 else r.uniform(0, TAU)
            d = S * (1.0 + r.gamma(2.0, 0.55))
            rad = max(0.7, S * 0.13 * r.uniform(0.25, 1.0) * min(1.6, 1.6 / (d / S)))
            el = 1 + min(2.5, 0.35 * d / S) * r.uniform(0.5, 1.0)
            px, py = lx + math.cos(a) * d, ly + math.sin(a) * d
            cv2.ellipse(spray, pt(px, py), pt(rad * el, rad), math.degrees(a), 0, 360, 255, -1, cv2.LINE_AA, 2)
            if el > 1.6 and rad > 1.5:
                k = rad * el + rad * 0.8
                cv2.circle(spray, pt(px + math.cos(a) * k, py + math.sin(a) * k), int(4 * rad * 0.45), 255, -1, cv2.LINE_AA, 2)
        mist = canvas(bh, bw)
        for _ in range(int(380 * s)):  # a fine mist of specks
            a, d = out + r.normal(0, 1.3), S * (0.8 + r.gamma(1.6, 0.9))
            cv2.circle(mist, pt(lx + math.cos(a) * d, ly + math.sin(a) * d), int(4 * r.uniform(0.35, 1.1)), int(r.uniform(120, 255)), -1, cv2.LINE_AA, 2)
        sp, mi = spray.astype(np.float32) / 255, mist.astype(np.float32) / 255
        A = np.maximum(np.maximum(blob, sp), mi * 0.85)
        self.b_A = A
        self.b_H = np.maximum(np.maximum(height, 0.6 * blur(sp, 1.6 * s)), mi * 0.15)
        self.b_D = np.sqrt((X - lx) ** 2 + (Y - ly) ** 2)
        self.b_box, self.b_static = box, None
        self.b_rough = tile_noise(w, h, int(r.integers(1 << 30)), beta=1.8)
        self.b_cover = np.zeros((h, w), np.float32)
        self.b_cover[box] = A
        # Runs: blood runs down from the lower edge of the splash, slowing as it goes.
        self.b_drips = []
        for _ in range(int(r.integers(3, 7))):
            x = int(min(bw - 1, max(0, lx + S * r.uniform(-0.6, 0.6))))
            rows = np.flatnonzero(blob[:, x] > 0.5)
            if len(rows):
                self.b_drips.append((float(x0 + x), float(y0 + rows.max()), S * r.uniform(0.055, 0.11), S * r.uniform(0.4, 2.4), r.uniform(0.7, 2.2), r.uniform(0.15, 0.6), r.normal(0, 0.03), r.uniform(0, TAU)))

    def _shade(self, A, Hh, rough, soft=1.8):
        """Wet blood on glass as two images, so laying it on is out = picture * K1 + K2: deep red where it's thick,
        see-through red where it's thin, a gloss where the light from the top left catches it, and light caught
        inside each drop on the far side."""
        A, Hh = np.asarray(A, np.float32), np.ascontiguousarray(Hh, np.float32)
        hs = cv2.GaussianBlur(Hh, (0, 0), soft * self.s)
        gx = cv2.Sobel(hs, cv2.CV_32F, 1, 0, ksize=3) * 0.7
        gy = cv2.Sobel(hs, cv2.CV_32F, 0, 1, ksize=3) * 0.7
        inv = 1 / np.sqrt(gx * gx + gy * gy + 1)
        nx, ny = -gx * inv, -gy * inv
        nh = np.clip(-0.25 * nx - 0.36 * ny + 0.899 * inv, 0, 1)
        gloss = (nh**50 + 0.06 * nh**8) * A
        caught = np.clip(0.57 * nx + 0.82 * ny, 0, 1) ** 1.5 * A
        k = smoothstep(0.0, 0.6, Hh)[..., None]
        col = np.array([0.55, 0.03, 0.035], np.float32) * (1 - k) + np.array([0.22, 0.004, 0.01], np.float32) * k
        col = col * ((0.86 + 0.28 * rough) * (1 - 0.4 * (1 - inv)))[..., None]
        op = A * (0.72 + 0.26 * smoothstep(0.0, 0.4, Hh))
        K1 = (1 - A)[..., None] + np.array([0.6, 0.06, 0.05], np.float32) * (A - op)[..., None]
        K2 = col * op[..., None] + gloss[..., None] * np.array([1.0, 0.95, 0.92], np.float32) + caught[..., None] * np.array([0.5, 0.06, 0.04], np.float32)
        return K1, K2

    def _up(self, K, y0, x0):
        """A half-resolution patch at (y0, x0) scaled up, cropped to the frame, with where it goes."""
        hh, ww = K.shape[:2]
        Y0, X0 = 2 * y0, 2 * x0
        Y1, X1 = min(self.H, Y0 + 2 * hh), min(self.W, X0 + 2 * ww)
        return cv2.resize(K, (2 * ww, 2 * hh), interpolation=cv2.INTER_LINEAR)[: Y1 - Y0, : X1 - X0], (slice(Y0, Y1), slice(X0, X1))

    def _lay(self, f, K1, K2, y0, x0):
        K1u, at = self._up(K1, y0, x0)
        K2u, _ = self._up(K2, y0, x0)
        f[at] = f[at] * K1u + K2u
        return f

    def _runs(self, f, a, drips, cover):
        """Blood running down from where it landed: a trail that slows as it goes, thin where it set off and fuller
        toward a heavy bead at its tip, wandering a little as it finds its way. Drawn on its own small patch, under
        (cut by) what's already there."""
        live = []
        for x, y, width, most, tau, delay, lean, ph in drips:
            if a > delay:
                length = most * (1 - math.exp(-(a - delay) / tau))
                if length > 0.5:
                    live.append((x, y, width, length, lean, ph))
        if not live:
            return f
        s = self.s
        x0 = max(0, int(min(x + min(0.0, lean * n) - 2.5 * wd - 2 * s for x, y, wd, n, lean, ph in live)) - 3)
        x1 = min(self.w, int(max(x + max(0.0, lean * n) + 2.5 * wd + 2 * s for x, y, wd, n, lean, ph in live)) + 4)
        y0 = max(0, int(min(y - 2 * wd for x, y, wd, n, lean, ph in live)) - 3)
        y1 = min(self.h, int(max(y + n + 3 * wd for x, y, wd, n, lean, ph in live)) + 4)
        if x1 <= x0 or y1 <= y0:
            return f
        c = canvas(y1 - y0, x1 - x0)
        for x, y, wd, n, lean, ph in live:
            u = np.linspace(0.0, 1.0, max(2, int(n / 1.2) + 1))
            yy = y + n * u
            # the path depends only on how far down it is, so a trail keeps its shape as it grows
            xx = x + lean * (yy - y) + s * (0.9 * np.sin(ph + yy * 0.045 / s) + 0.45 * np.sin(1.7 * ph + yy * 0.11 / s))
            rr = wd * (0.42 + 0.3 * u + 0.1 * np.sin(2.3 * ph + yy * 0.07 / s))
            for px, py, pr in zip(xx - x0, yy - y0, rr):
                cv2.circle(c, pt(px, py), max(2, int(pr * 4)), 255, -1, cv2.LINE_AA, 2)
            tx, ty = xx[-1] - x0, yy[-1] - y0 + 0.3 * wd
            cv2.ellipse(c, pt(tx, ty), (max(2, int(4 * 1.2 * wd)), max(2, int(4 * 1.55 * wd))), 0, 0, 360, 255, -1, cv2.LINE_AA, 2)
        run = c.astype(np.float32) / 255
        A = smoothstep(0.3, 0.6, run) * (1 - cover[y0:y1, x0:x1])
        Hh = 0.75 * np.sqrt(blur(run, 0.9 * s))  # rounded like a bead of liquid: steep at the edges, full in the middle
        rough = self.b_rough[y0:y1, x0:x1] if hasattr(self, "b_rough") else self.d_rough[y0:y1, x0:x1]
        K1, K2 = self._shade(A, Hh, rough, soft=0.7)
        return self._lay(f, K1, K2, y0, x0)

    def _blood(self, f, t):
        a = t - self.b_t0
        if a < 0:
            return f
        box = self.b_box
        y0, x0 = box[0].start, box[1].start
        reveal = 1 - (1 - min(1.0, a / 0.05)) ** 3
        if reveal < 1:  # the splash lands: it spreads out from the middle in a frame or two
            R = reveal * float(self.b_D.max())
            vis = smoothstep(R + 3, R - 3, self.b_D)
            K1, K2 = self._shade(self.b_A * vis, self.b_H * vis, self.b_rough[box])
            f = self._lay(f, K1, K2, y0, x0)
        else:
            if self.b_static is None:  # from now on the splash doesn't change: shade it once
                K1, K2 = self._shade(self.b_A, self.b_H, self.b_rough[box])
                K1u, at = self._up(K1, y0, x0)
                K2u, _ = self._up(K2, y0, x0)
                self.b_static = (K1u, K2u, at)
            K1u, K2u, at = self.b_static
            f[at] = f[at] * K1u + K2u
        return self._runs(f, a, self.b_drips, self.b_cover)

    def _init_blood_drip(self):
        r, w, h, s = self.rng, self.w, self.h, self.s
        self.d_prof = h * (0.012 + 0.03 * tile_noise(w, 32, int(r.integers(1 << 30)), beta=2.4)[16])
        n = int(r.integers(7, 12) * max(1.0, w / 540))
        self.d_drips = []
        for x in np.sort(r.uniform(0.04, 0.96, n)) * w:
            y = float(self.d_prof[int(x)])
            self.d_drips.append((float(x), y - 1, r.uniform(2.2, 5.5) * s, h * r.uniform(0.12, 0.75), r.uniform(1.2, 4.0), r.uniform(0.1, 1.2), r.normal(0, 0.015), r.uniform(0, TAU)))
        self.d_rows = int(min(h, self.d_prof.max() + 6))
        self.d_rough = tile_noise(w, h, int(r.integers(1 << 30)), beta=1.8)
        self.d_cover = np.zeros((h, w), np.float32)
        self.d_static = None

    def _blood_drip(self, f, t):
        rows = self.d_rows
        if self.d_static is None or t < 0.5:  # the top edge fills in over the first half second
            band = self.d_prof[None, :] * smoothstep(0.0, 0.5, t)
            A = smoothstep(band + 1.5, band - 1.5, self.Y[:rows])
            K1, K2 = self._shade(A, 0.5 * blur(A, 2.0 * self.s), self.d_rough[:rows])
            if t >= 0.5:
                self.d_cover[:rows] = A
                K1u, at = self._up(K1, 0, 0)
                K2u, _ = self._up(K2, 0, 0)
                self.d_static = (K1u, K2u, at)
            else:
                f = self._lay(f, K1, K2, 0, 0)
        if self.d_static is not None:
            K1u, K2u, at = self.d_static
            f[at] = f[at] * K1u + K2u
        cover = self.d_cover if self.d_static is not None else np.zeros_like(self.d_cover)
        return self._runs(f, t, self.d_drips, cover)

    # What the engine calls ------------------------------------------------------------------------------------------

    def cues(self):
        """The sounds of this shot for sfx.py: when (seconds into the shot), what, and where (pan -1 left .. 1 right)."""
        pan = lambda x: float(max(-0.9, min(0.9, (x / self.w - 0.5) * 1.6)))
        out = []

        def cue(t, kind, p=0.0, gain=1.0, **kw):
            if 0 <= t < self.dur:
                out.append({"t": round(float(t), 4), "kind": kind, "pan": round(p, 3), "gain": gain, "seed": len(out), **kw})

        if "gunfire" in self.names:
            for i, ts in enumerate(self.shots):
                cue(ts, "gunshot", 0.85 * self.g_side, 1.0)
            for i, (th, hx) in enumerate(self.g_hits):
                if i % 2 == 1 or len(self.g_hits) == 1:  # not every round sings off something
                    cue(th, "ricochet", pan(hx), 0.55)
        if "explosion" in self.names:
            cue(self.e_t0, "explosion", pan(self.e_c[0]), 1.0)
        if "impact" in self.names:
            cue(self.i_t0, "impact", 0.0, 0.9)
        if "lightning" in self.names:
            for ts, main, _, _ in self.strikes:
                cue(ts, "thunder", pan(float(main[0][0])), 1.0)
        if "fire" in self.names:
            cue(0.0, "fire", 0.0, 0.85, dur=round(self.dur, 3))
        if "sparks" in self.names:
            for tb, x, _ in self.sp_at:
                cue(tb, "sparks", pan(x), 0.7)
        if "blood" in self.names:
            cue(self.b_t0, "splat", pan(self.b_box[1].start + (self.b_box[1].stop - self.b_box[1].start) / 2), 0.8)
        return out

    def warp(self, f, t):
        """Bend the picture: the shockwave of a blast, heat haze over flames."""
        dx = dy = None
        if "explosion" in self.names:
            a = t - self.e_t0
            if 0 <= a < 0.5:
                cx, cy = self.e_c
                rad = np.sqrt((self.X - cx) ** 2 + (self.Y - cy) ** 2) + 1e-3
                ring = np.exp(-(((rad - a * 1.3 * max(self.w, self.h)) / (18 * self.s)) ** 2)) * 9 * self.s * (1 - a / 0.5)
                dx, dy = ring * (self.X - cx) / rad, ring * (self.Y - cy) / rad
        if "fire" in self.names:
            y0 = self._fire_rows()
            yb = (self.h - 1 - self.Y[y0:]) / self.f_H
            m = smoothstep(0.5, 1.1, yb) * (1 - smoothstep(1.8, 2.3, yb))
            X, Y = self.X[y0:], self.Y[y0:] + (0.6 * self.h * t) % self.h
            hx = np.zeros((self.h, self.w), np.float32) if dx is None else dx
            hy = np.zeros((self.h, self.w), np.float32) if dy is None else dy
            hx[y0:] += (sample(self.f_tex2, X, Y) - 0.5) * 7 * self.s * m
            hy[y0:] += (sample(self.f_tex2, X + self.w / 3, Y) - 0.5) * 5 * self.s * m
            dx, dy = hx, hy
        if dx is None:
            return f
        if self._grid is None:
            gy, gx = np.mgrid[0 : self.H, 0 : self.W].astype(np.float32)
            self._grid = (gx, gy)
        size = (self.W, self.H)
        mx = self._grid[0] - 2 * cv2.resize(dx, size, interpolation=cv2.INTER_LINEAR)
        my = self._grid[1] - 2 * cv2.resize(dy, size, interpolation=cv2.INTER_LINEAR)
        return cv2.remap(f, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)

    def light(self, f, t, depth=None):
        """Things in the scene: smoke, flames, fireballs, flashes and the light they throw. Before the colour grade.
        depth: the shot's depth map (0..1, 1 = near) at full size, or None when there isn't a real one."""
        live = self.names - set(GORE) - {"impact"}
        if not live and not self.bursts:
            return f
        if depth is not None:
            dep = cv2.resize(depth.astype(np.float32), (self.w, self.h), interpolation=cv2.INTER_AREA)
        else:
            dep = self._guess_depth()
        layers = Layers(self.w, self.h)
        if "smoke" in self.names:
            self._smoke(t, layers, dep)
        if "fire" in self.names:
            self._fire(t, layers, dep)
        if "explosion" in self.names:
            self._explosion(t, layers, dep)
        if "gunfire" in self.names:
            self._gunfire(t, layers, dep)
        if "lightning" in self.names:
            self._lightning(t, layers, dep)
        if self.bursts:
            self._bursts(t, layers)
        return layers.compose(f, self.W, self.H)

    def lens(self, f, t):
        """What's on or in the lens: blood, white flashes, a red pulse, a colour split. After the grade and shake."""
        if "blood" in self.names:
            f = self._blood(f, t)
        if "blood_drip" in self.names:
            f = self._blood_drip(f, t)
        fl = self._decay(self.flashes, t)
        if fl > 0.01:  # a burst of exposure, warm, that keeps the picture's contrast rather than a flat white veil
            f = f * (1 + 1.3 * fl) + (0.4 * fl) * np.array([1.0, 0.9, 0.76], np.float32)
        pu = self._decay(self.pulses, t)
        if pu > 0.01:
            f = f * np.array([1.0, 1 - pu, 1 - pu], np.float32) + np.array([0.12 * pu, 0, 0], np.float32)
        sp = self._decay(self.splits, t)
        if sp > 0.6:
            f = np.ascontiguousarray(f)
            for c, d in ((0, sp), (2, -sp)):
                ch = np.ascontiguousarray(f[..., c])
                f[..., c] = cv2.warpAffine(ch, np.float32([[1, 0, d], [0, 1, 0]]), (self.W, self.H), borderMode=cv2.BORDER_REFLECT)
        return f
