"""Камера на снимка в собствената ос на сградата (+x по дългата страна, +y напреко, +z нагоре).

Параметрите p = [cx, cy, cz, yaw, pitch, roll, f]: позиция в метри, посока (yaw от +x към +y,
pitch нагоре, roll около оста на погледа) в радиани и фокус f в пиксели.
cam.json = {"W": ширина, "H": височина, "p": [...], "rms": ...}. Без scipy: собствен LM на numpy.
"""
import json
import math

import numpy as np


def R(yaw, pitch, roll=0.0):
    """Векторите напред, надясно и нагоре на камерата."""
    cy, sy = math.cos(yaw), math.sin(yaw)
    cp, sp = math.cos(pitch), math.sin(pitch)
    fwd = np.array([cy * cp, sy * cp, sp])
    left = np.array([-sy, cy, 0.0])
    up = np.cross(fwd, left)
    right = -left
    cr, sr = math.cos(roll), math.sin(roll)
    return fwd, cr * right + sr * up, -sr * right + cr * up


def project(p, X, W, H):
    """Точка (x, y, z) → пиксел (u, v) от горния ляв ъгъл."""
    xc, yc, zc, yaw, pitch, roll, f = p
    fwd, right, up = R(yaw, pitch, roll)
    d = np.asarray(X, float) - np.array([xc, yc, zc])
    z = d @ fwd
    return np.array([W / 2 + f * (d @ right) / z, H / 2 - f * (d @ up) / z])


def residuals(p, obs, W, H):
    r = []
    for X, uv, mask in obs:
        q = project(p, X, W, H)
        for k in range(2):
            if mask[k]:
                r.append(q[k] - uv[k])
    return np.array(r)


def lm(p, obs, W, H, fixed=(), iters=400):
    """Levenberg–Marquardt; fixed са индексите на параметрите, които не се менят."""
    p = np.array(p, float)
    lam = 1e-2
    free = [i for i in range(len(p)) if i not in fixed]
    for _ in range(iters):
        r = residuals(p, obs, W, H)
        J = np.zeros((len(r), len(free)))
        for j, i in enumerate(free):
            dp = np.zeros_like(p)
            dp[i] = 1e-5 * max(1, abs(p[i]))
            J[:, j] = (residuals(p + dp, obs, W, H) - r) / dp[i]
        A = J.T @ J
        g = J.T @ r
        step = np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-9), -g)
        q = p.copy()
        q[free] += step
        if (residuals(q, obs, W, H) ** 2).sum() < (r ** 2).sum():
            p = q
            lam *= 0.5
        else:
            lam *= 4
        if np.abs(step).max() < 1e-8:
            break
    return p, residuals(p, obs, W, H)


def height(p, xy, v, W, H, lo=-5.0, hi=150.0):
    """z на точка с известни (x, y), която на снимката е на ред v."""
    for _ in range(80):
        m = (lo + hi) / 2
        if project(p, [xy[0], xy[1], m], W, H)[1] > v:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save(path, cam):
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(cam, f, ensure_ascii=False, indent=1)


def render_frame(cam, centre, WR=1200, HR=720):
    """Камерата на рендера в dev/model.html: от същата точка и със същия наклон като снимката,
    но обърната към центъра на модела (x, y) и без завъртане. Връща (yaw, pitch, fr, zt):
    fr е фокусът в пиксели на рендера, zt е височината, към която гледа (параметърът z)."""
    cx, cy, cz, _, pitch, _, f = cam['p']
    h = math.hypot(centre[0] - cx, centre[1] - cy)
    yaw = math.atan2(centre[1] - cy, centre[0] - cx)
    return yaw, pitch, f * HR / cam['H'], cz + h * math.tan(pitch)


def parse_xy(s):
    return [float(c) for c in s.split(',')]
