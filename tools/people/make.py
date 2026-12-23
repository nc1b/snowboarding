"""Makes the people: eight faces, ten hairstyles, with Blender from MakeHuman's free models (CC0). Writes assets/people.bin and their pictures.

  pip install bpy pillow numpy scipy
  git clone https://github.com/makehumancommunity/makehuman
  # and unpack https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
  python3 tools/people/make.py <makehuman> <unpacked pack> [only these hairstyles, the rest stays as it is …]
"""
import numpy as np, json, pathlib, sys, tempfile
MH, PACK, OUT = pathlib.Path(sys.argv[1]) / 'makehuman/data', pathlib.Path(sys.argv[2]), pathlib.Path(tempfile.mkdtemp()); ONLY = sys.argv[3:]
def read_obj(path):
    v, vt, f, g, grp = [], [], [], [], ''
    for line in open(path, encoding='utf-8', errors='ignore'):
        p = line.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': grp = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            q = [tuple(int(x) - 1 if x else 0 for x in (c.split('/') + ['1'])[:2]) for c in p[1:]]
            f.append(q); g.append(grp)
    return np.array(v), np.array(vt), f, g
def target(name):
    i, d = [], []
    for line in open(MH / 'targets' / (name + '.target'), encoding='utf-8', errors='ignore'):
        p = line.split()
        if len(p) == 4 and p[0].isdigit(): i.append(int(p[0])); d.append([float(x) for x in p[1:]])
    return np.array(i, int), np.array(d, float).reshape(-1, 3)
def clo(path):
    s, rows, on = {}, [], False
    for line in open(path, encoding='utf-8', errors='ignore'):
        p = line.split()
        if not p or p[0].startswith('#'): continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): s[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'verts': on = True
        elif on:
            if len(p) == 1 and p[0].isdigit(): rows.append(([int(p[0])] * 3, [1, 0, 0], [0, 0, 0]))
            elif len(p) >= 9 and p[0].isdigit(): rows.append(([int(x) for x in p[:3]], [float(x) for x in p[3:6]], [float(x) for x in p[6:9]]))
            elif p[0] != 'material': on = False
    return s, np.array([r[0] for r in rows]), np.array([r[1] for r in rows]), np.array([r[2] for r in rows])
def fit(c, V):
    s, i, w, o = c; k = np.array([abs(V[s[a][0]][n] - V[s[a][1]][n]) / s[a][2] if a in s else 1 for n, a in enumerate('xyz')])
    return (V[i] * w[:, :, None]).sum(1) + o * k
BASE = read_obj(MH / '3dobjs/base.obj')
def joint(V, name): # the middle of one of its marker cubes
    ids = {a for q, g in zip(BASE[2], BASE[3]) if g == 'joint-' + name for a, _ in q}; return V[sorted(ids)].mean(0)
def person(mix):
    V = BASE[0].copy()
    for name, w in mix.items():
        i, d = target(name); V[i] += w * d
    return V
EYE = np.array([.0552, 1.6085, 0.])
def place(V, k=1.): # into the game's own space: forward x, up y, right z, metres, eyes where its rider has them
    l, r = joint(V, 'l-eye'), joint(V, 'r-eye'); s = .063 / np.linalg.norm(l - r) * k; m = (l + r) / 2
    def f(P): Q = (P - m) * s; return np.stack([Q[:, 2], Q[:, 1], -Q[:, 0]], 1) + EYE
    return f, s


# ---- meshes, light and pictures ----
import bpy, bmesh, math, struct, gzip
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image
F = 'macrodetails/{}-{}-young'
def mix(sex, **race): return {**{F.format(r, sex): w for r, w in race.items()}, f'macrodetails/universal-{sex}-young-averagemuscle-averageweight': 1}
LR = lambda n, w: {n.format('l'): w, n.format('r'): w}
PEOPLE = [ # sex, what they are mixed from, what makes the face theirs, skin, brows
 ('Leo',  'male',   dict(caucasian=1), {'head/head-square': .35, 'chin/chin-width-incr': .3, 'nose/nose-scale-horiz-decr': .2}, 'young_caucasian_male/young_lightskinned_male_diffuse.png', 'eyebrow001'),
 ('Malik','male',   dict(african=1), {'head/head-oval': .4, 'chin/chin-prominent-incr': .2}, 'young_african_male/young_darkskinned_male_diffuse.png', 'eyebrow006'),
 ('Kenji','male',   dict(asian=1), {'head/head-rectangular': .25, 'nose/nose-hump-decr': .2}, 'young_asian_male/young_lightskinned_male_diffuse3.png', 'eyebrow003'),
 ('Mateo','male',   dict(caucasian=.5, african=.25, asian=.25), {'head/head-diamond': .3, 'mouth/mouth-lowerlip-volume-incr': .3, 'nose/nose-curve-convex': .3}, 'young_caucasian_male2/young_lightskinned_male_diffuse2.png', 'eyebrow009'),
 ('Emma', 'female', dict(caucasian=1), {'head/head-oval': .4, 'nose/nose-point-up': .3}, 'young_caucasian_female/young_lightskinned_female_diffuse.png', 'eyebrow010'),
 ('Zuri', 'female', dict(african=1), {'head/head-round': .25, 'chin/chin-width-decr': .2}, 'young_african_female/young_darkskinned_female_diffuse.png', 'eyebrow011'),
 ('Yuki', 'female', dict(asian=1), {'head/head-oval': .3, 'chin/chin-triangle': .2}, 'young_asian_female/young_lightskinned_female_diffuse3.png', 'eyebrow012'),
 ('Sofia','female', dict(caucasian=.55, african=.2, asian=.25), {'head/head-triangular': -.0, 'head/head-invertedtriangular': .25, 'mouth/mouth-upperlip-volume-incr': .4}, 'young_caucasian_female2/young_lightskinned_female_diffuse2.png', 'eyebrow002'),
]
DEPTH = {'male': .226, 'female': .219}
U0, U1, W0, W1 = .615, 1.0, .165, .857 # the part of the skin photograph with the head on it (v from the top)
SIZE, HEAD = (512, 1024), 896 # the head above; below it the neck, from another part of the photograph, and an eye
N0, N1, M0, M1 = .238, .522, .02, .18; NW = 384
BODY = [(q) for q, g in zip(BASE[2], BASE[3]) if g == 'body']

def mesh(name, P, faces, uvs=None): # corners with places in the picture
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in P], [], faces); m.update()
    if uvs is not None: l = m.uv_layers.new(name='UV'); l.data.foreach_set('uv', np.array(uvs, np.float32).ravel())
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def cut(P, quads, keep, vt, crop=True):
    def where(q):
        u = np.array([[vt[t][0], 1 - vt[t][1]] for _, t in q]); a, b = u.min(0), u.max(0)
        return 1 if a[0] > U0 and a[1] > W0 and b[1] < W1 else 2 if a[0] > N0 and b[0] < N1 and b[1] < M1 else 0
    ok = [q for q in quads if all(keep[a] for a, _ in q) and (not crop or where(q))]; kind = [where(q) if crop else 0 for q in ok]; to = {0: lambda u, v: (u, v), 1: lambda u, v: ((u - U0) / (U1 - U0), (v - W0) / (W1 - W0) * HEAD / SIZE[1]), 2: lambda u, v: ((u - N0) / (N1 - N0) * NW / SIZE[0], (HEAD + (v - M0) / (M1 - M0) * (SIZE[1] - HEAD)) / SIZE[1])}; ids = {a: i for i, a in enumerate(sorted({a for q in ok for a, _ in q}))}
    uv = [to[k](vt[t][0], 1 - vt[t][1]) for q, k in zip(ok, kind) for _, t in q]
    return np.array([P[a] for a in ids]), [[ids[a] for a, _ in q] for q in ok], uv
def lod(o, ratio, name): # fewer corners, the shape kept
    c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.scene.collection.objects.link(c)
    if ratio < 1: d = c.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
    t = c.modifiers.new('t', 'TRIANGULATE'); dep = bpy.context.evaluated_depsgraph_get(); e = c.evaluated_get(dep); m = bpy.data.meshes.new_from_object(e); bpy.data.objects.remove(c); return m
def arrays(m, smooth=None): # what a graphics card wants: one corner per place, turn and place in the picture
    n = len(m.loops); vi = np.zeros(n, int); m.loops.foreach_get('vertex_index', vi); uv = np.zeros(n * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    co = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.zeros(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('normal', no); no = no.reshape(-1, 3)
    key = np.concatenate([vi[:, None], np.round(uv * 4096).astype(int)], 1); u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    return co[u[:, 0]], no[u[:, 0]], uv[first], inv.reshape(-1, 3)
def ao(bvh, P, N, far=.09, rays=64): # how much of the sky a corner sees past the rest of the head
    k = np.arange(rays) + .5; ph = np.arccos(1 - k / rays * .98); th = np.pi * (1 + 5 ** .5) * k; D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1); out = np.zeros(len(P))
    for i, (p, n) in enumerate(zip(P, N)):
        a = np.cross(n, [0, 1, 0] if abs(n[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a) + 1e-9; b = np.cross(n, a); s = w = 0
        for d in D:
            v = a * d[0] + b * d[1] + n * d[2]; h = bvh.ray_cast(Vector(p + n * .0012), Vector(v), far); s += d[2] * (1 if h[0] is None else min(1, h[3] / far) ** .7 * .8); w += d[2]
        out[i] = s / w
    return out
def raster(P, N, uv, idx, size): # for every point of the picture, where on the head it lies
    W, H = size; pos = np.zeros((H, W, 3), np.float32); nor = np.zeros((H, W, 3), np.float32); hit = np.zeros((H, W), bool)
    for t in idx:
        a, b, c = (uv[t] * [W, H]); lo = np.maximum(np.floor(np.min([a, b, c], 0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(np.max([a, b, c], 0)).astype(int) + 1, [W - 1, H - 1])
        if (hi < lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1) + .5, np.arange(lo[1], hi[1] + 1) + .5); d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; w2 = 1 - w0 - w1; e = .03; ok = (w0 > -e) & (w1 > -e) & (w2 > -e)
        if not ok.any(): continue
        yy, xx = (Y[ok] - .5).astype(int), (X[ok] - .5).astype(int); w = np.stack([w0[ok], w1[ok], w2[ok]], 1); pos[yy, xx] = w @ P[t]; nor[yy, xx] = w @ N[t]; hit[yy, xx] = True
    return pos, nor, hit
st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def blur(a, n):
    for _ in range(3):
        for ax in (0, 1): k = np.ones(2 * n + 1) / (2 * n + 1); a = np.apply_along_axis(lambda r: np.convolve(np.pad(r, n, 'edge'), k, 'valid'), ax, a)
    return a

# The hair is fitted to one middle head for each sex, and moved on to everybody else's in the game (src/people.js): for that it has to know how far each skull is from its middle, every way
STYLES = {'short01': 'male', 'short02': 'male', 'short03': 'male', 'short04': 'male', 'afro01': 'male', 'bob01': 'female', 'bob02': 'female', 'long01': 'female', 'ponytail01': 'female', 'braid01': 'female'}
MIDDLE = np.array([-.015, 1.62, 0]); AROUND, UP, LOW = 32, 16, -.6 # azimuths; elevations, from here to straight up
def shell(P): # in tenths of a millimetre
    keep = (P[:, 1] > 1.4) & (np.abs(P[:, 2]) < .1); skull = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(a for a, _ in q) for q in BODY if all(keep[a] for a, _ in q)]); R = np.full((UP, AROUND), np.nan)
    for i in range(UP):
        e = LOW + (np.pi / 2 - LOW) * i / (UP - 1)
        for j in range(AROUND):
            a = 2 * np.pi * j / AROUND; h = skull.ray_cast(Vector(MIDDLE), Vector((np.cos(e) * np.cos(a), np.sin(e), np.cos(e) * np.sin(a))), .3); R[i, j] = np.nan if h[0] is None else h[3]
    for _ in range(40): # no skull there, but the neck: as beside it
        if np.isnan(R).any():
            with np.errstate(all='ignore'): near = np.stack([np.roll(R, 1, 1), np.roll(R, -1, 1), np.vstack([R[1:], R[-1:]])]); w = ~np.isnan(near); R = np.where(np.isnan(R) & w.any(0), np.where(w, near, 0).sum(0) / np.maximum(w.sum(0), 1), R)
    return np.round(np.nan_to_num(R, nan=.09) * 1e4).astype(int).ravel().tolist()
def roots(V, f, pos, nor, hit): # where hair grows, whichever way it is worn: painted on the skin in its colour, so that a gap never looks bald
    y, x = np.mgrid[2:SIZE[1]:4, 2:SIZE[0]:4]; on = hit[y, x] & (pos[y, x][:, :, 1] > 1.5) & (y < HEAD); at, out = pos[y, x][on], nor[y, x][on]; out = out / (np.linalg.norm(out, axis=1)[:, None] + 1e-9); votes = np.zeros(len(at))
    for name in STYLES:
        d = PACK / 'hair' / name; v, vt, fc, _ = read_obj(d / f'{name}.obj'); P = f(fit(clo(d / f'{name}.mhclo'), V)); hair = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(a for a, _ in q) for q in fc]); votes += [hair.ray_cast(Vector(p - n * .012), Vector(n), .11)[0] is not None for p, n in zip(at, out)]
    m = np.zeros(on.shape, np.float32); m[on] = st(.6, .9, votes / len(STYLES)); return blur(np.asarray(Image.fromarray(m).resize(SIZE, Image.BICUBIC)), 4) * hit * st(1.538, 1.572, pos[:, :, 1]) # further down begins another part of the picture


# ---- the faces ----
for n in range(0 if ONLY else 8):
    name, sex, race, feat, skin, brow = PEOPLE[n]; bpy.ops.wm.read_factory_settings(use_empty=True)
    more = {k: v for k, v in feat.items() if v}; V = person({**mix(sex, **race), **more}); f, s = place(V); body = sorted({a for q in BODY for a, _ in q}); Q = f(V[body]); H = Q[(Q[:, 1] > 1.47)]; k = DEPTH[sex] / (H[:, 0].max() - H[:, 0].min()); f, s = place(V, k); P = f(V)
    keep = (P[:, 1] > 1.372) & (np.abs(P[:, 2]) < .1) & (P[:, 0] > -.135) & ~((P[:, 1] < 1.43) & (np.hypot(P[:, 0] + .03, P[:, 2]) > .088)); co, fc, uv = cut(P, BODY, keep, BASE[1]); o = mesh(name, co, fc, uv)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); 
    # the largest piece only: no gums, no inside of the mouth
    seen, best = set(), []
    for v in bm.verts:
        if v in seen: continue
        st_, comp = [v], []; seen.add(v)
        while st_:
            x = st_.pop(); comp.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen: seen.add(y); st_.append(y)
        if len(comp) > len(best): best = comp
    b_ = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in b_], context='VERTS'); bm.to_mesh(o.data); bm.free(); o.data.update()
    full = arrays(lod(o, 1, 'f')); bvh = BVHTree.FromPolygons([tuple(p) for p in full[0]], [tuple(map(int, t)) for t in full[3]])
    pic = Image.open(PACK / 'skins' / skin).convert('RGB'); w, h = pic.size; part = lambda a, b, c, d, W, H: pic.crop((round(a * w), round(b * h), round(c * w), round(d * h))).resize((W, H), Image.LANCZOS)
    all_ = Image.new('RGB', (SIZE[0] * 2, SIZE[1] * 2)); all_.paste(part(U0, W0, U1, W1, 1024, HEAD * 2), (0, 0)); all_.paste(part(N0, M0, N1, M1, NW * 2, (SIZE[1] - HEAD) * 2), (0, HEAD * 2)); ball = Image.open(PACK / 'eyes/materials/grey_eye.png').convert('RGB').crop((22, 456, 562, 996)).resize((256, 256), Image.LANCZOS); all_.paste(ball, (NW * 2, HEAD * 2))
    big = np.asarray(all_).astype(np.float32) / 255; rgb = np.asarray(all_.resize(SIZE, Image.LANCZOS)).astype(np.float32) / 255
    pos, nor, hit = raster(full[0], full[1], full[2], full[3], SIZE)
    # brows: from the pack's cards on to the skin, as a mask, so that they take the colour of the hair
    bw = read_obj(PACK / f'eyebrows/{brow}/{brow}.obj'); bP = f(fit(clo(PACK / f'eyebrows/{brow}/{brow}.mhclo'), V)); ba = np.asarray(Image.open(PACK / f'eyebrows/{brow}/{brow}.png').convert('RGBA')).astype(np.float32)[:, :, 3] / 255
    tri = [t for q in bw[2] for t in ([q[0], q[1], q[2]], [q[0], q[2], q[3]])[:len(q) - 2]]; bb = BVHTree.FromPolygons([tuple(p) for p in bP], [tuple(a for a, _ in t) for t in tri]); mask = np.zeros(hit.shape, np.float32)
    near = hit & (pos[:, :, 0] > .03) & (pos[:, :, 1] > 1.61) & (pos[:, :, 1] < 1.66)
    for y, x in zip(*np.nonzero(near)):
        p, nn = pos[y, x], nor[y, x] / (np.linalg.norm(nor[y, x]) + 1e-9); r = bb.ray_cast(Vector(p - nn * .004), Vector(nn), .02)
        if r[0] is None: continue
        t = tri[r[2]]; A, B, C = (bP[a] for a, _ in t); q = np.array(r[0]); v0, v1, v2 = B - A, C - A, q - A; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dn = d00 * d11 - d01 * d01
        if abs(dn) < 1e-16: continue
        b1 = (d11 * d20 - d01 * d21) / dn; b2 = (d00 * d21 - d01 * d20) / dn; u = (1 - b1 - b2) * bw[1][t[0][1]] + b1 * bw[1][t[1][1]] + b2 * bw[1][t[2][1]]; mask[y, x] = ba[int(np.clip((1 - u[1]) * ba.shape[0], 0, ba.shape[0] - 1)), int(np.clip(u[0] * ba.shape[1], 0, ba.shape[1] - 1))]
    grows = np.clip(roots(V, f, pos, nor, hit), 0, 1); mask = np.maximum(blur(mask, 1) * 1.1, grows * .88)
    # where a beard would grow: under a line from ear to nose, over the edge of the jaw; not on the lips
    X, Y, Z = pos[:, :, 0], pos[:, :, 1], np.abs(pos[:, :, 2]); r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]; red = blur((r - (g + b) / 2) / (r + .02), 2); mouth = f(joint(V, 'mouth')[None])[0]; my = mouth[1]; tip = full[0][full[0][:, 0].argmax()]; base = np.median(red[hit & (X > .02) & (Y > 1.62)])
    line = my + .030 + (.052 - X * .5) * .55; low = my - .062 + (.05 - X) * .42; beard = st(line + .006, line - .010, Y) * st(low - .008, low + .008, Y) * st(-.03, -.012, X); lips = st(.030, .022, Z) * st(my + .014, my + .008, Y) * st(my - .016, my - .009, Y) * (X > .06); tache = st(.030, .022, Z) * st(tip[1] - .012, tip[1] - .017, Y) * st(my + .003, my + .008, Y) * (X > .06); beard = np.clip(np.maximum(beard * (1 - st(.034, .026, Z) * (Y > my - .012) * (Y < tip[1]) * (X > .07)), tache) * (1 - lips), 0, 1) * hit
    # the skin's own little shapes, out of the photograph: pores and lines are darker than what is round them
    L = big.mean(2); fine = blur(L, 2) - blur(L, 9); dx = np.roll(fine, -1, 1) - np.roll(fine, 1, 1); dy = np.roll(fine, -1, 0) - np.roll(fine, 1, 0); amp = 5.5; nx, ny = np.clip(-dx * amp, -.5, .5), np.clip(-dy * amp, -.5, .5); half = lambda a: a.reshape(SIZE[1], 2, SIZE[0], 2).mean((1, 3)); pit = np.clip(.86 + half(blur(L, 1) - blur(L, 6)) * 5, .3, 1)
    img = rgb.copy(); ey, ex = np.mgrid[0:128, 0:128]; er = np.hypot(ex - 67, ey - 62); mask[HEAD:, NW:] = st(28.5, 26, er) * st(7, 9, er); img[HEAD:, NW:] = np.clip(img[HEAD:, NW:] * 1.12, 0, 1); nx[HEAD * 2:, NW * 2:] = ny[HEAD * 2:, NW * 2:] = 0; pit[HEAD:, NW:] = 1; beard[HEAD:, NW:] = 0 # the eye: what is not white takes another colour
    Image.fromarray((np.dstack([np.clip(img, 0, 1), 1 - np.clip(mask, 0, 1)]) * 255).round().astype(np.uint8), 'RGBA').save(OUT / f'skin{n}.png'); Image.fromarray((np.dstack([half(nx) * .5 + .5, half(ny) * .5 + .5, pit, 1 - beard * .996]) * 255).round().astype(np.uint8), 'RGBA').save(OUT / f'pore{n}.png')
    eye = fit(clo(PACK / 'eyes/low-poly/low-poly.mhclo'), V); eye = f(eye); left = eye[eye[:, 2] < 0]; mid = f(joint(V, 'l-eye')[None])[0]; R = float(np.median(np.linalg.norm(left - mid, axis=1)))
    def eyes(seg, rings): # two balls, only the side that looks out
        P, N, U, L, T = [], [], [], [], []
        for side in (-1, 1):
            b0, c = len(P), np.array([mid[0], mid[1], side * abs(mid[2])])
            for i in range(rings + 1):
                for j in range(seg if i else 1):
                    t, a = i / rings * 1.45, j / seg * 2 * np.pi; d = np.array([np.cos(t), np.sin(t) * np.sin(a), np.sin(t) * np.cos(a)]); P.append(c + d * R * (1.045 if t < .3 else 1)); N.append(d); rr = np.sin(t) * .43; U.append([(NW + 128 * (.523 + rr * np.cos(a))) / SIZE[0], (HEAD + 128 * (.484 - rr * np.sin(a))) / SIZE[1]]); L.append([.62 + .3 * (1 - np.sin(t)), 0, .1, 0])
            for j in range(seg): T.append([b0, b0 + 1 + (j + 1) % seg, b0 + 1 + j])
            for i in range(1, rings):
                for j in range(seg): a, b = b0 + 1 + (i - 1) * seg + j, b0 + 1 + (i - 1) * seg + (j + 1) % seg; T += [[a, b, b + seg], [a, b + seg, a + seg]]
        return [np.array(x) for x in (P, N, U, L, T)]
    res = {'name': name, 'sex': sex, 'shell': shell(P), 'mouth': [float(x) for x in mouth], 'tip': [float(x) for x in tip], 'lods': []}
    for ratio in (1, .34, .11, .035):
        p, nn, u, ix = full if ratio == 1 else arrays(lod(o, ratio, 'l')); a = ao(bvh, p, nn) if ratio == 1 else None
        if ratio == 1: A0 = a
        else: d = ((p[:, None] - full[0][None]) ** 2).sum(2).argmin(1); a = A0[d]
        px = np.clip((u * SIZE).astype(int), 0, np.array(SIZE) - 1); rd = red[px[:, 1], px[:, 0]] - base; lip = st(.05, .12, rd) * (np.abs(p[:, 2]) < .032) * (np.abs(p[:, 1] - my) < .016) * (p[:, 0] > .06); ear = (np.abs(p[:, 2]) > .068) & (p[:, 0] < .02) & (p[:, 1] > 1.54) & (p[:, 1] < 1.64); nose = np.exp(-(((p - tip) / [.022, .018, .016]) ** 2).sum(1))
        bend = np.clip(.12 + .6 * nose + .6 * ear + .25 * lip, 0, 1); rough = np.clip(.47 - .12 * nose - .14 * lip, .1, 1); thin = np.clip(ear * .8 + nose * .15, 0, 1)
        lots = np.stack([np.clip(a, 0, 1), bend, rough, thin], 1); p = p - nn * (grows[px[:, 1], px[:, 0]] * .005)[:, None] # under the hair the skull gives way
        if ratio > .05: e = eyes(*{1: (20, 6), .34: (12, 4), .11: (8, 2)}[ratio]); ix = np.concatenate([ix, e[4] + len(p)]); p, nn, u, lots = (np.concatenate(x) for x in ((p, e[0]), (nn, e[1]), (u, e[2]), (lots, e[3])))
        res['lods'].append([p, nn, u, lots, ix])
    np.savez_compressed(OUT / f'face{n}.npz', **{f'{i}_{j}': x for i, l in enumerate(res['lods']) for j, x in enumerate(l)}); json.dump({k: v for k, v in res.items() if k != 'lods'}, open(OUT / f'face{n}.json', 'w')); print(name, [len(l[0]) for l in res['lods']], 'mask', round(float(mask.max()), 2), 'beard', round(float(beard.mean()), 3), 'k', round(k, 3))


# ---- the hair ----
def far(m, d): # how far the skull is from its middle, that way: as src/people.js has it
    e = np.clip((np.arcsin(np.clip(d[:, 1], -1, 1)) - LOW) / (np.pi / 2 - LOW) * (UP - 1), 0, UP - 1.001); a = np.arctan2(d[:, 2], d[:, 0]) / 2 / np.pi * AROUND % AROUND; i, j = e.astype(int), a.astype(int) % AROUND; u, v = e - i, a - np.floor(a); m = np.array(m).reshape(UP, AROUND) / 1e4; k = (j + 1) % AROUND
    return (m[i, j] * (1 - u) + m[i + 1, j] * u) * (1 - v) + (m[i, k] * (1 - u) + m[i + 1, k] * u) * v
def rounder(o, skull, long=.012, near=.04): # hair made of a few big flat pieces: they are cut smaller, and the new corners lie as far from the skull as the old ones
    m = bmesh.new(); m.from_mesh(o.data); lie = m.verts.layers.float.new('lie')
    def look(vs): d = np.array([v.co for v in vs]) - MIDDLE; r = np.linalg.norm(d, axis=1); d /= r[:, None] + 1e-9; return d, r, far(skull, d)
    vs = list(m.verts); d, r, f = look(vs)
    for v, q, x, y in zip(vs, d, r - f, f): # what lay in the skull comes out of it
        v[lie] = x if x < -.03 else max(x, .004); v.co = Vector(MIDDLE + q * (y + v[lie]))
    for _ in range(4):
        cut_ = [e for e in m.edges if e.calc_length() > long and all(v[lie] < near for v in e.verts)]
        if not cut_: break
        old = set(m.verts); bmesh.ops.subdivide_edges(m, edges=cut_, cuts=1, use_grid_fill=True); vs = [v for v in m.verts if v not in old]; d, r, f = look(vs)
        for v, q, x in zip(vs, d, f): v.co = Vector(MIDDLE + q * (x + v[lie]))
    bmesh.ops.triangulate(m, faces=list(m.faces)); m.to_mesh(o.data); m.free(); return o
shells = {}
for name in ONLY or STYLES:
    sex = STYLES[name]; bpy.ops.wm.read_factory_settings(use_empty=True); V = person(mix(sex, caucasian=.6, asian=.2, african=.2)); f, s = place(V); body = sorted({a for q in BODY for a, _ in q}); Q = f(V[body]); H = Q[Q[:, 1] > 1.47]; f, s = place(V, DEPTH[sex] / (H[:, 0].max() - H[:, 0].min())); shells[sex] = shells.get(sex) or shell(f(V))
    d = PACK / 'hair' / name; v, vt, fc, _ = read_obj(d / f'{name}.obj'); P = f(fit(clo(d / f'{name}.mhclo'), V)); co, faces, uv = cut(P, fc, np.ones(len(P), bool), vt, crop=False); o = mesh(name, co, faces, uv); o = rounder(o, shells[sex]) if name == 'braid01' else o; full = arrays(lod(o, 1, 'f'))
    bvh = BVHTree.FromPolygons([tuple(p) for p in full[0]], [tuple(map(int, t)) for t in full[3]]); c = np.array([-.015, 1.62, 0]); out = []
    sk = arrays(lod(mesh('head', *cut(f(V), BODY, (f(V)[:, 1] > 1.4) & (np.abs(f(V)[:, 2]) < .1), BASE[1])), 1, 's')); skull = BVHTree.FromPolygons([tuple(p) for p in sk[0]], [tuple(map(int, t)) for t in sk[3]])
    n0 = len(full[0]); ratios = [min(1, 6500 / n0), min(.6, 2400 / n0), min(.25, 800 / n0), min(.1, 260 / n0)]
    for r in ratios:
        p, n, u, ix = arrays(lod(o, r, 'l')); away = p - c; away /= np.linalg.norm(away, axis=1)[:, None] + 1e-9; n = n * np.sign((n * away).sum(1))[:, None]; n = n * .55 + away * .45; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9 # hair is lit as a whole, not card by card
        off = np.array([skull.find_nearest(Vector(q))[3] or 0 for q in p]); deep = np.array([0 if bvh.ray_cast(Vector(q + a * .004), Vector(a), .05)[0] is None else 1 for q, a in zip(p, away)]); a = np.clip(1 - .45 * deep - .25 * st(.02, 0, off), .2, 1); rnd = np.random.default_rng(3); ident = rnd.random(len(p)) * .25 + .4
        out.append([p, n, u, np.stack([a, np.clip(away[:, 1] * .5 + .5, 0, 1), np.clip(off / .16, 0, 1), ident], 1), ix])
    im = Image.open(next(d.glob('*_diffuse.png'))).convert('RGBA').resize((768, 768), Image.LANCZOS); A = np.asarray(im).astype(np.float32) / 255; al = A[:, :, 3]; lum = A[:, :, :3].mean(2); on = al > .5; lo, hi = np.percentile(lum[on], [3, 97]); g = np.clip((lum - lo) / (hi - lo), 0, 1); w = np.maximum(blur(al, 3), 1e-3); g = np.where(al > .02, g, blur(g * al, 3) / w); strand = np.clip(.5 + (lum - blur(lum, 5)) / max(1e-3, np.std((lum - blur(lum, 5))[on])) * .22, 0, 1); strand = np.where(on, strand, .5)
    if name == 'braid01': # it has no edge of its own: what is dark round it goes, what is dark in the middle of it is hair
        from scipy import ndimage as nd
        hit = raster(full[0], full[1], full[2], full[3], (768, 768))[2]; solid = nd.binary_fill_holes(nd.binary_closing(np.pad(lum > .05, 20), np.hypot(*np.mgrid[-14:15, -14:15]) < 14.5))[20:-20, 20:-20] & nd.binary_dilation(hit, iterations=2); isles = nd.label(hit)[0]; x = np.arange(768); solid |= (isles == isles[330, 150]) | ((isles == isles[690, 300]) & ((x < 100) | (x > 725))); al = np.maximum(al * st(.02, .06, lum), st(3, 12, nd.distance_transform_edt(np.pad(solid, 1))[1:-1, 1:-1]))
        # Where it was painted black there is not one strand to see: they are grown there, the way the hair round it runs
        lit = st(.05, .12, lum) * solid; soft = lambda a, k: nd.gaussian_filter(a, k); gy, gx = np.gradient(soft(lum, 1)); full_ = lambda a: sum(soft(a * lit, k) * w for k, w in ((5, 1), (14, .1), (34, .01))); way = .5 * np.arctan2(2 * full_(gx * gy), full_(gx * gx) - full_(gy * gy)) + np.pi / 2; dx, dy = np.cos(way), np.sin(way)
        dots = soft(np.random.default_rng(5).random(lum.shape), .7); run = np.zeros_like(lum); Y0, X0 = np.mgrid[0:768, 0:768].astype(np.float32)
        for turn in (1, -1):
            X, Y, vx, vy = X0.copy(), Y0.copy(), dx * turn, dy * turn
            for _ in range(20): X += vx; Y += vy; yi, xi = np.clip(Y, 0, 767).astype(int), np.clip(X, 0, 767).astype(int); run += dots[yi, xi]; k = np.sign(dx[yi, xi] * vx + dy[yi, xi] * vy) + 1e-9; vx, vy = dx[yi, xi] * k, dy[yi, xi] * k
        run = np.clip(.5 + (run - run.mean()) / run.std() * .24, 0, 1); near = [soft(g * lit, k) / np.maximum(soft(lit, k), 1e-4) for k in (9, 30)]; g = np.where(solid, g * lit + (near[0] + near[1]) * .5 * (.15 + 1.25 * run) * (1 - lit), g); strand = np.where(solid, strand * lit + run * (1 - lit), strand)
    Image.fromarray((np.dstack([al, .25 + .75 * g, strand]) * 255).round().astype(np.uint8), 'RGB').save(OUT / f'hair-{name}.png'); np.savez_compressed(OUT / f'hair-{name}.npz', **{f'{i}_{j}': x for i, l in enumerate(out) for j, x in enumerate(l)}); print(name, n0, [len(l[0]) for l in out], np.round(full[0].min(0), 2), np.round(full[0].max(0), 2))


# ---- small enough for a web page ----
DST = pathlib.Path(__file__).resolve().parents[2] / 'assets'; blob=bytearray(); head={'faces':[],'hairs':{},'things':{},'middle':shells,'fitted':STYLES}
if ONLY: # everything else comes from the file that is there
    z = gzip.decompress((DST / 'people.bin').read_bytes()); m = struct.unpack('<I', z[:4])[0]; was, body = json.loads(z[4:4 + m]), z[4 + m:]
    def kept(l):
        out = []
        for n, k, at in l: size = sum(x + x % 2 for x in (n * 6, n * 3, n * 4, n * 4, k * 6)); out.append([n, k, len(blob)]); blob.extend(body[at:at + size])
        return out
    head = {**was, 'faces': [{**f, 'lods': kept(f['lods'])} for f in was['faces']], 'hairs': {k: kept(v) for k, v in was['hairs'].items() if k not in ONLY}, 'things': {k: kept(v) for k, v in was['things'].items()}}
def lods(npz):
    d=np.load(npz); n=max(int(k.split('_')[0]) for k in d.files)+1; out=[]
    for i in range(n):
        p,nn,u,l,ix=(d[f'{i}_{j}'] for j in range(5)); at=len(blob)
        ix=np.asarray(ix).astype(np.uint16); assert len(p)<65536
        for a in (np.round(np.clip(p,-1.8,1.8)*18000).astype('<i2').T, np.round(np.clip(nn,-1,1)*127).astype('i1').T, np.round(np.clip(u,0,1)*65535).astype('<u2').T, np.round(np.clip(l,0,1)*255).astype('u1').T, ix.T.astype('<u2')):
            blob.extend(a.tobytes()); blob.extend(b'\0'*(-len(blob)%2))
        out.append([len(p),len(ix),at])
    return out
for n in range(0 if ONLY else 8):
    f=json.load(open(OUT/f'face{n}.json')); f['lods']=lods(OUT/f'face{n}.npz'); head['faces'].append(f)
for f in sorted(OUT.glob('hair-*.npz')): head['hairs'][f.stem[5:]]=lods(f)
for f in sorted(OUT.glob('thing-*.npz')): head['things'][f.stem[6:]]=lods(f)
j=json.dumps(head,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); raw=struct.pack('<I',len(j))+j+bytes(blob); z=gzip.compress(raw,9,mtime=0); (DST/'people.bin').write_bytes(z); tot=len(z); print('people.bin',len(raw),len(z))
for n in range(0 if ONLY else 8):
    a=Image.open(OUT/f'skin{n}.png'); a.save(DST/f'skin{n}.webp',quality=80,alpha_quality=70,method=6,exact=True); b=Image.open(OUT/f'pore{n}.png'); b.save(DST/f'pore{n}.webp',quality=58,alpha_quality=60,method=6,exact=True); s=[(DST/f'{k}{n}.webp').stat().st_size for k in ('skin','pore')]; tot+=sum(s); print(n,s)
for f in sorted(OUT.glob('hair-*.png')): Image.open(f).save(DST/f'{f.stem}.webp',quality=72,method=6); s=(DST/f'{f.stem}.webp').stat().st_size; tot+=s; print(f.stem,s)
print('all',tot,'as text',round(tot*4/3/1e6,2),'MB')
