"""Small dramatic sets, made independently of the garden master and Manual_Adjustments.

Numerical positions in this file use the Web coordinate system (x, height, z).
Export maps them through Blender Z-up exactly once. Only scene-scale reference
points use the garden layout. Acting marks are editorial, not literary evidence.
"""
import json
import math
import os
import random
import sys
from collections import defaultdict
from functools import lru_cache
from math import sin, cos, pi, tau, sqrt
from pathlib import Path

import bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[1]
LAYOUT = json.loads((ROOT / "config/garden.layout.json").read_text(encoding="utf-8"))
PLACES = {p["id"]: p for p in LAYOUT["places"]}
OUTPUT = ROOT / os.environ.get("DAGUANYUAN_SETS", ".local/playhouses")
OUTPUT.mkdir(parents=True, exist_ok=True)
R = random.Random()
V = Vector
UP = V((0, 1, 0))
X = V((1, 0, 0))
Z = V((0, 0, 1))
WOOD, RED, BROWN, BLACK = '763d32', 'a84232', '532d29', '402727'
BRASS, GOLD, JADE, BLUE = 'c69854', 'f3cb80', '538583', '24535b'
PAPER, PEARL, TILE, SLATE = 'f2dfb4', 'ede4cd', '536360', '465451'
MOSS, LEAF, FLOWER = '636c40', '609373', 'ee9e99'
kinds = {
    'cedar': (.66, 0), 'plaster': (.96, 0), 'metal': (.37, .44),
    'ceramic': (.28, .12), 'masonry': (.92, 0), 'leaf': (.80, 0),
    'lamp': (.88, 0), 'silk': (.67, 0), 'paper': (.81, 0),
    'outline': (.84, 0), 'petal': (.71, 0),
}


@lru_cache(None)
def rgb(key):
    # sRGB swatches authored here, converted to linear only once.
    def c(v):
        return v / 12.92 if v <= .04045 else ((v + .055) / 1.055)**2.4
    return tuple(c(int(key[i:i+2], 16) / 255) for i in (0, 2, 4))


def scale_color(col, shade=1):
    return tuple(min(1, max(0, v * shade)) for v in (rgb(col) if isinstance(col, str) else col))


def pick(col, lo=.88, hi=1.10):
    return scale_color(col, R.uniform(lo, hi))


def mapped(v):
    return (v[0], -v[2], v[1])


class Assembly:
    def __init__(self):
        self.batches = defaultdict(lambda: ([], [], []))
        self.origins = {'set': (0, 0, 0)}
        self.anchors = {}
        self.group = 'set'
        self.matrix = Matrix.Identity(4)

    def begin(self, name="set", pivot=(0, 0, 0)):
        self.group = name
        self.origins[name] = pivot

    def mark(self, label, xyz, **meta):
        self.anchors[label] = {"position": xyz, **meta}

    def add(self, kind, color, verts, faces, tints=None):
        vertices, indices, rgba = self.batches[(self.group, kind)]
        start = len(vertices)
        vertices.extend(mapped(self.matrix @ V(v)) for v in verts)
        indices.extend(tuple(start + i for i in f) for f in faces)
        col = scale_color(color)
        if tints is None:
            rgba.extend([col] * len(verts))
        else:
            rgba.extend(scale_color(col, t) for t in tints)

    def export(self, key, garden_id=None):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        scene.unit_settings.system = 'METRIC'
        collection = bpy.data.collections.new("Generated_Performance")
        scene.collection.children.link(collection)
        if garden_id:
            place = PLACES[garden_id]
            ref = place.get('entrance', place['position'])
            self.mark("garden.reference", mapped(ref), placeId=garden_id,
                      use="spatial inspiration only")
        groups, materials = {}, {}
        for name, origin in self.origins.items():
            obj = bpy.data.objects.new(name, None)
            obj.location = mapped(origin)
            obj["interpretation"] = "staged"
            collection.objects.link(obj)
            groups[name] = obj
        for name, config in kinds.items():
            mat = bpy.data.materials.new(name)
            mat.use_nodes = True
            bsdf = mat.node_tree.nodes.get('Principled BSDF')
            bsdf.inputs['Base Color'].default_value = (1, 1, 1, 1)
            bsdf.inputs['Roughness'].default_value = config[0]
            bsdf.inputs['Metallic'].default_value = config[1]
            mat.use_backface_culling = False
            materials[name] = mat
        # Bake a local, studio-independent contact term. Movable leaves have
        # separate trees so their closed silhouette isn't baked into the floor.
        meshes = []
        blockers = defaultdict(lambda: ([], []))
        for (name, kind), (vertices, faces, colors) in self.batches.items():
            mesh = bpy.data.meshes.new(name + "-" + kind)
            mesh.from_pydata(vertices, [], faces)
            mesh.update()
            if key == 'lunargate' and kind in ('leaf', 'ceramic'):
                # Keep the articulated surfaces of the brick and stone.
                # Bamboo blades share their normals along the centre vein.
                mesh.polygons.foreach_set('use_smooth', [True]*len(faces))
            mesh.materials.append(materials[kind])
            meshes.append((name, kind, mesh, colors))
            if kind in ('leaf', 'petal', 'lamp'):
                continue
            v, f = blockers[name]
            start = len(v)
            v.extend(vertices)
            f.extend(tuple(start + i for i in face) for face in faces)
        trees = {name: BVHTree.FromPolygons(v, f) for name, (v, f) in blockers.items() if f}
        rays = [V((cos(a * 2.4), sin(a * 2.4), (a % 4) * .42 + .14)).normalized() for a in range(9)]
        rays.append(V((0, 0, 1)))
        for name, kind, mesh, colors in meshes:
            color = mesh.color_attributes.new(name="Pigment", type='BYTE_COLOR', domain='POINT')
            mesh.color_attributes.active_color = color
            tree = trees.get(name)
            baked = []
            for vertex, col in zip(mesh.vertices, colors):
                shade = 1.
                if tree and kind not in ('lamp', 'leaf', 'petal', 'outline'):
                    point = vertex.co + vertex.normal * .009
                    value = 0
                    for ray in rays:
                        if ray.dot(vertex.normal) < -.25:
                            continue
                        distance = tree.ray_cast(point, ray, .90)[3]
                        if distance is not None:
                            value += (1. - distance / .91)
                    shade = max(.36, 1.0 - value * .079)
                baked.extend((*scale_color(col, shade), 1.0))
            color.data.foreach_set("color", baked)
            mesh.transform(Matrix.Translation(-V(mapped(self.origins[name]))))
            obj = bpy.data.objects.new(mesh.name, mesh)
            obj.parent = groups[name]
            collection.objects.link(obj)
        bpy.ops.export_scene.gltf(filepath=str(OUTPUT / (key + '.glb')), export_format='GLB',
                                   export_extras=True, export_vertex_color='ACTIVE', export_yup=True,
                                   export_texcoords=False, export_animations=False, export_cameras=False,
                                   export_lights=False, export_skins=False, export_morph=False)
        (OUTPUT / (key + ".json")).write_text(json.dumps(
            {"id": key, "reference": garden_id, "marks": self.anchors, "hinges": self.origins},
            ensure_ascii=False, indent=2), encoding="utf-8")


class Transform:
    def __init__(self, pos, angle=0, scale=1):
        self.prev = A.matrix
        self.frame = self.prev @ Matrix.Translation(V(pos)) @ Matrix.Rotation(angle, 4, 'Y') @ Matrix.Scale(scale, 4)

    def __enter__(self):
        A.matrix = self.frame

    def __exit__(self, *args):
        A.matrix = self.prev


def block(pos, dims, col, kind='cedar', yaw=0, tilt=0):
    h = V(dims) * .5
    m = Matrix.Rotation(yaw, 3, 'Y') @ Matrix.Rotation(tilt, 3, 'Z')
    verts = [V(pos) + m @ V((a*h.x, b*h.y, c*h.z)) for c in (-1, 1) for b in (-1, 1) for a in (-1, 1)]
    faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 4, 6, 2), (1, 3, 7, 5), (0, 1, 5, 4), (2, 6, 7, 3)]
    A.add(kind, col, verts, faces, [.83, .83, 1, 1] * 2)


def lathe(pos, profile, col, kind='ceramic', sides=12, ratio=1.0, stagger=0):
    vertices, shades, faces = [], [], []
    for j, (h, r) in enumerate(profile):
        for i in range(sides):
            a = tau*i/sides + stagger
            vertices.append(V(pos) + V((r*cos(a), h, -r*sin(a)*ratio)))
            shades.append(.88 + .12 * (j / len(profile)))
            if j:
                x = (j-1)*sides+i
                y = (j-1)*sides+(i+1) % sides
                faces.append((x, y, y+sides, x+sides))
    first = tuple(reversed(range(sides)))
    last = tuple(range(len(vertices)-sides, len(vertices)))
    A.add(kind, col, vertices, [first, *faces, last], shades)


def rod(p, q, r, col, kind='cedar', sides=8, end=None):
    p, q = V(p), V(q)
    d = (q-p).normalized()
    u = d.cross(X if abs(d.x) < .85 else UP).normalized()
    v = d.cross(u).normalized()
    verts = [o + rad*(cos(tau*i/sides)*u + sin(tau*i/sides)*v)
             for o, rad in ((p, r), (q, r if end is None else end)) for i in range(sides)]
    faces = [(i, (i+1) % sides, sides+(i+1) % sides, sides+i) for i in range(sides)]
    A.add(kind, col, verts, [tuple(reversed(range(sides))), *faces, tuple(range(sides, 2*sides))])


def pearl(pos, size, col, kind='metal', sides=9):
    lathe(pos, [(sin(a)*size[1], max(.0002, cos(a)*size[0]))
                for a in (-1.56, -.97, -.50, 0, .5, .97, 1.56)], col, kind, sides, size[2]/size[0])


def rim(pos, radius, tube, col=BRASS, kind='metal', count=20):
    points = [V(pos)+V((radius*cos(tau*i/count), radius*sin(tau*i/count), 0)) for i in range(count)]
    for i, p in enumerate(points):
        rod(p, points[i-1], tube, col, kind, 6)


def line(points, radius, col=BRASS, kind='cedar', sides=5):
    for p, q in zip(points[:-1], points[1:]):
        rod(p, q, radius, col, kind, sides)


def tile_path(width=12, depth=10, indoor=False, y=0):
    col = 'ad8062' if indoor else 'a5a699'
    h, w = (.36, 2.4) if indoor else (.52, .94)
    kind = 'cedar' if indoor else 'masonry'
    block((0, y-.07, 0), (width+1.2, .11, depth+.4), '655347' if indoor else '585c56', kind)
    for k in range(math.ceil(depth/h)):
        for j in range(math.ceil(width/w)+1):
            x = (j + (k%2)*.5) * w - width/2
            z = (k+.5)*h - depth/2
            block((x, y-.03, z), (w-.007, .06, h-.006), pick(col, .8, 1.12), kind)


def lantern(x, y, z, s=1, col='f2a554'):
    with Transform((x, y, z), 0, s):
        rod((0, .26, 0), (0, .63, 0), .013, BRASS, 'metal')
        lathe((0, 0, 0), [(-.28, .1), (-.245, .14), (-.18, .17), (.18, .17), (.245, .14), (.28, .1)], col, 'lamp', 8, 1, pi/8)
        for sign in [-1, 1]:
            for h, r, c in ((.18, .178, BRASS), (.245, .151, RED), (.261, .14, GOLD), (.29, .115, BLACK)):
                lathe((0, sign*h, 0), [(-.009, r), (.009, r)], c, 'metal', 8, 1, pi/8)
        for i in range(8):
            a = pi*i/4+pi/8
            line([(r*cos(a), h, r*sin(a)) for h, r in [(-.249, .14), (-.18, .173), (.18, .173), (.249, .14)]], .006, BROWN)
        lathe((0, -.315, 0), [(-.08, .019), (-.064, .041), (-.03, .026), (.03, .049)], BRASS, 'metal')
        lathe((0, -.395, 0), [(-.21, .031), (-.05, .019), (-.022, .029), (0, .016)], 'b93829', 'silk')
        for a in (-.027, .0, .027):
            rod((0, -.42, 0), (a, -.647+abs(a), .018), .003, RED, 'silk', 4)


def column(x, z, height=3, r=.108, col=RED):
    lathe((x, 0, z), [(0, r*1.55), (.045, r*1.55), (.07, r*1.34), (.115, r*1.44),
                      (.165, r*1.44), (.19, r*1.20), (.21, r*1.20)], '999687', 'masonry', 12)
    lathe((x, 0, z), [(.21, r), (height, r*.87)], col, 'cedar', 18)
    for y, c in ((.213, BLACK), (.245, BRASS), (height-.24, BLUE), (height-.215, GOLD), (height-.08, BRASS)):
        lathe((x, y, z), [(0, r*1.04), (.024, r*1.04)], c, 'metal' if c in [GOLD, BRASS] else 'cedar', 16)


def lintel(x, y, z, width, depth=.23, col=BLUE):
    block((x, y, z), (width, .223, depth), col)
    for value, h, dy in ((JADE, .04, -.105), (BRASS, .012, -.071), (GOLD, .01, .076), (BLACK, .042, .12)):
        block((x, y+dy, z), (width+.012, h, depth+.022), value)
    count = max(1, round(width/.5))
    for side in [-1, 1]:
        for i in range(count):
            cx, f = x - width/2 + (i+.5)*width/count, z + side*(depth/2+.004)
            for s in (-1, 1):
                line([(cx+s*.19, y, f), (cx+s*.11, y, f), (cx+s*.06, y+.044, f), (cx, y, f),
                      (cx+s*.06, y-.044, f), (cx+s*.11, y, f)], .0065, GOLD)
            block((cx, y, f), (.043, .043, .012), 'c55642', tilt=pi*.25)


def roof(width, z, y, depth, rise=.41, sweep=.26):
    count = math.ceil(width/.174)
    for i in range(count):
        u = (i+.5)/count
        h = y + sweep*abs(u*2-1)**5
        x = width*(u-.5)
        col = pick(TILE, .70, 1.09)
        for s in [-1, 1]:
            pts = [(x, h+rise*(1-t)**1.6, z+s*depth*t) for t in (0, .34, .68, 1)]
            for j, (p, q) in enumerate(zip(pts, pts[1:])):
                v = V((width/count*.53, 0, 0))
                edge = [V(p)-v, V(p)+v, V(q)+v, V(q)-v]
                A.add('masonry', col, edge, [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)])
                rod(V(p)+v+UP*.02, V(q)+v+UP*.02, .034, pick('657570'), 'masonry', 6)
            rod((x, h-.016, z+s*(depth-.07)), (x, h-.016, z+s*(depth+.028)), .076, SLATE, 'masonry', 10)
            rod((x, h-.016, z+s*(depth+.025)), (x, h-.016, z+s*(depth+.035)), .049, '82938a', 'masonry', 8)
        block((x, h+rise, z), (width/count+.025, .139, .162), '596866', 'masonry')


def tracery(x, y, z, width, height, paper=True, color=WOOD, pattern=0):
    # The timber members stand proud on both sides of the paper panel.
    if paper:
        block((x, y, z), (width, height, .013), 'f2e2ba', 'paper')
    for sign in (-1, 1):
        block((x+sign*width/2, y, z), (.052, height+.046, .068), color)
        block((x, y+sign*height/2, z), (width, .054, .068), color)
    n, m = max(1, round(width/.30)), max(1, round(height/.32))
    w, h = width/n, height/m
    for i in range(1, n):
        block((x-width/2+i*w, y, z), (.019, height, .035), color)
    for j in range(1, m):
        block((x, y-height/2+j*h, z), (width, .016, .036), color)
    for i in range(n):
        for j in range(m):
            px, py = x-width/2+(i+.5)*w, y-height/2+(j+.5)*h
            if pattern == 1:
                block((px, py, z), (w, .014, .035), color)
                if (i+j) % 2:
                    block((px, py, z), (.014, h, .035), color)
            else:
                pts = [(px+w*u/2, py+h*v/2, z) for u, v in [(1, 0), (0, 1), (-1, 0), (0, -1), (1, 0)]]
                line(pts, .009, color, sides=4)
                if not (i+j) % 3:
                    block((px, py, z), (.032, .032, .032), BRASS, 'metal', tilt=.785)


def wall(x, z, width, h=2.46, capped=True):
    block((x, h/2, z), (width, h, .235), 'dedbc6', 'plaster')
    for y, size, c in ((.24, .48, '797d73'), (.49, .025, SLATE), (h-.04, .07, TILE)):
        block((x, y, z), (width+.01, size, .267), c, 'masonry')
    n = math.ceil(width/.60)
    for i in range(n):
        for k in range(3):
            px = x - width/2 + (i+.5)*width/n
            block((px, k*.155+.082, z), (width/n-.009, .148, .302), pick('85887d'), 'masonry')
    if capped:
        with Transform((x, 0, 0)):
            roof(width+.056, z, h+.016, .242, .104, .032)


def leaf(start, rad, length, spread, slope, col, curl=.30):
    axis = V((cos(rad), 0, sin(rad)))
    w = V((-sin(rad), R.uniform(-.7, .7), cos(rad))) * spread
    p = V(start)
    end = p + (axis + UP * slope)*length
    v = p.lerp(end, .4) + UP * (curl * length)
    A.add('leaf', col, [p, v+w, v+UP*(spread*.32), v-w, end],
          [(0, 1, 2), (0, 2, 3), (2, 1, 4), (3, 2, 4)], [.7, .98, 1.12, .9, 1.1])


def blossom(pos, col, size=.05):
    c = V(pos)
    up = V((R.uniform(-1, 1), R.uniform(-.25, 1), R.uniform(-1, 1))).normalized()
    e1 = up.cross(Z).normalized() * size
    e2 = up.cross(e1)
    for i in range(5):
        a = i * tau / 5.
        axis = cos(a)*e1+sin(a)*e2
        perp = up.cross(axis)
        tip = c + axis + up*R.uniform(.25, .6)*size
        mid = (tip-c)*.64+c
        A.add("petal", pick(col), [c, mid+perp*.40, tip+perp*.22, tip-perp*.22, mid-perp*.40],
              [(0, 1, 2, 3, 4)], [.61, 1, 1.32, 1.30, 1])
    rod(c, c + up*size*.37, size*.163, GOLD, 'petal', 5)


def bamboo(x, z, count=7, size=3.9):
    for _ in range(count):
        root = V((x+R.uniform(-.48, .48), -.04, z+R.uniform(-.35, .35)))
        d = V((R.uniform(-.24, .24), 1, R.uniform(-.20, .20))) * size*R.uniform(.65, 1.28)/9
        col, radius = pick('547256'), R.uniform(.016, .046)
        for j in range(9):
            p, q = root + d*j, root + d*(j+1)
            if j > 0:
                rod(p, p + d*.04, radius*1.15, 'a2a568', 'leaf', 5)
            rod(p+d*.04, q, radius, col, 'leaf', 6, radius*.957)
            radius *= .957
            if j < 2 or R.random() < .37:
                continue
            a = R.uniform(0, tau)
            end = p + V((cos(a), .62, sin(a))) * R.uniform(.36, .67)
            rod(p, end, .009, '47604a', 'leaf', 4, .002)
            for k in range(7):
                c = p.lerp(end, R.uniform(.26, 1))
                leaf(c, a + R.uniform(.36, 1.38) * (-1 if k % 2 else 1), R.uniform(.13, .34),
                     .016, R.uniform(-.84, .31), pick('4d7955', .52, 1.48), .15)


def stone(x, z, scale=(.44, .51, .41), y=0, col='7c827a'):
    n = 9
    verts, shades, faces = [], [], []
    for j, (h, r) in enumerate([(-.10, .9), (.29, 1), (.72, .84), (1, .48)]):
        offset = R.uniform(-.32, .32)
        for i in range(n):
            a = tau*i/n + offset*.28
            u = r*R.uniform(.68, 1.24)
            verts.append((x+(cos(a)*u+offset*.2)*scale[0], y+scale[1]*(h+R.uniform(-.1, .1)),
                          z+sin(a)*u*scale[2]))
            shades.append((.57+h*.61)*R.uniform(.90, 1.11))
            if j:
                v = i+n*(j-1)
                w = (i+1)%n+n*(j-1)
                faces.extend([(v, v+n, w+n), (v, w+n, w)])
    faces.append(tuple(reversed(range(3*n, 4*n))))
    A.add('masonry', pick(col), verts, faces, shades)


def tuft(x, z, y=0, size=1, flower=None):
    for i in range(10):
        a = R.uniform(0, tau)
        leaf((x, y, z), a, size*R.uniform(.1, .32), size*.028, R.uniform(.18, 1.48),
             pick('577245', .54, 1.45), .33)
    if flower:
        for _ in range(2):
            p = (x+R.uniform(-.2, .2)*size, y+size*R.uniform(.22, .47), z+R.uniform(-.2, .2)*size)
            rod((x, y, z), p, .003*size, MOSS, 'leaf', 4)
            blossom(p, flower, size*.053)


def limb(start, end, radius, taper, col='534437', knots=5):
    # Bent, non-circular growth rings bridge the fork. The bark has a
    # continuous silhouette even when the branch crosses a close frame.
    d = (end-start).normalized()
    u = d.cross(X if abs(d.x) < .82 else UP).normalized()
    v = d.cross(u).normalized()
    n = 9 if radius > .06 else 6
    verts, shades, faces = [], [], []
    sway = R.uniform(-.10, .10)*(end-start).length
    for k in range(knots):
        t = k/(knots-1)
        pos = start.lerp(end, t) + v*sway*sin(pi*t) + u*.034*sin(pi*t*2)
        pos += d * radius * (t-.52)*.61
        size = radius * (1-(1-taper)*t)
        for j in range(n):
            a = tau*j/n + t*.24
            verts.append(pos+(u*cos(a)+v*sin(a))*size*R.uniform(.89,1.09))
            shades.append(1.06 if j%3 else .61)
            if k:
                x, y = n*(k-1)+j, n*(k-1)+(j+1)%n
                faces.append((x, y, y+n, x+n))
    faces.extend([tuple(range(n-1,-1,-1)), tuple(range((knots-1)*n,knots*n))])
    A.add('cedar', col, verts, faces, shades)


def branch(p, direction, r, n, flower):
    q = p + direction*.48 + V((0, .018, 0))
    end = p + direction
    if r > .035:
        limb(p, end, r, .68, '644b3f')
    else:
        rod(p, q, r, '553c35', 'cedar', 6, r*.87)
        rod(q, end, r*.87, '635041', 'cedar', 6, r*.7)
    if n > 0:
        for i in range(3 if n == 2 else 2):
            d = direction.normalized()*.48 + V((R.uniform(-1, 1), R.uniform(-.24, .92), R.uniform(-1, 1)))
            branch(end if i == 0 else q.lerp(end, R.random()), d.normalized()*direction.length*R.uniform(.60, .93),
                   r*R.uniform(.48, .74), n-1, flower)
    elif flower:
        for j in range(6):
            v = p.lerp(end, R.random())
            a = R.random()*tau
            off = V((cos(a), R.uniform(-.52, .97), sin(a)))*R.uniform(.024, .10)
            rod(v, v+off, .004, '593829', 'cedar', 4)
            blossom(v+off, flower, R.uniform(.036, .066))
            leaf(v, a-.67, .112, .025, .18, pick('879153'))
    else:
        for j in range(14):
            leaf(q.lerp(end, R.random()), R.uniform(0, tau), R.uniform(.18, .55), .045,
                 R.uniform(-.67, .20), pick('466c48'))


def tree(x, z, side, bloom=FLOWER, size=1):
    start, knot = V((x, -.06, z)), V((x+side*.31*size, 1.18*size, z+.06))
    limb(start, knot, .155*size, .63, '604933', 7)
    for j in range(3):
        branch(knot+UP*.11, V((side*R.uniform(.21,.56), .39, .11+j*.17))*size, .032*size, 1, bloom)
    for d in ((.61, .49, -.07), (-.15, 1.13, .16), (-.14, .59, -.65)):
        branch(knot, V((side*d[0], d[1], d[2]))*size, .082*size, 3, bloom)


def pond_edge(x, z, s, n=8):
    for i in range(n):
        stone(x+s*i*.49, z+R.uniform(-.15, .15), (.45, R.uniform(.19, .52), .33), -.145)
        tuft(x+s*i*.49, z-.11, .06, .84, 'eee4c9' if i % 3 == 2 else None)


def knockers(x, y, z):
    for i in range(8):
        a = i*tau/8
        block((x+cos(a)*.054, y+sin(a)*.054, z), (.061, .061, .013), BRASS, 'metal', tilt=a)
    rim((x, y, z+.009), .075, .007)
    pearl((x, y, z+.01), (.061, .056, .034), BRASS)
    for s in [-1, 1]:
        pearl((x+s*.026, y+.012, z+.041), (.013, .009, .007), BLACK)
        rod((x, y+.012, z+.052), (x+s*.046, y+.031, z+.038), .007, GOLD, 'metal', 6)
    pearl((x, y-.019, z+.047), (.021, .015, .017), GOLD)
    rim((x, y-.085, z+.054), .073, .012, 'd9a151')


def gate():
    # Door leaves meet at x=0. All actor and camera tracks keep to one side
    # of this plane, unless the previous beat has already opened the leaf.
    tile_path(14, 11)
    for s in [-1, 1]:
        wall(4.48*s, 0, 6.12)
        column(1.31*s, .22, 2.79, .145, '9b352a')
        column(1.31*s, -.29, 2.79, .14, '943927')
        block((1.15*s, 1.19, 0), (.225, 2.38, .40), BROWN)
        block((1.28*s, .15, .04), (.42, .3, .95), '948778', 'masonry')
        for face in (-1, 1):
            lantern(s*1.32, 2.14, face*.64, .95)
            for j in range(4):
                block((s*1.32, 2.36+j*.097, face*(.30+j*.051)),
                      (.28+j*.071, .095, .19+j*.137), [BLUE, JADE, RED, BROWN][j])
        pivot = (s*1.04, 0, 0)
        A.begin("gate_left" if s < 0 else "gate_right", pivot)
        for i in range(7):
            x = s*(i+.5)*1.038/7
            block((x, 1.22, 0), (.147, 2.34, .127), pick('943b31', .91, 1.06))
        for f in [-1, 1]:
            for x in (.044, 1.001):
                block((s*x, 1.22, f*.067), (.082, 2.34, .027), '883125')
                block((s*(.089 if x < .5 else .956), 1.22, f*.079), (.008, 2.22, .011), 'ba7950')
            for y in (.116, .59, 1.85, 2.34):
                block((s*.52, y, f*.072), (1.038, .092, .034), '82362a')
                for i in range(5):
                    pearl((s*(.113+i*.205), y, f*.087), (.017, .017, .017), BRASS, sides=6)
        knockers(s*.205, 1.234, .081)
        for y in (.31, 2.015):
            for i in range(3):
                pearl((s*(.12+i*.397), y, .068), (.021, .021, .015), BRASS, sides=6)
        block((s*.83, 1.128, -.127), (.122, .14, .132), BLACK)
        A.begin()
        # Border, masonry bed, arching crabapple and bamboo frame the approach.
        for f in [-1, 1]:
            block((4.52*s, .018, 1.16*f), (5.34, .067, 1.87), '685f49', 'masonry')
            block((4.52*s, .067, 2.09*f), (5.44, .155, .14), '848476', 'masonry')
            for i in range(6):
                sz = R.uniform(.68, 1.44)
                stone(s*(2.22+.54*i), f*R.uniform(.66, 1.2), (.44, .69*sz, .35), .044)
                for _ in range(4):
                    tuft(s*R.uniform(1.92, 5.6), f*R.uniform(.55, 2), .06, R.uniform(.65, 1.26),
                         R.choice((None, None, FLOWER)))
            if s == f:
                tree(s*2.40, f*.68, -s)
            else:
                bamboo(s*2.67, .72*f, 8)
                tree(s*3.46, 1.04*f, -s, None)
    block((0, .048, 0), (2.19, .106, .245), BROWN)
    block((0, 2.464, 0), (2.64, .19, .37), RED)
    block((0, 2.402, 0), (2.49, .024, .431), BRASS, 'metal')
    lintel(0, 2.644, 0, 3.42, .68)
    for i in range(-10, 11):
        block((i*.157, 2.799, 0), (.093, .125, 1.9), BROWN)
    roof(3.98, 0, 2.842, 1.01, .55, .22)
    A.begin('bolt')
    block((0, 1.13, -.118), (1.91, .091, .076), '754134')
    A.begin()
    A.mark('door.outer', (.31, 0, .57), side=1)
    A.mark('door.inner', (-.37, 0, -.68), side=-1)
    A.mark('knocker', (.205, 1.19, .144), side=1)
    A.mark('petals', (1.76, 0, .71), side=1)
    A.mark('lamp.outer', (1.32, 2.14, .64))
    A.mark('lamp.inner', (-1.32, 2.14, -.64))
    # The reverse shots look through the open gate, back into the courtyard
    # or out to the lane. These wings only belong to the theatre set.
    for side in (-1, 1):
        with Transform((side*6.31, 0, 0), side*pi/2):
            block((0, 1.24, 0), (10.94, 2.48, .21), 'c6c2ac', 'plaster')
            block((0, .22, 0), (10.96, .44, .25), '72786e', 'masonry')
            block((0, 2.439, 0), (11.04, .136, .35), TILE)
            for k in (-3.746, 3.746):
                tracery(k, 1.428, -.124, 1.663, 1.04, True, BLUE, 1)
    for face in (-1, 1):
        with Transform((0, 0, 5.287*face), 0 if face<0 else pi):
            height=3.67 if face<0 else 2.395
            block((0, height/2, 0), (12.85, height, .213), 'd9d2ba', 'plaster')
            block((0, .207, .018), (12.96, .413, .26), '768077', 'masonry')
            block((0, .424, .035), (12.96, .04, .275), SLATE, 'masonry')
            for j in range(3):
                block((0, height-.046-j*.071, .046), (12.96, .08, .514-j*.087), [BLUE,TILE,WOOD][j])
            if face<0:
                for j in range(3):
                    block((0, .051+.119*j, .873-.276*j), (11.247,.118,.491), '93928b', 'masonry')
                block((0, .15, .294),(11.12,.31,.431),SLATE,'masonry')
                for j in range(-3,4):
                    x=1.54*j
                    tracery(x,1.822,.179,1.416,1.742,True,'713c32',1)
                    block((x,.637,.142),(1.503,.559,.082),'834134')
                    block((x,.637,.192),(1.306,.382,.032),'68332c')
                    block((x,2.841,.183),(1.533,.202,.273),BLUE)
                block((0,3.086,.563),(11.48,.19,1.385),'67372e')
                for side in (-1,1):
                    for j in range(4):
                        x=side*(.771+j*1.54)
                        rod((x,.28,.674),(x,3.067,.674),.079,'963c32','cedar',8)
                        block((x,.34,.674),(.192,.238,.19),'b3ad94','masonry')
                        block((x,2.873,.674),(.314,.206,.235),BLUE)
                    lantern(1.38*side,2.472,.937,.784)
            else:
                for side in (-1,1):
                    tracery(side*2.517,1.466,.128,2.364,1.082,True,BLUE,1)
                    for j in range(4):
                        x=side*(1.404+j*.413)
                        stone(x,.545,(.506,R.uniform(.302,.894),.331))
                        tuft(x,.847,.018,.823)
                bamboo(-1.846,.736,4,3.977)
                bamboo(1.973,.672,4,3.747)
    return 'yihongyuan'


def generate(key, build):
    global A
    A = Assembly()
    R.seed(str(LAYOUT['seed']) + key)
    place = build()
    A.export(key, place)
    print("PLAYHOUSE", key, flush=True)


def build_all():
    selector = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    for key, build in BUILDERS.items():
        if not selector or key in selector:
            generate(key, build)





def rail(x, z, w, stonework=False):
    c, linecol = ('b6b1a0', 'c5bca1') if stonework else (RED, GOLD)
    m = 'masonry' if stonework else 'cedar'
    n = max(1, round(w/.85))
    for k in range(n+1):
        px = x-w/2 + w*k/n
        block((px,.4,z),(.087,.8,.087), c, m)
        lathe((px,.81,z),[(0,.071),(.032,.075),(.063,.048),(.085,.032),(.102,.058),(.163,.022)],
              linecol, m, 8)
        if k > 0:
            a, b = px - w/n + .08, px-.08
            for h in (.169,.59):
                block(((a+b)/2,h,z),(b-a,.034,.034),linecol,m)
            for f in [0,.5]:
                u = a+(b-a)*f
                t = (b-a)/2
                line([(u,.38,z),(u+t*.5,.574,z),(u+t,.38,z),(u+t*.5,.19,z),(u,.38,z)],
                     .021,c,m,4)
    for y in (.107,.681):
        block((x,y,z),(w,.072,.096),c,m)
        block((x,y+.042,z),(w,.024,.10),linecol,m)


def distance_garden(near=-5.3, side=-1, snow=False):
    # Low far bank supplied with its own varied roof line. Water and ripples
    # are a single runtime surface, not dozens of moving reflective materials.
    block((0,-.49,near+side*4.4),(35,.8,8.8),'c0c4b5' if snow else '76855d','masonry')
    for i in range(-12,13):
        stone(i*.91,near+side*R.uniform(-.1,.49),(.96,R.uniform(.24,.79),.60),-.27,'d9dfdf' if snow else '737966')
    for i in (-7,-3,4,8):
        bamboo(i,near+side*1.18,4,3.4)
    wall(0,near+side*2.6,18,2.28,False)
    for x in [-4.9,1.79]:
        z = near+side*3.8
        h = 2.76 + abs(x)*.17
        block((x,h*.5,z),(4.6,h,2.47),'ded4b9','plaster')
        for i in range(-3,4):
            block((x+i*.64,h-1.1,z-side*1.25),(.096,1.68,.12),BROWN)
        with Transform((x,0,0)):
            roof(5.36,z,h,1.52,.74,.42)


def pavilion(grove=False):
    if grove:
        tile_path(13,9)
        # The same opening is seen from both directions. Keep a readable
        # handrail and a second plane of detail on each side of the window.
        with Transform((0,0,-2.31)):
            tile_path(8.3,4.353,True,.008)
        wall(0,-4.586,12.815,3.79,False)
        for side in [-1,1]:
            bookcase(side*2.059,-3.978,-side*.23)
            column(side*1.082,-4.018,3.421,.096,WOOD)
            for j in range(7):
                x=side*R.uniform(1.977,4.363)
                stone(x,3.651+R.random(),(.51,R.uniform(.26,.92),.582))
            bamboo(side*2.385,3.625,6,3.923)
            bamboo(side*.811,4.868,6,4.572)
            silk_fall(side*1.18,2.441,-1.986,.572,1.381,'577365',side*.27,8)
        wall(0,5.637,15,3.53,False)
        table(0,-3.657,2.17,.746,.799)
        still_life(.514,.802,-3.644)
        vase(-.616,.807,-3.655,1.22,'aec1a4','e1a195')
        painting(-.013,1.987,-4.311,.916,1.719,2)
        lantern(.797,2.28,-3.061,.908)
        for h,w in [(.058,2.174),(.124,1.961)]:
            block((0,h,.147),(w,.059,.191),pick('8a8e82'),'masonry')
    else:
        tile_path(5.3,5.1,True)
        block((0,-.168,0),(6.10,.24,5.6),'896754')
        for s in [-1,1]:
            with Transform((s*2.87,0,0),pi/2):
                rail(0,0,5.14)
        distance_garden(-6.0)
        distance_garden(6,1)
        for side in (-1,1):
            with Transform((side*8.4,0,0),-side*pi/2):
                wall(0,0,16,2.34,False)
                for j in range(-5,6):
                    stone(j*1.49,.41,(1.21,R.uniform(.52,1.14),.74),-.29)
                for j in (-4,0,4):
                    bamboo(j,1.13,4,4.19)
    for sign in [-1,1]:
        if grove:
            wall(sign*3.81,0,4.47,2.94,False)
            bamboo(sign*2.13,1.06,8,4.4)
            for i in range(3):
                stone(sign*(1.96+i*.41),.84,(.34,.56,.46))
                tuft(sign*(1.72+i*.51),1.30,0,.97)
        for face in (-1,1):
            if not grove:
                column(2.46*sign,face*2.33,3.01,.099,'854630')
                column(2.52*sign,face*.06,2.94,.107,'854630')
            lantern(sign*1.57,2.38,face*.34,.72, 'eaa254' if grove else 'f6dc95')
        column(sign*1.42,0,2.92,.106,BLUE if not grove else WOOD)
        if not grove:
            tracery(sign*1.937,1.44,0,.79,1.77,True,BLUE,1)
            block((sign*1.965,.27,0),(1.02,.54,.135),BLUE)
            block((sign*1.965,2.54,0),(1.02,.40,.135),JADE)
    block((0,.406,0),(2.83,.812,.155),BLUE if not grove else BROWN)
    for i in range(-2,3):
        for s in [-1,1]:
            block((i*.52,.406,s*.083),(.44,.576,.035),JADE if not grove else WOOD)
            block((i*.52,.406,s*.108),(.27,.27,.02),BLUE if not grove else BROWN,tilt=pi*.25)
            block((i*.52,.406,s*.128),(.057,.057,.015),BRASS,'metal',tilt=pi*.25)
    block((0,.857,0),(2.82,.092,.264),BRASS if not grove else WOOD)
    block((0,2.32,0),(2.82,.083,.171),BLUE if not grove else BLACK)
    tracery(0,2.57,0,2.77,.34,True,BLUE if not grove else BROWN)
    lintel(0,2.865,0,5.22 if not grove else 7.25,.32,BLUE)
    A.begin('shutter',(0,2.244,0))
    for i in [-1,1]:
        tracery(i*.637,1.586,0,1.244,1.30,True,BLUE if not grove else BROWN)
        block((i*.637,1.586,.028),(1.235,.04,.057),BROWN)
        for f in [-1,1]:
            rim((i*.137,1.044,f*.052),.041,.008,BRASS,count=12)
    A.begin()
    for s in (-1,1):
        for x in [-2.51,2.51]:
            block((x,3.02,0),(.21,.17,5.53),BROWN)
        lintel(0,2.933,2.38*s,5.31,.24)
    roof(7 if grove else 6.23,0,3.13,3.03,.87,.46)
    A.mark('window.inner',(-.56,0,-.76),side=-1)
    A.mark('window.outer',(.73,0,.97),side=1)
    A.mark('window.sill',(0,.90,0),opening=[-1.27,1.27])
    if grove:
        A.begin('dried-cloth')
        for s in [-1,1]:
            rod((s*1.091,.895,.262),(s*1.091,1.301,.262),.023,BROWN)
        rod((-1.146,1.27,.269),(1.146,1.27,.269),.018,WOOD)
        for i,(x,c,rim_color) in enumerate([(-.665,'fff1d7','986273'),(-.28,'d1e2d7','547f80'),(.111,'efd3ca','bd794a')]):
            drying_square(x,c,rim_color,i)
        A.begin()
    if not grove:
        A.mark('water',(0,-.31,0))
        A.mark('butterfly.path',(-1.61,1.42,1.31))
    return 'xiaoxiangguan' if grove else 'dicuiting'


def table(x,z,w,d,h=.76,col=BROWN):
    for y,dx,dy,dz,c in [(h-.036,w,.072,d,col),(h-.081,w-.04,.018,d-.039,BRASS),
                         (h-.138,w-.095,.097,d-.084,col),(h-.208,w-.124,.033,d-.104,WOOD)]:
        block((x,y,z),(dx,dy,dz),c)
    for a in [-1,1]:
        for b in [-1,1]:
            px,pz=x+a*(w/2-.104),z+b*(d/2-.092)
            block((px,(h-.12)/2,pz),(.071,h-.12,.071),col)
            block((px,.068,pz),(.096,.079,.091),col)
            for i in (-1,1):
                leg=[(px,h-.39,pz),(px,h-.277,pz),(px-a*.068,h-.27,pz),
                     (px-a*.074,h-.214,pz),(px-a*.17,h-.20,pz)]
                line([(lx,ly,lz+i*.012) for lx,ly,lz in leg],.009,WOOD,'cedar',4)
            block((px,.119,pz),(.072,.011,.072),BRASS,'metal')
            block((px,h-.122,pz+b*.027),(.049,.044,.054),BRASS,'metal',tilt=.785)
    for sign in [-1,1]:
        block((x,.163,z+sign*(d/2-.092)),(w-.18,.042,.067),WOOD)
        for u in [-.20,0,.20]:
            dx=w*u
            line([(x+dx-.134,h-.167,z+d*sign/2),(x+dx-.086,h-.113,z+d*sign/2),
                  (x+dx-.052,h-.158,z+d*sign/2),(x+dx,h-.118,z+d*sign/2),
                  (x+dx+.061,h-.154,z+d*sign/2),(x+dx+.14,h-.111,z+d*sign/2)],
                 .006,BRASS,'metal',5)


def vase(x,y,z,size=1,hue='d2dfd3',bloom='df7977'):
    with Transform((x,y,z),0,size):
        lathe((0,0,0),[(0,.091),(.035,.091),(.088,.108),(.17,.151),(.21,.148),(.258,.108),
                       (.296,.06),(.356,.059),(.41,.084),(.428,.084)],hue,'ceramic',20)
        for h,r in ((.021,.094),(.282,.084),(.365,.064),(.415,.085)):
            lathe((0,h,0),[(0,r),(.009,r)],BLUE,'ceramic',20)
        for i in range(9):
            a=i*tau/9
            block((.144*cos(a),.184,.144*sin(a)),(.054,.077,.021),BLUE,'ceramic',-a+pi/2,.785)
        for i in range(5):
            a=i*tau/5
            p=V((0,.396,0))
            d=V((cos(a)*.307,R.uniform(.18,.57),sin(a)*.23))
            branch(p,d,.009,0,bloom)


def volume(x,y,z,w=.232,h=.042,d=.167,color=BLUE,turn=0):
    with Transform((x,y,z),turn):
        block((0,h/2,0),(w-.008,h-.008,d-.006),'e6d7ad','paper')
        for s in [0,h]:
            block((0,s,0),(w,.006,d),color,'silk')
        block((w/2, h/2,0),(.014,h+.006,d),color,'silk')
        block((-.026,h+.004,-.038),(.106,.003,.031),PEARL,'paper')
        for j in range(5):
            block((w/2,h/2,(j-2)*d*.18),(.017,h+.008,.004),'e4ca93','silk')


def bookcase(x,z,direction):
    with Transform((x,0,z),direction):
        for side in [-1,1]:
            block((side*.84,1.26,0),(.083,2.52,.426),BROWN)
            block((side*.808,1.26,.215),(.036,2.52,.021),BRASS,'metal')
        block((0,1.27,-.213),(1.64,2.44,.054),BLACK)
        for shelf in range(6):
            y=.15+.467*shelf
            block((0,y,0),(1.79,.059,.49),BROWN)
            block((0,y-.037,.235),(1.71,.016,.02),BRASS,'metal')
            if shelf == 5:
                continue
            block((.17*(shelf%2-.5),y+.23,0),(.036,.446,.39),WOOD)
            for j in range(4):
                start=(-.605+j*.395)
                if j == 1 and shelf == 3:
                    lathe((start,y+.041,0),[(0,.1),(.12,.141),(.217,.116),(.278,.067),(.32,.064)],JADE,'ceramic')
                    continue
                count=R.randint(2,6)
                color=R.choice(['344d5c','885136','404749','7d6548',BLUE])
                for k in range(count):
                    volume(start,y+.037+k*.059,.053+R.uniform(-.053,.053),.32,.052,.271,color,R.uniform(-.07,.07))


def painting(x,y,z,w,h,seed=0):
    with Transform((x,y,z)):
        block((0,0,-.003),(w,.018+h,.013),'ab8d5e','silk')
        block((0,0,.007),(w*.89,h*.83,.011),'e2cea3','paper')
        for s in [-1,1]:
            rod((-w*.56,s*h*.5,.012),(w*.56,s*h*.5,.012),.021,BLACK,'cedar',9)
            for t in [-1,1]:
                pearl((w*.56*t,s*h*.5,.012),(.026,.023,.023),GOLD,sides=6)
        painter=random.Random(seed)
        for j in range(5):
            start,mid,end = V((w*.33,-h*.37,.019)),V((w*painter.uniform(-.18,.35),h*painter.uniform(-.1,.13),.021)),V((w*painter.uniform(-.369,.372),h*painter.uniform(.18,.369),.021))
            line([start,mid,end],.0068,'5c6047','paper',4)
            for k in range(11):
                p=mid.lerp(end,painter.random())
                q=p+V((painter.uniform(-.12,.145),painter.uniform(-.12,.01),.002))
                A.add('paper',painter.choice(['43634f','779074','52654e']),[p,(p+q)*.5+UP*.016,q],[(0,1,2)])
        block((-w*.27,-h*.28,.024),(.044,.067,.006),'a44931','paper')


def still_life(x,y,z):
    for i in range(3):
        volume(x-.39,y+.041*i,z,.242,.039,.19,[BLUE,'536168',BROWN][i],i*.09)
    prior = A.group
    if prior == 'desk':
        A.begin('paperwork')
    block((x+.06,y+.004,z),(.398,.007,.247),PAPER,'paper',-.08)
    for i in range(6):
        block((x+.23-i*.025,y+.008,z),(.004,.001,.182-.013*i),BLACK,'outline',-.08)
    A.begin(prior)
    lathe((x+.385,y,z),[(0,.067),(.007,.076),(.035,.074),(.041,.073)],'344c50','masonry')
    if prior == 'desk':
        A.begin('brush_rest')
    rod((x+.09,y+.014,z+.077),(x+.386,y+.064,z+.119),.007,WOOD,'cedar',7)
    A.begin(prior)
    lathe((x+.63,y,z-.06),[(0,.054),(.15,.055),(.17,.052)],'9b7b52','cedar')
    for i in range(4):
        p, q=V((x+.63,y+.13,z-.06)), V((x+.613+.032*i,y+.36+R.uniform(-.031,.044),z-.05))
        rod(p,q,.008,BLACK,'cedar',6)
        rod(q,q+UP*.064,.011,PAPER,'silk',6,.002)


def incense(x,y,z):
    for i in range(3):
        a=i*tau/3
        lathe((x+cos(a)*.068,y,z+sin(a)*.068),[(0,.017),(.078,.011)],BRASS,'metal',7)
    lathe((x,y+.047,z),[(0,.061),(.03,.09),(.08,.103),(.108,.084),(.121,.094)],'887149','metal',18)
    for j in [-1,1]:
        rim((x+j*.107,y+.154,z),.036,.007,BRASS,count=10)
    if A.group == 'poetry':
        A.begin('timer', (x,y+.151,z))
    rod((x,y+.151,z),(x,y+.413,z),.005,RED,'cedar',6)
    rod((x,y+.414,z),(x,y+.425,z),.005,'fd7d33','lamp',5)


def bowl(x,y,z,hue='e3ede0',food=False):
    lathe((x,y,z),[(0,.043),(.016,.044),(.04,.071),(.081,.096),(.088,.097)],hue,'ceramic',16)
    lathe((x,y+.072,z),[(0,.092),(.01,.097)],BLUE,'ceramic',16)
    if food:
        for _ in range(7):
            a=R.random()*tau
            pearl((x+cos(a)*.052,y+.095,z+sin(a)*.048),(.025,.016,.026),
                  R.choice(['9c5738','e2bc67','94a067','c77750']),'ceramic',6)
    else:
        lathe((x,y+.089,z),[(0,.081),(.005,.082)],'8c6540','ceramic',16)


def feast():
    A.begin('supper')
    table(0,.727,2.54,.78,.759,'67392d')
    block((0,.767,.726),(2.53,.008,.404),'975d47','silk')
    for s in [-1,1]:
        block((0,.772,.726+s*.174),(2.48,.003,.014),'d3b273','silk')
    for i in range(5):
        x=(i-2)*.465
        bowl(x,.774,.556,'e9ebe0',i%2==0)
        for j in [-1,1]:
            rod((x+.116+j*.009,.784,.422),(x+.163+j*.009,.784,.765),.0064,BLACK)
        lathe((x-.155,.774,.579),[(0,.031),(.065,.043),(.075,.042)],'b3c2ae','ceramic',10)
    for i in range(4):
        bowl((i-1.5)*.534,.778,.865,'9fb5b2',True)
    lathe((.277,.78,.797),[(0,.048),(.117,.093),(.188,.025),(.218,.038)],'e0dbcb','ceramic',12)
    A.mark('table', (0,.776,.73), width=2.54, depth=.78)
    A.begin()


def chest():
    A.begin('lockbox')
    x,z=0,.712
    block((x,.12,z),(1.091,.216,.59),BLACK)
    for s in [-1,1]:
        block((x+s*.51,.339,z),(.072,.415,.576),WOOD)
        block((x,.337,z+s*.255),(1.042,.41,.066),'8f4833')
        for a in (-1,1):
            block((x+a*.39,.34,z+s*.295),(.092,.427,.023),BRASS,'metal')
            for y in (.17,.35,.483):
                pearl((x+a*.39,y,z+s*.31),(.011,.011,.01),GOLD,sides=6)
            rim((x+a*.40,.39,z+s*.32),.041,.007,BLACK)
    block((x,.382,z+.307),(.078,.147,.014),BRASS,'metal')
    A.begin('folds')
    for i in range(3):
        block((-.26+i*.256,.44+i*.033,z),(.32,.067,.392),['596279','d2a59b','d6bb82'][i],'silk',.14*i)
    pivot=(x,.55,z-.282)
    A.begin('chest_lid',pivot)
    block((x,.609,z),(1.115,.114,.605),'7d3c29')
    for s in [-1,1]:
        block((x+s*.39,.666,z),(.085,.01,.59),BRASS,'metal')
        block((x,.578,z+s*.301),(1.115,.032,.015),BRASS,'metal')
    A.mark('chest', (x,.556,z))
    A.begin()


def moon_window(x,y,z,r,frame=BROWN):
    # Radial fill closes the corners between a circular opening and square wall.
    n=64
    ring=[]
    for i in range(n):
        a=tau*i/n
        c,s=cos(a),sin(a)
        scale=r/max(abs(c),abs(s))
        ring.extend([(x+r*c,y+r*s,z),(x+scale*c,y+scale*s,z)])
    A.add('plaster','d6cdb4',ring,[(i*2,(i*2+1),(i*2+3)%(2*n),(i*2+2)%(2*n)) for i in range(n)])
    rim((x,y,z+.019),r,.041,frame,'cedar',48)
    rim((x,y,z+.066),r-.028,.009,BRASS,'metal',48)
    for u in [-.78,-.70,.70,.78]:
        a=sqrt(1-u*u)
        block((x+u*r,y,z-.039),(.026,2*r*a,.035),frame)
    for v in [-.74,-.64,.64,.74]:
        a=sqrt(1-v*v)
        block((x,y+v*r,z-.039),(2*r*a,.022,.035),frame)


def interior(key):
    hall=key in ('hall','estate','court')
    study=key=='study'
    bare=key=='plain'
    temple=key=='temple'
    rich=key in ('chamber','estate')
    cool=JADE if study else '608477' if bare or temple else '9e4836' if rich else '396c68'
    wood='754635' if temple or bare else '61352b' if rich else '64362d'
    column_color='913f32' if rich or hall else wood
    w=4.6 if hall else 4.0
    z=-2.76 if hall else -2.41
    tile_path(10.4,9.9,True)
    if not bare:
        # Woven border in four nested bands. The runners sit flush with the floor.
        for i,col in enumerate(['5a433a','d4ac71',cool,'e9c68a','7d463e' if rich else '9e8166']):
            block((0,.001+i*.001,.14),(4.69-.116*i,.002,3.209-.111*i),col,'silk')
        for s in [-1,1]:
            for j in range(-7,8):
                block((j*.278,.007,.14+s*1.461),(.065,.003,.065),PAPER,'silk',.785)
    for side in [-1,1]:
        with Transform((side*w,0,.32),-side*pi/2):
            wall(0,0,8.20,3.5,False)
            for dx in [-2.24,0,2.24]:
                tracery(dx,1.778,.149,2.076,1.962,True,wood,1)
                column(dx+1.11,.262,3.25,.12,column_color)
                block((dx,.45,.14),(2.15,.70,.115),cool)
            lintel(0,3.047,.244,7.44,.25,cool)
        column(side*(1.97 if hall else 1.86),z+.22,3.21,.109,column_color)
        lantern(side*1.923,2.34,z+.691,.91,'edaa65' if rich else 'efd8a1')
        lintel(0 if side==1 else .02,3.053,z+(.18 if side==1 else 2.24),9.26,.33,cool)
    block((0,3.366,.09),(9.4,.16,8.64),'614538')
    if study or bare:
        # A bamboo garden is visible through the actual round cut-out.
        wall(-2.98,z,3.26,3.22,False)
        wall(2.98,z,3.26,3.22,False)
        moon_window(.31,1.698,z,1.04,wood)
        for x,width in ((-1.046,.638),(1.351,.04)):
            block((x,1.622,z),(width,3.207,.043),'d6cdb4','plaster')
        for h,height in ((.331,.666),(2.995,.526)):
            block((.31,h,z),(2.084,height,.043),'d6cdb4','plaster')
        wall(0,z-4.01,13.43,2.653,True)
        block((0,-.2,z-2.1),(10,.40,4.7),'6e7b53','masonry')
        for i in range(4):
            bamboo(-1.9+i*1.136,z-1.62+R.uniform(-.9,.7),5,4.43)
            stone(-1.4+i*.95,z-1.33,(.78,1.09,.70))
        if study:
            bookcase(-2.506,z+.536,.24)
            bookcase(-3.144,-.143,pi/2)
            painting(2.827,1.78,z+.16,.88,1.658)
            table(2.543,-1.45,1.294,.623,.81)
            vase(2.49,.815,-1.46,1.04,'d7dfdc','eddcce')
        else:
            table(2.36,-1.37,1.525,.55,.809,'8b664a')
            lathe((2.37,.81,-1.465),[(0,.102),(.24,.142),(.373,.041),(.47,.053)],'d8d3c4','ceramic',18)
            bookcase(-2.93,z+.44,.21)
    else:
        wall(0,z,9.64,3.36,False)
        for side in [-1,1]:
            tracery(side*2.879,1.77,z+.155,1.598,1.992,True,wood)
            block((side*2.879,.454,z+.155),(1.606,.652,.103),wood)
            block((side*1.351,1.746,z+.136),(.431,2.258,.054),wood)
            block((side*1.351,1.746,z+.172),(.394,2.183,.041),cool)
            for i in range(5):
                block((side*1.351,.989+i*.367,z+.206),(.111,.111,.017),BRASS,'metal',tilt=.785)
        if key=='chamber':
            # A bed and the red curtains live behind the play space.
            block((0,.39,z+.731),(2.25,.636,1.067),wood)
            block((0,.717,z+.731),(2.281,.085,1.07),'b0675c','silk')
            for side in [-1,1]:
                column(side*1.1,z+1.13,2.58,.055,wood)
                for j in range(8):
                    x=side*(1.083-j*.054)
                    for y,cx,h in ((1.037,x,.69),(1.912,x-.083*side,1.09)):
                        block((cx,y,z+1.094+cos(j*1.47)*.054),(.069,h,.043),
                              pick('933b3b',.78,1.24),'silk',0,0 if y<1.1 else side*.17)
                block((side*.902,1.365,z+1.12),(.409,.073,.077),BRASS,'silk')
            lintel(0,2.531,z+1.12,2.47,.22,'934638')
            painting(.01,1.749,z+.167,.86,1.681)
            bookcase(-2.77,z+.64,.42)
        else:
            for i in [-1,0,1]:
                painting(i*.602,1.92,z+.163,.561,1.611,i+2)
            table(0,z+.57,2.71,.625,.887,wood)
            if temple:
                incense(0,.889,z+.597)
                for s in [-1,1]:
                    vase(.98*s,.89,z+.59,.72,JADE,'e8dedb')
            elif hall:
                vase(-.89,.892,z+.57,1.12,'d2dbbc','fff3ce')
                still_life(.354,.894,z+.54)
                bookcase(3.47,z+.91,-.76)
    for s in (-1,1):
        if rich or hall:
            with Transform((s*(2.85 if hall else 2.46),0,-.59),-s*.19):
                table(0,0,.584,.543,.92)
                vase(0,.924,-.045,1.11,'688e91','e8dcbd' if hall else FLOWER)
    A.begin('desk')
    table(0,.748,2.05,.601)
    still_life(0,.768,.741)
    if not hall and not rich:
        bowl(-.73,.767,.68)
        bowl(.866,.767,.84,JADE)
    A.begin()
    A.mark("desk", (0,.764,.748), width=2.05,depth=.601)
    A.mark("study.left",(-.72,0,.056))
    A.mark("study.right",(.72,0,.056))
    A.mark("speaker",(0,0,-.128))
    if hall:
        A.begin('poetry')
        incense(-.805,.762,.734)
        A.mark('poetry.timer',(-.805,1.187,.734))
        A.begin()
    if hall or rich:
        feast()
    if rich or study or hall:
        chest()
    return {'study':'xiaoxiangguan','hall':'qiushuangzhai','chamber':'yihongyuan','temple':'longcuian',
            'plain':'hengwuyuan'}.get(key)




def slim_pine(x,z,side=1,height=4.5):
    # A layered, asymmetrical pine. Branches break towards the open bank.
    base=V((x,-.18,z))
    mid=base+V((-.38*side,height*.43,.36))
    head=base+V((.41*side,height*.85,0))
    limb(base,mid,.202,.74)
    limb(mid,head,.151,.48)
    for j in range(8):
        a=j*.933*tau
        p=mid.lerp(head,j/7)
        q=p+V((cos(a)*1.22,.42,sin(a)*1.39))*(1.16-j*.046)
        limb(p,q,.057,.61)
        for i in range(8):
            b=a+i*1.87
            c=q+V((cos(b)*.56,R.uniform(.21,.48),sin(b)*.61))
            rod(q,c,.026,'5f5543','cedar',6,.008)
            for k in range(16):
                orig=c+V((R.uniform(-.19,.19),R.uniform(-.07,.10),R.uniform(-.16,.16)))
                leaf(orig, R.uniform(0,tau), R.uniform(.185,.37),.05,R.uniform(-.38,.31),
                     pick('3e6651',.56,1.22),.21)


def plant_shore(radius=4.75, snowy=False):
    for s in [-1,1]:
        for i in range(10):
            x,z=s*R.uniform(2.063,radius),R.uniform(-.95,1.24)
            stone(x,z,(R.uniform(.26,.79),R.uniform(.24,.68),.38),-.027,'d4d9cd' if snowy else '767c6a')
            for _ in range(3):
                tuft(x+R.uniform(-.39,.39),z+R.uniform(-.4,.4),.078,R.uniform(.72,1.36),
                     R.choice(['efd9b4',FLOWER,None]) if not snowy else None)


def waterside(key):
    snow = key=='snow'
    peach = key=='peach'
    veranda=key=='bridge'
    stream=key=='stream'
    if veranda:
        block((0,-.186,.12),(7.51,.24,4.18),'7f7662','masonry')
        tile_path(6.12,3.81,True)
        rail(0,-1.54,6.49)
        for s in (-1,1):
            column(s*2.31,-1.54,3.17,.117,'954632')
            column(s*2.31,1.56,3.17,.117,'954632')
            lantern(s*1.928,2.06,-1.36,.78)
            lintel(0,2.91,1.54*s,6.74,.237,BLUE)
            with Transform((3.31*s,0,.016),pi/2):
                rail(0,0,3.21)
        roof(7.862,0,3.14,2.64,.78,.39)
        feast()
        A.begin('desk')
        table(0,.84,1.98,.58)
        still_life(0,.768,.84)
        A.begin()
    else:
        c='ecf0e8' if snow else '9a9666' if peach else '77826d'
        block((0,-.237,1.973),(13.68,.464,6.41),c,'masonry')
        for i in range(-10,11):
            x=i*.63
            stone(x,-1.31+R.uniform(-.21,.16),(.61,R.uniform(.16,.51),.39),-.24,
                  'e3e6e1' if snow else '848778')
            if abs(x)>.9 or peach:
                tuft(x,-1.091,0,.64,R.choice([None,None,'edd2bc']))
        plant_shore(4.76,snow)
        if stream:
            for j in range(-3,4):
                block((j*.53,-.008,-.006),(.52,.024,1.79),pick('8b9489'),'masonry')
            for s in [-1,1]:
                stone(1.991*s,-.833,(.742,1.257,.502),-.14,'68766f')
                bamboo(2.86*s,-.526,7,3.92)
            slim_pine(-2.98,-.18,1,4.48)
            tree(2.94,-.43,-1,'d5d2a5',1.21)
            A.mark('crane.lift',(-1.87,-.31,-3.04))
        if peach:
            tree(-2.52,-.47,1,'ff9eae',1.26)
            tree(2.63,.08,-1,'e994a1',1.07)
            stone(-1.679,-.329,(.52,.46,.518),0,'89908a')
            for i in range(284):
                x,z=R.uniform(-3.47,3.47),R.uniform(-.95,2.38)
                r=R.uniform(.009,.023)
                A.add('petal',pick('f0a7ad'),[(x,.006,z-r),(x+r*.73,.013,z),
                                            (x,.009,z+r),(x-r*.62,.006,z)],[(0,1,2,3)])
            with Transform((-3.82,0,-4.262),.99):
                block((.1,-.173,0),(6.13,.28,1.77),'938d80','masonry')
                for s in [-1,1]:
                    rail(.1,.771*s,6.005,True)
            A.mark('stone.seat',(-1.679,.403,-.329))
        if snow:
            tree(-2.69,-.46,1,'b82534',1.12)
            tree(2.661,-.39,-1,'df6965',1.071)
            for s in [-1,1]:
                column(2.15*s,-.777,3.221,.102,'683832')
                rail(2.16*s,-1.06,1.862,True)
                lantern(s*1.84,2.04,-.647,.78,'e36c45')
            lintel(0,2.87,-.806,5.187,.289,BLUE)
            roof(5.628,-.08,3.11,1.823,.58,.221)
            A.begin('desk')
            table(0,.92,2.041,.61)
            still_life(0,.768,.92)
            A.begin()
    distance_garden(-6.85,-1,snow)
    A.mark('water',(0,-.31,0))
    A.mark('bank.left',(-.86,0,0))
    A.mark('bank.right',(.86,0,0))
    return {'stream':'aojingxiguan','bridge':'ouxiangxie','snow':'luxuean'}.get(key)


def boundary(wallside=False):
    tile_path(9,6.531)
    if wallside:
        wall(-2.38,-.872,10.89,2.67)
        tracery(-.75,1.623,-.728,1.147,1.10,True,BROWN)
        block((-.75,.995,-.716),(1.328,.095,.205),SLATE,'masonry')
        bamboo(-2.713,-.18,6,4.11)
        tree(1.63,-.419,-1,'ecaeaa')
        stone(.11,-.306,(.417,.436,.35),0)
        A.mark('stone.seat',(.11,.411,-.306))
        for j in [-1.079,-1.387,1.36,1.67,1.91]:
            tuft(j,-.462,.015,.933,'ffcdba')
        with Transform((3.62,0,-3.417),pi/2):
            wall(0,0,8.097,2.798)
    else:
        for s in [-1,1]:
            for i in range(11):
                x=s*R.uniform(1.71,4.23)
                z=R.uniform(-2.251,.376)
                stone(x,z,(R.uniform(.318,.987),R.uniform(.371,2.174),.746),-.06)
                for j in range(4):
                    tuft(x+R.uniform(-.24,.31),z+R.uniform(-.23,.56),.01,R.uniform(.67,1.387),
                         R.choice([None,None,'c79bbc']))
            bamboo(s*2.95,-1.813,9,4.031)
        slim_pine(-2.37,-1.077)
        tree(2.592,-1.082,-1,None)
        wall(0,-4.902,13.466)
        block((0,-.106,-4),(14,.21,2.757),'7f8c60','masonry')
        bamboo(.875,-3.896,9)
    return None if wallside else 'qujingtongyou'


def street_backdrop(z=-5.8):
    # The neighborhood behind the shutters, with staggered eaves and a lane.
    block((0,-.16,z),(30,.27,10.3),'989780','masonry')
    for i in [-2,-1,0,1,2]:
        x=i*3.78
        at=z-R.uniform(.1,1.7)
        h=R.uniform(2.31,3.12)
        block((x,h/2,at),(3.7,h,1.66),'d0c7a8','plaster')
        with Transform((x,0,at)):
            roof(4.04,0,h,1.22,.49,.20)
            for offset in [-1.38,1.38]:
                column(offset,1.03,h,.077,'503d36')
                tracery(offset*.68,1.35,.86,1.064,1.26,True,BROWN)
            block((0,1.042,.858),(.723,2.08,.067),BROWN)
            if i%2:
                lantern(.02,2.22,1.25,.68,'ca6044')
    for i in [-3.82,.8,5.82]:
        tree(i,z+2.32,(-1 if i>0 else 1),None,.68)
    for i in range(19):
        block(((i-9)*.612,.003,z+2.841),(.599,.053,.807),'a29e86','masonry')


def tavern():
    tile_path(9.71,7.95,True)
    street_backdrop(-6.33)
    rail(.0,-1.38,6.43)
    for s in [-1,1]:
        with Transform((s*3.313,0,.35),pi/2):
            wall(.26,.24,7.81,3.28,False)
        for offset in [-1.2,1.94]:
            column(3.13*s,offset,3.22,.102,BROWN)
        column(s*1.638,-1.41,3.04,.084,'674330')
        lantern(1.387*s,2.294,-1.342,.80,'da8041')
        table(s*2.38,-.13,1.154,.773,.758,'774931')
        bowl(s*2.38,.763,-.19,'a3b08a',True)
        table(s*2.38,.641,.834,.27,.413,'5d412d')
    lintel(0,2.834,-1.41,6.32,.236,'583c32')
    # Rattan blinds, rolled unevenly, with a stitched cloth rim.
    for i in [-1,0,1]:
        x=i*2.16
        for j in range(16):
            block((x,2.74-.026*j,-1.501),(2.128,.021,.048),pick('b39765'),'cedar')
        for s in (-1,1):
            rod((x+s*.82,2.74,-1.48),(x+s*.82,2.32,-1.48),.017,BLACK)
        rod((x-1.067,2.32,-1.45),(x+1.067,2.32,-1.45),.049,'9c8049')
    table(0,.694,1.772,.712,.723,'754c38')
    for i in [-1,1]:
        bowl(i*.55,.727,.534,'aec2b2')
        lathe((i*.305,.727,.72),[(0,.033),(.049,.045),(.072,.043)],'cbccb4')
    lathe((0,.728,.733),[(0,.092),(.08,.124),(.167,.096),(.196,.05),(.246,.063)],'5d7573')
    rod((.07,.84,.73),(.174,.948,.69),.024,'5d7573','ceramic',7,.017)
    A.mark('table',(0,.726,.694),width=1.772,depth=.712)


def threshold():
    # Rong/Ning mansion entrances, deliberately separate from the garden's gate.
    tile_path(10.04,7.323)
    street_backdrop(-8.1)
    for s in [-1,1]:
        wall(s*3.215,-1.722,3.51,3.313)
        column(s*1.373,-1.48,3.28,.166,RED)
        column(s*3.33,-1.44,3.28,.161,RED)
        with Transform((s*1.244,0,-1.52),s*1.14):
            block((-.621*s,1.325,0),(1.242,2.65,.164),RED)
            for j in range(6):
                for k in range(4):
                    pearl((-s*(.16+k*.314),.264+j*.411,.095),(.024,.024,.023),BRASS)
        lantern(s*1.894,2.313,-1.076,1.12,'d24a30')
        with Transform((3.75*s,0,.624),pi/2):
            wall(0,0,5.42,3.266)
        for j in range(7):
            tuft(s*(2.67+R.uniform(-.42,.42)),R.uniform(-1.12,1.33),.049,1.38)
        bamboo(2.86*s,-.455,7)
    lintel(0,2.978,-1.49,7.33,.33,BLUE)
    roof(8.63,-1.41,3.148,1.633,.71,.381)
    block((0, .053,-1.58),(2.51,.11,.29),WOOD)
    A.mark('passage',(0,.106,-1.58),width=2.37)


def rose_walk():
    # A covered arcade for Lingguan. Leaves and roses grow from the
    # trellis instead of facing the active camera.
    tile_path(8.2,6.173)
    wall(0,-3.082,13.89,2.58)
    for offset in [-1,1]:
        bamboo(offset*2.846,-1.634,7,3.678)
        with Transform((offset*2.085,0,-.296),-offset*pi/2):
            for u in [-1.23,1.23]:
                column(u,0,2.5,.074,'635139')
            for u in range(-6,7):
                block((u*.20,1.146,.024),(.021,2.203,.027),BROWN)
            for v in range(9):
                block((0,.156+v*.246,.042),(2.452,.027,.025),BROWN)
            for j in range(8):
                x=R.uniform(-1.122,1.131)
                path=[V((x,0,.042))]
                for k in range(1,17):
                    p=V((x+.283*sin(k*.71+j),.169*k,.095+.114*cos(k*.92)))
                    path.append(p)
                    for _ in range(3):
                        leaf(p,R.uniform(0,tau),R.uniform(.108,.215),.037,R.uniform(-.5,.92),pick('597d4e',.60,1.18))
                    if k>3 and R.random()<.24:
                        blossom(p,R.choice(['b14d61','e98986','ebe1ad']),R.uniform(.059,.086))
                line(path,.011,'674b39','cedar')
            for j in range(12):
                tuft(R.uniform(-1.36,1.22),R.uniform(.13,.51),.0,1.2,FLOWER)
    for j in range(9):
        block((0,2.58,-1.577+.31*j),(4.494,.091,.069),WOOD)
    for j in range(35):
        x=R.uniform(-1.89,1.867)
        z=R.uniform(-1.524,1.021)
        for v in range(7):
            leaf((x,2.55,z),R.uniform(0,tau),.24,.057,R.uniform(-.68,.23),pick('587456'))
        blossom((x,2.447,z),R.choice(['e97279','e4ac92']),.093)
    wall(3.01,-.62,1.233,2.53)
    tree(-1.47,-2.442,1,'f1aeaa',.74)
    for i in range(16):
        tuft(R.uniform(-1.923,2.031),-1.778,0,1.55,FLOWER)
    for i in range(4):
        stone(-1.51+i*1.03,-1.831,(.54,.51,.378))
    block((0,.006,.25),(2.42,.012,1.672),'a68d67','masonry')
    A.mark('soil',(0,.013,.27))


def cypress_court(well=False):
    tile_path(9.67,7.968)
    wall(0,-3.75,13.147,2.96)
    slim_pine(-2.13,-1.611,1,4.74)
    for s in [-1,1]:
        bamboo(2.19*s,-1.8,8)
        for j in range(11):
            x,z=R.uniform(1.64,3.667)*s,R.uniform(-2.84,.733)
            stone(x,z,(.53,R.uniform(.42,1.29),.59),-.042)
            tuft(x+.21,z+.12,.07,1.25)
    if well:
        x,z=.81,-.94
        lathe((x,.01,z),[(0,.633),(.18,.582),(.562,.522),(.59,.601),(.66,.596)],'8b9081','masonry',10)
        lathe((x,.672,z),[(0,.41),(.003,.43)],'324444','masonry',16)
        for sign in [-1,1]:
            column(x+sign*.622,z,1.76,.059,'624434')
        rod((x-.869,1.68,z),(x+.874,1.68,z),.072,WOOD)
        rod((x-.041,1.67,z),(x-.041,.675,z),.009,'876544')
        A.mark('well',(x,.66,z))
    else:
        for j in range(6):
            for s in [-1,1]:
                bamboo((1.54+R.random())*s,-1.18+.412*j,3,4.45)
        for j in range(23):
            x,z=R.uniform(-1.424,1.537),R.uniform(-1.704,.79)
            pearl((x,-.021,z),(.127,.032,.087),pick('61734d',.74,1.08),'leaf',6)
        return 'xiaoxiangguan'


def scholar_room():
    tile_path(9.04,7.046,True)
    wall(0,-2.457,9.56,3.287,False)
    for s in [-1,1]:
        column(1.481*s,-2.206,3.063,.096,WOOD)
        bookcase(s*2.134,-1.69,-s*.51)
        lantern(1.20*s,2.136,-2.031,.72,'ceb278')
        with Transform((3.47*s,0,.42),-s*pi/2):
            wall(0,0,7.336,3.28,False)
            for i in [-1,1]:
                tracery(i*1.48,1.814,.118,1.94,1.261,True,WOOD)
    painting(0,1.77,-2.304,.972,1.807,9)
    table(0,-1.911,1.934,.432,.878)
    incense(.03,.886,-1.901)
    vase(-.594,.885,-1.91,.72,'557876','ede0cb')
    A.begin('desk')
    table(0,.748,1.812,.619)
    still_life(0,.768,.741)
    A.begin()
    A.mark('desk',(0,.764,.748),width=1.812,depth=.619)


def drying_square(center, hue, border, index):
    """Short end behind the bamboo, long end free. Fold over a 36-mm rail."""
    width = (.331, .32, .339)[index]
    length = (.248, .221, .263)[index]
    def at(u, v, raised=0):
        wave = tau*(2.3*u+.09*v+index*.143)
        fold = .013*sin(wave)+.006*sin(1.67*wave+.4)
        x = center+width*(u-.5)+.017*v*sin(index+v)
        y = 1.27-length*v+(.018*(u-.5)+.004*sin(wave))*v
        z = .29+fold*v+.016*v*v+raised
        return x,y,z
    def profile(u, v):
        if v < -1:
            x,y,z=at(u,(-1-v)*.44)
            return x,y,.538-z
        if v < 0:
            angle=-pi*v
            return center+width*(u-.5),1.27+.021*sin(angle),.269+.021*cos(angle)
        return at(u,v)
    cols=[0,.014,.026,.04,.046]+[j/32 for j in range(2,31)]+[.954,.96,.974,.986,1]
    rows=[-2,-1.58,-1.14,-1,-.8,-.6,-.4,-.2,0,.14,.32,.49,.69,.861,.933,.942,.964,.981,1]
    for a,b in zip(cols,cols[1:]):
        hem=min((a+b)/2,1-(a+b)/2)
        for bottom,top in zip(rows,rows[1:]):
            edged=.014 <= hem <= .026 or .04 <= hem <= .046 or bottom in (.933,.964)
            shade=.95+.11*sin(tau*(2.3*a+index*.143)+.31)
            if top<=-1:
                shade*=.84
            A.add('silk',scale_color(border if edged else hue,shade),
                  [profile(a,bottom),profile(a,top),profile(b,top),profile(b,bottom)],
                  [(0,1,2,3)])
    # A spray of embroidered blossom, kept in the same movable silk mesh.
    line([at(u,v,.002) for u,v in [(.93,.9),(.825,.854),(.757,.772),(.643,.741)]],
         .0013,'796148','silk')
    for u,v,r in [(.808,.837,.041),(.677,.738,.028),(.772,.728,.024)]:
        for petal in range(5):
            theta=petal*tau/5+.18
            pos=[at(u,v,.0034)]
            for j in range(6):
                a=theta+j*tau/6
                pos.append(at(u+r*(cos(theta)+.74*cos(a)),v+r*1.18*(sin(theta)+.74*sin(a)),.0034))
            A.add('silk',border,pos,[(0,j+1,(j+1)%6+1) for j in range(6)])
        pearl(at(u,v,.004),(.0048,.0048,.002),GOLD,'silk',7)


def silk_fall(x, y, z, w, h, hue, tie=0, count=8):
    """Pleats, scalloped hem, brocade selvedge. Tie displaces the waist."""
    facets = count*6
    for i in range(facets):
        def at(u,v):
            waist=sin(v*pi)**3
            spread=1-(.68 if tie else .067)*waist
            folds=sin(u*count*tau+.36*sin(v*pi))
            return (x+w*(u-.5)*spread+tie*waist,
                    y-h*v+.028*folds*(v*v)-.019*sin(u*pi)*v,
                    z+.036*folds+.019*cos(4.32*v))
        a,b=i/facets,(i+1)/facets
        shade=.84+.21*sin(a*count*tau-.42)
        tiers=[0,.047,.06,.32,.49,.54,.65,.94,.953,.982,1]
        for j,(start,end) in enumerate(zip(tiers,tiers[1:])):
            color=BRASS if j in (1,7,9) else hue
            A.add('silk',scale_color(color,shade),[at(a,start),at(a,end),at(b,end),at(b,start)],
                  [(0,1,2,3)],[.79+.18*start,1.,.96,.91])
    if tie:
        block((x+tie,y-h*.515,z+.015),(w*.37,.077,.139),GOLD,'silk')
        pearl((x+tie,y-h*.516,z+.09),(.04,.041,.023),BRASS)
        line([(x+tie,y-h*.516,z+.099),(x+tie+.022,y-h*.662,z+.154)],.012,BRASS,'silk')
        lathe((x+tie+.022,y-h*.662-.14,z+.154),[(0,.025),(.14,.008)],GOLD,'silk',9)


def wax_lamp(x,y,z):
    lathe((x,y,z),[(0,.089),(.02,.09),(.051,.022),(.158,.018),(.17,.091),(.19,.08)],BRASS,'metal')
    lathe((x,y+.19,z),[(0,.036),(.22,.033),(.25,.011)],'b53527','silk')
    rod((x,y+.436,z),(x+.002,y+.47,z),.003,BLACK)
    lathe((x,y+.46,z),[(0,.012),(.024,.022),(.09,.001)],'ffc563','lamp')


def carved_daybed(hue, timber=BROWN):
    # Mattress top and front edge are actor contacts in the seated shots.
    for side in (-1,1):
        for edge in (-1,1):
            column(side*1.254,-.606+edge*.544,2.45,.048,timber)
            block((side*1.154,.218,-.606+edge*.432),(.126,.417,.11),timber)
        lintel(side*1.254,2.376,-.6,.153,1.24,timber)
        silk_fall(side*1.053,2.284,.017,.463,1.79,hue,side*.158,7)
        for level in [.677,1.116]:
            block((side*1.191,level,-.697),(.062,.065,.941),timber)
        for i in range(8):
            block((side*1.191,.88,-1.104+.12*i),(.022,.389,.021),timber)
    block((0,.362,-.622),(2.616,.145,1.213),timber)
    block((0,.455,-.622),(2.44,.045,1.104),'bc906b','silk')
    block((0,.508,-.614),(2.431,.069,1.098),'d5ad8a','silk')
    block((0,.534,-.602),(2.456,.018,1.12),'f0deb8','silk')
    for i in range(7):
        x=(i-3)*.334
        block((x,.338,-.006),(.252,.083,.014),'a35c3b')
        block((x,.341,.002),(.053,.053,.008),BRASS,'metal',tilt=.785)
    for z in [-1.17,-.058]:
        lintel(0,2.35,z,2.64,.14,timber)
    silk_fall(0,2.33,-1.08,2.48,1.91,hue,0,17)
    silk_fall(0,2.38,.041,2.564,.236,hue,0,20)
    A.begin('pillow')
    with Transform((-.81,.639,-.599),.13):
        pearl((0,0,0),(.29,.101,.353),'dfc391','silk',18)
        for j in [-1,1]:
            pearl((0,.014,j*.208),(.23,.092,.049),JADE,'silk',13)
            pearl((0,.013,j*.243),(.145,.053,.016),BRASS,'silk')
    A.begin()
    A.mark('seat',(-.16,.543,-.061))
    A.mark('pillow',(-.81,.744,-.599))


def inner_room(style):
    poor=style=='cottage'
    wedding=style=='wedding'
    hue='a1292d' if wedding else '716349' if poor else '874143' if style=='rest' else '488078'
    timber='5b4b3a' if poor else '71382e' if wedding else '4c3330'
    z=-2.183
    tile_path(9.68,9.88,True)
    wall(0,z,8.94,3.34,False)
    for s in [-1,1]:
        with Transform((3.87*s,0,.19),s*pi/2):
            wall(0,0,6.36,3.412,False)
            if not poor:
                tracery(0,1.66,-s*.16,3.41,1.87,True,timber)
        column(s*1.582,z+.32,3.33,.131,timber)
        tracery(s*2.72,1.794,z+.144,1.907,1.806,True,timber,1)
        if not poor:
            lantern(s*1.642,2.177,-1.354,.83,'e54925' if wedding else 'faaa5c')
            table(s*1.86,-.971,.788,.62,.742,timber)
            if s==1 or wedding:
                wax_lamp(s*1.81,.743,-.94)
            else:
                bowl(-1.812,.746,-1.045,JADE)
                lathe((-1.992,.742,-.937),[(0,.059),(.091,.115),(.171,.085),(.2,.024)],'648482')
    lintel(0,3.028,-1.563,7.93,.33,timber)
    block((0,3.282,-.093),(8.61,.132,6.409),timber)
    if poor:
        painting(0,1.85,z+.145,.82,1.65,9)
        for i in range(34):
            x=R.uniform(-3.072,3.095)
            y=R.uniform(.166,1.836)
            block((x,y,z+.125),(R.uniform(.102,.436),R.uniform(.019,.127),.013),
                  pick('baa78b',.61,.94),'plaster',tilt=R.uniform(-.22,.26))
        table(-1.839,-.816,.646,.574,.642,timber)
        bowl(-1.893,.646,-.811,'a4a886',False)
        lathe((1.911,.005,-1.178),[(0,.144),(.146,.274),(.556,.263),(.681,.183)],'6d4d38','ceramic')
    else:
        for j,color in enumerate([timber,'d9ac68',hue,'eed396',hue]):
            block((0,.001+j*.001,.256),(5.239-.086*j,.002,3.61-.084*j),color,'silk')
        for i in range(15):
            x=(i-7)*.299
            block((x,.008,1.797),(.055,.004,.055),GOLD,'silk',.785)
        if wedding:
            for s in [-1,1]:
                silk_fall(s*2.67,2.971,-1.55,1.631,2.862,hue,s*.476,11)
                for j in range(3):
                    blossom((s*2.268+.189*j,2.414,-1.36),'bd3438',.18)
            table(-2.77,-.321,1.102,.58,.793,timber)
            for j in range(3):
                bowl(-2.437-j*.318,.804,-.392,JADE,True)
            vase(1.995,.746,-1.116,.88,'d19855','e34a56')
    # Reuse this piece inside the garden rooms at the same contact height.
    # The walls, ceiling and carpet remain part of the independent stage.
    if style in ('rest','green'):
        A.begin('daybed')
    carved_daybed(hue,timber)
    if style in ('rest','green'):
        A.begin('gauze')
        silk_fall(0,2.284,-.057,2.077,1.654,hue,0,17)
        A.begin()
        A.begin('screen')
        with Transform((2.338,0,-.094),-.543):
            bookcase(.12,-.694,.039)
        A.begin()


def four_seasons_screen():
    # The gauze partition is a theatrical interpretation of the green screen.
    tile_path(10.02,8.71,True)
    wall(0,-2.684,10.84,3.39,False)
    for i in range(-3,4):
        x=.741*i
        with Transform((x,0,-1.536),-.125 if i%2 else .125):
            block((0,1.136,0),(.746,2.259,.092),'704335')
            block((0,1.331,.05),(.652,1.714,.013),'88ac95','silk')
            for side in (-1,1):
                block((side*.263,1.33,.063),(.015,1.626,.016),BRASS,'metal')
                rod((side*.099,.52,.057),(side*.176,1.478,.063),.009,'41645c','cedar',5,.004)
                for k in range(6):
                    p=(side*(.101+.013*k),.843+.207*k,.073)
                    leaf(p,(k%2)*pi+R.uniform(-.02,.02),.112,.035,.389,'4f7166')
                    if k>2:
                        blossom(p,'e7cdc2',.049)
            block((0,.25,.048),(.445,.232,.017),'324f50')
            block((0,.263,.069),(.083,.083,.018),BRASS,'metal',tilt=.785)
            block((0,.081,0),(.146,.156,.396),BROWN)
    for s in (-1,1):
        column(s*2.821,-1.805,3.284,.115,RED)
        lantern(s*2.622,2.036,-.688,.88)
        silk_fall(s*3.267,2.942,-.47,1.451,2.836,'326258',.42*s,11)
    lintel(0,2.96,-.524,8.536,.269,BLUE)


def schoolroom():
    tile_path(10.41,9.92,True)
    wall(0,-3.01,9.826,3.425,False)
    for j in range(-2,3):
        x=1.727*j
        tracery(x,1.652,-2.856,1.545,1.827,True,'694736',1)
        column(x+.831,-2.573,3.31,.101,WOOD)
    lintel(0,3.029,-2.361,8.875,.362,BLUE)
    for j in [-1,1]:
        bookcase(3.524*j,-.829,-j*1.275)
        lantern(j*1.845,2.352,-1.896,.761)
    for z in [-1.449,.782]:
        for x in [-2.125,0,2.125]:
            table(x,z,1.773,.516,.697,'7b5034')
            for k in [-1,1]:
                with Transform((x+k*.503,.701,z),R.uniform(-.157,.177)):
                    volume(.002,.018,0,.23,.033,.17,BLUE)
                    block((k*.285,.007,.002),(.225,.01,.186),PAPER,'paper')
                    for c in range(5):
                        for r in range(6):
                            block((k*.285+(c-2)*.032,.014,(r-2.51)*.023),(.008,.003,.004),SLATE)
                    lathe((-.231*k,.006,-.064),[(0,.045),(.128,.041)],'895939','cedar',9)
                    for r in range(3):
                        rod((-.231*k,.126,-.064),(-.231*k+.038*(r-1),.222,-.053),.006,'58352a')
            if z<0:
                block((x,.401,z-.511),(1.513,.084,.263),BROWN)
                for u in [-1,1]:
                    block((x+u*.624,.192,z-.511),(.102,.395,.163),BROWN)
    A.mark("ink",(0,.701,.782))


def sedan():
    # A palanquin in the lane. The performance sees the passenger through
    # the pierced sash, never teleports the chair onto a surveyed garden path.
    tile_path(13.46,8.92)
    street_backdrop(-7.12)
    for s in [-1,1]:
        with Transform((s*3.8,0,-.837),-s*1.349):
            column(0,0,3.332,.152,RED)
            wall(0,-.31,5.619,3.126)
            lantern(.654,2.283,.188,1.08)
            for j in range(5):
                tuft(R.uniform(-2.552,2.611),.371,0,R.uniform(.8,1.4))
    A.begin('palanquin')
    for s in [-1,1]:
        rod((-2.12,.44,s*.432),(2.12,.44,s*.432),.048,'432523','cedar',12)
        for j in [-1,1]:
            for i in range(6):
                rod((j*(1.57+.061*i),.44,s*.432),(j*(1.614+.061*i),.44,s*.432),.054,'aa8050','silk')
            rod((j*.604,.251,s*.48),(j*.604,1.901,s*.48),.039,BLACK)
            silk_fall(j*.507,1.753,s*.512,.199,1.313,'4d7c71',j*.081,4)
            pearl((j*.613,1.821,s*.518),(.047,.043,.047),BRASS)
        with Transform((s*.588,0,0),s*pi/2):
            block((0,1.025,0),(.965,1.378,.043),'325457','silk')
            tracery(0,1.312,.027,.761,.489,True,BROWN,1)
    block((0,.338,0),(1.286,.215,1.037),BROWN)
    block((0,.518,-.148),(.907,.156,.622),'b0795e','silk')
    block((0,1.021,-.489),(1.183,1.489,.074),'55796e','silk')
    block((0,.65,.493),(1.172,.712,.036),'40645b','silk')
    for h in [.374,.437,1.014,1.636]:
        block((0,h,.529),(1.253,.028,.047),BRASS,'metal')
    for j,(h,w,d,col) in enumerate([(1.788,1.471,1.25,BROWN),(1.83,1.391,1.194,BRASS),
                                    (1.89,1.296,1.103,'49706c'),(1.971,1.13,.917,'49706c'),(2.04,.839,.718,'49706c')]):
        block((0,h,0),(w,.114 if j>1 else .052,d),col)
    lathe((0,2.056,0),[(0,.103),(.065,.129),(.133,.036),(.226,.006)],BRASS,'metal',14)
    for j in range(-8,9):
        rod((j*.061,1.007,.52),(j*.061,1.614,.52),.005,'b79154','silk',5)
    for j in range(5):
        block((0,1.065+j*.126,.517),(.963,.008,.012),'b79154','silk')
    silk_fall(0,1.809,.611,1.454,.204,'346b63',0,17)
    A.mark('seat',(0,.589,0))
    A.begin('blind')
    silk_fall(0,1.686,.551,1.039,.808,'426256',0,13)
    A.begin()


def north_crossing():
    # Flat at the crown of a stone bridge so both sets of hoof contacts
    # and the standing figure share one ground datum.
    tile_path(14.25,3.66)
    block((0,-.295,0),(14.4,.532,3.721), '818879','masonry')
    rail(0,-1.703,13.999, True)
    for side in [-1,1]:
        rail(side*4.681,1.743,4.562,True)
        for j in range(9):
            x=side*(.394+j*.791)
            block((x,.011,1.756),(.783,.053,.189),pick('aca597'),'masonry')
        for j in range(10):
            x=side*(j*1.15+4.197)
            z=-4.372+R.uniform(-.428,.079)
            stone(x,z,(1.293,.714,1.477),-.33,'73786a')
            tuft(x+R.uniform(-.417,.259),z-.099,.071,1.71)
        tree(side*4.516,-4.5,-side,None,1.182)
        for j in range(31):
            x=side*R.uniform(1.725,4.972)
            base=V((x,-.529,R.uniform(-5.11,-4.315)))
            off=V((R.uniform(-.186,.214),R.uniform(.65,1.072),.071))
            line([base,base+off*.576,base+off],.013,'6b834d')
            leaf(base+off*.55,R.uniform(0,tau),.438,.027,.874,pick('738e44'))
            if not j%3:
                rod(base+off,base+off*1.167,.026,'be9862','silk',7)
    street_backdrop(-8.612)
    A.mark('water',(0,-.31,0))
    A.mark('rider',(0,0,-.87))
    A.mark('observer',(-.36,0,.32))


def river_in_snow():
    # The raised stern and the shallow arch of the deck are real geometry.
    for j in range(-12,13):
        x=j*.232
        lift=max(0,abs(j)-6)*.037
        depth=2.73-(max(0,abs(j)-6)**2)*.028
        block((x,-.097+lift,.11),(.228,.193,depth),pick('7a513d'))
        block((x,-.323+lift,.112),(.231,.43,depth*.926),'4c3834')
        for s in [-1,1]:
            block((x,.017+lift,.112+s*(depth*.5-.105)),(.238,.041,.203),'dde3dd','masonry')
    for j in range(-10,11):
        x=j*.255
        h=.091+max(0,abs(j)-5)*.039
        block((x,h,-1.182+max(0,abs(j)-6)**2*.027),(.259,.164,.082),BROWN)
    for x in [-2.31,-1.03,1.15,2.12]:
        lathe((x,.01,-1.024),[(0,.067),(.571,.052),(.608,.076),(.677,.052)],BROWN,'cedar',9)
        pearl((x,.697,-1.024),(.079,.028,.079),'e4eee9','masonry')
    line([(-2.305,.614,-1.01),(-1.715,.478,-1.016),(-1.03,.609,-1.016),(.07,.432,-1.013),
          (1.15,.615,-1.021),(1.58,.508,-1.012),(2.121,.612,-1.018)],.022,'967451')
    with Transform((-1.911,0,.09),-pi/2):
        for s in [-1,1]:
            column(s*.863,.051,2.254,.072,'61463a')
            lantern(s*.792,1.671,-.188,.677,'e6a264')
        block((0,1.028,.421),(1.893,2.094,.092),WOOD)
        tracery(0,1.259,.352,1.612,1.148,True,BROWN,1)
        for j in range(12):
            u=(j-5.5)*.165
            block((u,2.367-.212*u*u,.149),(.182,.118,1.391),'58463d',tilt=-u*.427)
            block((u,2.444-.212*u*u,.149),(.189,.052,1.401),'e8eae1','masonry',tilt=-u*.427)
    A.begin('desk')
    table(0,.738,1.528,.539,.762,'805940')
    still_life(0,.769,.745)
    A.begin()
    for j in range(148):
        x=R.uniform(-1.6,2.226)
        z=R.uniform(-1.181,1.367)
        if abs(z)>.82 or x>1.04:
            pearl((x,.011+max(0,abs(x)-1.39)*.16,z),(.082,.014,.044),pick('d9e0de'),'masonry',6)
    snowy_bank()
    A.mark('prow',(.546,0,.008))


def snowy_bank():
    for j in range(-8,9):
        x=j*1.529
        z=-6.167+R.uniform(-.87,.248)
        stone(x,z,(1.462,.61,1.536),-.326,'a0adb0')
        pearl((x,.097,z),(1.697,.288,1.792),pick('dfe6e4'),'masonry',10)
        if j%2:
            stem=V((x,.27,z-.474))
            fork=stem+V((R.uniform(-.722,.553),2.463,.223))
            limb(stem,fork,.107,.43,'695954')
            for u in range(8):
                start=stem.lerp(fork,.469+.072*u)
                end=start+V((R.uniform(-1.42,1.385),R.uniform(.33,1.289),R.uniform(-.47,.39)))
                mid=start.lerp(end,.629)+V((0,-.084,.045))
                line([start,mid,end],.024,'71625a')
                line([start+UP*.029,mid+UP*.029,end+UP*.022],.013,'dfe6e4','masonry')
                limb(mid,end+V((.082,.36,.014)),.017,.32,'746257',3)


def empty_shore():
    # The deck and the last empty view share the same trees on the skyline.
    snowy_bank()
    block((0,-.203,-.15),(32,.397,17),'f0f2ee','masonry')
    for side in [-1,1]:
        for j in range(10):
            x=side*(1.821+j*.892)
            z=-3.6+R.uniform(-1.194,1.957)
            h=.5+R.uniform(-.24,.40)
            pearl((x,-.124,z),(1.894,h,2.17),pick('dfe5e6'),'masonry',15)
            for _ in range(4):
                start=V((x+R.uniform(-.51,.236),.013,z+.983))
                arch=start+V((R.uniform(-.297,.294),.279+h*.706,R.uniform(-.17,.22)))
                line([start,arch,arch+V((R.uniform(.026,.271)*side,R.uniform(.089,.319),.026))],.009,'867267')
                for k in range(4):
                    knot=start.lerp(arch,.743+k*.081)
                    limb(knot,knot+V((R.uniform(-.187,.194),R.uniform(.122,.317),.115)),.009,.31,'8f775d',3)
        for j in range(4):
            x=side*(2.36+.96*j)
            stone(x,-.383,(.76,.499,.662),-.236,'8d9fa3')
            pearl((x,.068,-.383),(.819,.277,.654),pick('eaedee'),'masonry')
    for i in range(14):
        z=.497-i*.423
        x=-.591+.182*z+.097*(-1)**i
        pearl((x,-.002,z),(.054,.004,.114),pick('c7d3d7'),'masonry',9)
    for x in range(-12,13,2):
        pearl((x,.021,-12),(3.4,R.uniform(1.24,2.84),3.16),pick('b7c8cd'),'masonry',12)


def vision():
    tile_path(6.22,4.36)
    for j in range(10):
        z=-2.188-j*.415
        block((0,.116*j-.148,z),(4.94,.318,.437),'c6d2c6','masonry')
        for side in [-1,1]:
            if j%2==0:
                column(2.36*side,z,.926+.116*j,.098,'8eaaa3')
                pearl((side*2.36,.988+.116*j,z),(.128,.136,.126),'eee5d2','masonry')
    for j in [0,1]:
        with Transform((0,j*.859,-1.83-j*3.411),0,1+.23*j):
            for s in [-1,1]:
                column(1.276*s,0,3.369,.12,'ad5646')
                lantern(1.104*s,2.184,.281,.684,'f9bd89')
                column(2.881*s,0,2.541,.106,'709a92')
                lintel(2.107*s,2.321,0,1.844,.27,'31565a')
                roof(1.996,0,2.501,1.103,.35,.221)
            lintel(0,2.943,0,3.41,.282,'32585e')
            roof(3.886,0,3.129,1.407,.442,.355)
            block((0,2.952,.173),(1.281,.375,.037),BRASS,'metal')
            block((0,2.954,.199),(1.238,.334,.028),BLUE)
            for i in [-2,-1,0,1,2]:
                block((i*.211,2.96,.223),(.096,.096,.014),BRASS,'metal',tilt=.785)
    for s in [-1,1]:
        tree(s*2.833,-.361,-s,'e7aaa5',.89)
        for i in range(7):
            stone(s*R.uniform(2.53,3.51),R.uniform(-1.083,.52),(.43,.687,.446),-.079,'7b9791')
        for i in range(8):
            tuft(s*R.uniform(2.286,3.063),R.uniform(-1.,.637),0,1.2,'efe8d8')
    A.mark('threshold',(0,.039,-1.836))


def rose_fence():
    rose_walk()
    # Viewed from the girl's side, the rose lattice leaves a narrow opening.
    for i in range(-8,9):
        x=i*.219
        h=1.018+.031*sin(i*9.145)
        rod((x,0,-.256),(x,h,-.238),.019,'8b754b','cedar',6)
        if i%2==0:
            rod((x-.206,.071,-.256),(x+.206,.986,-.238),.014,'9f8154','cedar',6)
            rod((x+.206,.071,-.258),(x-.206,.986,-.235),.014,'9f8154','cedar',6)
    for h in [.197,.844,1.016]:
        rod((-1.891,h,-.211),(1.879,h,-.211),.023,'806847')
    for j in range(-10,11):
        x=j*.176
        h=1.08+R.uniform(.089,.413)
        for k in range(4):
            knot=V((x,.64+k*.137,-.293+R.uniform(-.06,.06)))
            if k==3 and x<.62:
                knot.y=h
            leaf(knot,R.uniform(0,tau),R.uniform(.159,.236),.061,R.uniform(.309,.841),pick('4f7948'))
            if R.random()<.48:
                blossom(knot,R.choice(['b53345','ce615e','eeac9f']),R.uniform(.046,.086))
        line([(x,.013,-.288),(x,.863,-.238),(x+.014,h,-.234)],.011,'5d673e')
    # One arc masks part of the observer; keep the space behind the lattice open for the palm shot.
    line([(.594,.806,-.213),(.491,1.348,-.225),(.276,1.511,-.205),
          (.116,1.453,-.183)],.009,'58723c')
    for j in range(5):
        knot=V((.357+j*.057,1.389+.132*cos(j*.389),-.187+.018*(j%2)))
        leaf(knot,-.795,j*.009+.131,.042,.116,'527c46')
        leaf(knot,.851,.138,.036,-.21,'658856')
        blossom(knot,R.choice(['c64449','e29188','ed9990']),.058)
    leaf((.219,1.413,-.19),.014,.182,.053,.106,'527447')
    blossom((.344,1.421,-.205),'dc797c',.082)
    A.mark('rose',(-.161,.017,.84))


def peony_bank():
    tile_path(7.5,6.4)
    wall(0,-3.476,12.346,2.627)
    for j in range(-4,5):
        stone(j*.684,-1.111+R.uniform(-.33,.39),(.67,R.uniform(.49,1.47),.651))
    for i in range(39):
        x=R.uniform(-3.031,3.17)
        z=R.uniform(-.86,.921)
        if abs(x)<1.14 and z>-.29:
            z-=1.09
        tuft(x,z,0,R.uniform(.97,1.766),R.choice([FLOWER,'bc5b65','ebdad7']))
    for s in [-1,1]:
        bamboo(s*2.152,-.945,7,3.98)
        for j in range(8):
            x=s*R.uniform(1.106,2.173)
            z=R.uniform(-.112,1.242)
            tuft(x,z,0,1.445,'d67986')
            for k in range(4):
                blossom((x+R.uniform(-.099,.131),R.uniform(.446,.719),z+.051),
                        R.choice(['d66a76','d6495b','ebc8bd']),.105)
        block((s*.759,.208,.113),(.328,.453,.703),'577b72','masonry')
    block((0,.493,.089),(2.142,.114,.847),'749188','masonry')
    for j in range(44):
        x,z=R.uniform(-1.266,1.164),R.uniform(-.439,.558)
        pearl((x,.562 if abs(x)<1.05 and abs(z-.089)<.411 else .009,z),(.019,.005,.012),
              R.choice(['d37179','e7d8c9','db9999']),'petal',6)
    A.mark('bench',(0,.551,.089))


def quiet_cell():
    tile_path(10.96,9.36,True)
    for x in [-3.21,3.21]:
        wall(x,-1.972,4.36,3.14,False)
        column(x*.321,-1.821,3.234,.101,WOOD)
        with Transform((x*.31,0,-1.862),1.227 if x<0 else -1.227):
            dx=.502 if x<0 else -.502
            block((dx,1.168,0),(.992,2.336,.073),WOOD)
            tracery(dx,1.473,.052,.781,1.458,True)
    lintel(0,2.607,-1.896,8.242,.227,JADE)
    wall(0,-6.003,12.93,2.793)
    bamboo(-1.501,-4.03,5,4.2)
    bamboo(2.111,-4.09,8,4.6)
    A.begin('cell_service')
    table(-1.926,-.922,1.408,.48,.691)
    bowl(-1.903,.699,-.931,'c1d7c6')
    incense(-1.519,.699,-.856)
    A.begin('ladder')
    for s in [-1,1]:
        rod((.39*s+.469,.022,-4.423),(.39*s+1.481,3.199,-5.405),.028,'96785b')
    for j in range(10):
        d=.029+j*.103
        x=.469+1.012*d
        rod((x-.398,3.20*d,-4.423-.982*d),(x+.398,3.2*d,-4.423-.982*d),.026,'99734a')
    A.begin()
    A.mark('open_gate',(0,0,-1.86))
    return 'longcuian'


def lunar_arc(center, radius, depth, outer, forward, col, count=96, square=False, joints=False):
    """Revolved moulding about the sight axis, also used for the plaster corners."""
    x, y, z = center
    def point(i, r, w):
        angle = tau*i/count
        c, s = cos(angle), sin(angle)
        if square and r == outer:
            r /= max(abs(c), abs(s))
        return (x+r*c, y+r*s, z+w)
    for j in range(count):
        a, b = (j+.029, j+.971) if joints else (j, j+1)
        verts = [point(a, radius, depth), point(a, outer, forward),
                 point(b, outer, forward), point(b, radius, depth)]
        # Outward sweep faces the camera; the reveal faces into the opening.
        winding = (0, 1, 2, 3) if outer >= radius else (3, 2, 1, 0)
        A.add('plaster' if square else 'masonry', pick(col, .77, 1.19) if joints else col,
              verts, [winding], [.79, 1, 1, .79] if not joints else [.91, 1, 1, .91])


def lunar_light(x):
    # An octagonal, openwork window. Each petal runs from the rim of
    # the centre light to its neighbour, with a hollow in between.
    cy = 1.417
    center = (x, cy, 0)
    for r, s, a, b, tint in [
        (.45, .45, .112, -.112, '626e6b'), (.45, .484, .112, .154, '708681'),
        (.484, .544, .154, .154, '435a5a'), (.544, .559, .154, .103, '90a195'),
        (.559, .586, .103, .095, '667970'), (.559, .625, .091, .09, 'f1ead4'),
        (.45, .625, -.112, -.09, 'e1dfc6'),
    ]:
        lunar_arc(center, r, a, s, b, tint, 8, square=s == .625)
    for j in range(8):
        a = j*tau/8
        def at(t, r):
            return (x+r*cos(a+t), cy+r*sin(a+t), .069)
        line([at(0, .157), at(.116, .268), at(.243, .338),
              at(pi/8, .35), at(.543, .338), at(.67, .268),
              at(pi/4, .157)], .014, '88472e', 'cedar', 5)
        rod(at(pi/8, .35), at(pi/8, .426), .019, BROWN, 'cedar', 5)
        line([at(0, .276), at(0, .448)], .018, '6e4932', 'cedar', 6)
        block(at(0, .28), (.043, .045, .039), 'c58a4b', 'metal', tilt=a+pi/4)
        rod(at(0, .157), at(pi/4, .157), .017, '69402e', 'cedar', 6)
    block((x, cy-.599, .021), (1.248, .082, .39), '7e8e82', 'masonry')
    block((x, cy-.625, .06), (1.196, .037, .363), SLATE, 'masonry')


def lunar_tiles(width, h, reach, rise, sweep, distant=False):
    # A continuous pan under the overlapping ridges. Only the camera side
    # needs individual tile ends. The rear pitches still cast real shadows.
    count = math.ceil(width/.161)
    w = width/count
    for j in range(count):
        x = (j+.5)*w-width/2
        lift = sweep*abs(x*2/width)**5
        tint = pick('455955', .72, 1.2)
        ys = [h+lift+rise*(1-f)**1.8 for f in [0, .48, 1]]
        for side in [-1, 1]:
            vs = [(x+k*w*.53, y, side*z*reach) for z, y in zip([0,.48,1], ys) for k in [-1,1]]
            A.add('masonry', tint, vs, [(0,1,3,2),(2,3,5,4)], [1,.82,1,.72,.91,.65])
        verts = []
        for z, y in zip([0,.48,1], ys):
            for i in range(5):
                a = pi*i/4
                verts.append((x+.039*cos(a), y+.038*sin(a), reach*z))
        A.add('masonry', pick('637470'), verts,
              [(i,i+1,i+6,i+5) for i in range(10) if i%5 != 4], [.92,1,1.18,.94,.68]*3)
        y = ys[-1]-.017
        # Shadowed round end with a light rim and four-petalled boss.
        rod((x,y,reach-.047), (x,y,reach+.017), .061, tint, 'masonry', 8 if distant else 12)
        if not distant:
            boss = [(x+.046*cos(tau*i/12), y+.046*sin(tau*i/12), reach+.019) for i in range(12)]
            A.add('masonry', '96a49a', boss, [tuple(range(12))])
            flower = [(x+.037*cos(tau*i/16)*(.82+.18*cos(tau*i/4)),
                       y+.037*sin(tau*i/16)*(.82+.18*cos(tau*i/4)), reach+.021) for i in range(16)]
            A.add('masonry', '435a55', flower, [tuple(range(16))])
        block((x, ys[0]+.019, 0), (w+.001, .081, .126), pick('546765'), 'masonry')
    # Timber backing conceals the sky sliver just below the ridge.
    block((0,h-.026,0), (width-.09, .093, reach*1.74), '394b49', 'masonry')


def lunar_wall():
    # Radii in metres. The circle descends below the stone paving; keep
    # the threshold flush rather than closing it off with a sill.
    center = (0, 1.2, 0)
    lunar_arc(center, 1.35, .231, 1.35, -.229, '768a86')
    for side in [1, -1]:
        for r, s, a, b, tint in [
            (1.35, 1.379, .23, .246, '9ca99c'),
            (1.379, 1.407, .246, .246, '445653'),
            (1.407, 1.425, .246, .189, '2f4646'),
            (1.425, 1.548, .189, .189, '354749'),
            (1.548, 1.56, .19, .206, 'a4b2a3'),
            (1.56, 1.595, .206, .206, '435a5b'),
            (1.595, 1.61, .206, .13, '607470'),
            (1.605, 1.65, .129, .128, 'f5ecd5')
        ]:
            lunar_arc(center, r, side*a, s, side*b, tint, square=s == 1.65)
        lunar_arc(center, 1.426, side*.19, 1.548, side*.19, '607573', 96, joints=True)
    for d in [-1, 1]:
        # Flank walls with an actual recess through both layers of limewash.
        for x, w, y0, y1 in [
            (1.765, .23, -.1, 2.575), (2.505, 1.25, -.1, .792),
            (2.505, 1.25, 2.042, 2.575), (4.465, 2.67, -.1, 2.575),
        ]:
            block((d*x, (y0+y1)/2, 0), (w, y1-y0, .18), 'f2ebd8', 'plaster')
        # Seal the narrow reveal where the centre rises above the wings.
        block((d*1.656, 1.428, 0), (.048, 2.854, .262), 'dbdbc9', 'plaster')
        lunar_light(2.505*d)
        for j in range(3):
            start = 1.25+.113*j
            for i in range(10):
                w = .458 if i else .368-.097*(j%2)
                block((d*(start+w/2), j*.137+.066, 0), (w-.007, .131, .318),
                      pick('7d877f', .83, 1.11), 'masonry')
                start += w
        block((d*3.607, .425, 0), (4.255, .049, .351), '526563', 'masonry')
        block((d*3.605, .455, 0), (4.218, .013, .337), 'acb2a1', 'masonry')
    for x, width, h in [(0, 3.36, 2.85), (-3.77, 4.23, 2.57), (3.77, 4.23, 2.57)]:
        block((x, h-.047, 0), (width, .098, .34), '435959', 'masonry')
        block((x, h-.105, 0), (width, .026, .312), '93a095', 'masonry')
        with Transform((x, 0, 0)):
            lunar_tiles(width+.056, h+.025, .337, .141, .059)
    # Paired lime and ash lines in the reveal sit clear of the floor.
    for z in [-.165, .174]:
        lunar_arc(center, 1.347, z, 1.347, z-.017, '475f5d')


def lunar_path():
    # The flagstones are level through the opening. Stagger the pair of
    # joints, keeping the curb and inlaid lozenges away from the actor.
    for i in range(-4, 2):
        block((0, -.158, 3*i+1.5), (20, .228, 3), '6d794e', 'masonry')
    for j in range(-19, 12):
        z = j*.459
        x = lunar_bend(z)
        block((x, -.047, z), (2.49, .078, .459), '596661', 'masonry')
        off = .211 if j%2 else -.184
        for lo, hi in [(-1.041, off), (off, 1.041)]:
            tint = pick(R.choice(['acb6ac', 'a7b3ad', 'acb0a2', 'a6b1ac']), .866, 1.04)
            w, h = (hi-lo)*.5-.003, .2265
            mx = x+(lo+hi)/2
            pts = [(mx+a*(w-k), y, z+b*(h-k)) for y, k in [(-.017, 0), (0, .006)]
                   for a, b in [(-1,-1), (-1,1), (1,1), (1,-1)]]
            faces = [(4, 5, 6, 7)] + [(i, (i+1)%4, (i+1)%4+4, i+4) for i in range(4)]
            A.add('masonry', tint, pts, faces, [.62]*4+[R.uniform(.91, 1.1) for _ in range(4)])
        for d in [-1, 1]:
            block((x+d*1.177, -.025, z), (.111, .05, .451), pick('809187'), 'masonry')
            for k in [-1, 1]:
                block((x+d*1.079, -.009, z+k*.113), (.066, .018, .215),
                      pick('d1c6a5' if (j+k)%4 == 0 else '626d62'), 'masonry')
            for _ in range(2):
                # Shed bamboo leaves, not extra surface textures.
                if abs(z) > 3.53:
                    continue
                cx = x+d*R.uniform(.658, 1.129)
                a = R.uniform(0, tau)
                p = V((cx, .0021, z+R.uniform(-.172, .172)))
                u, v = V((cos(a), 0, sin(a))), V((-sin(a), 0, cos(a)))
                q = p+u*R.uniform(.065, .143)
                mid = p.lerp(q, .53)
                A.add('leaf', pick(R.choice(['b8a661', '967943', '748248'])),
                      [p, mid+v*.009, q, mid-v*.008, mid+UP*.004],
                      [(0,1,4), (1,2,4), (2,3,4), (3,0,4)], [.81, .98, 1, .72, 1.22])

def lunar_spray(start, tip, tint, dew=False, count=7):
    # Overlapping, folded lanceolate blades, darkest at the sheath. A
    # short vein catches light even when the blade is seen nearly edge-on.
    p, q = V(start), V(tip)
    rod(p, q, .0054, '677348', 'leaf', 4, .0013)
    for j in range(count):
        root = p.lerp(q, .28+.71*j/(count-1))
        length = R.uniform(.175, .351)
        a = math.atan2(q.z-p.z, q.x-p.x) + (-1 if j%2 else 1)*R.uniform(.19, 1.48)
        axis = V((cos(a), R.uniform(-.89, .19), sin(a)))
        transverse = V((-sin(a), R.uniform(-.95, .95), cos(a)))*length*.059
        mid = root+axis*length*.398+UP*length*.14
        lower = root+axis*length*.703+UP*length*.124
        end = root+axis*length
        if count == 5 and not dew:
            # Beyond the focal plane one tapered fold is enough. Keep
            # the silhouette and colour variation down the whole blade.
            A.add('leaf', pick(tint, .69, 1.41),
                  [root,mid+transverse,lower,end,mid-transverse],
                  [(0,1,2,4), (1,3,2), (2,3,4)], [.59,1,.91,1.36,.74])
            continue
        vertices = [root, mid+transverse, mid+UP*.006, mid-transverse,
                    lower+transverse*.63, lower+UP*.004, lower-transverse*.63, end]
        A.add('leaf', pick(tint, .69, 1.41), vertices, [(0,1,2), (0,2,3), (1,4,5,2),
              (2,5,6,3), (4,7,5), (5,7,6)], [.47,.86,1.16,.69,1.21,1.36,.8,1.25])
        if dew and j in [2, 5]:
            # Small highlights below the downward pointing tips, never
            # suspended midair when a blade is facing upwards.
            bead = end if end.y < lower.y else mid+UP*.012
            r = R.uniform(.0043, .0079)
            pearl(bead, (r, r*1.18, r), 'bbdbc8', 'ceramic', 6)


def lunar_bend(z):
    return -.158*max(-z-2.37, 0)**1.18


def lunar_cane(x, z, height, lean, radius, near=False, perch=False):
    if z < -2:
        x = lunar_bend(z)+math.copysign(max(1.36, abs(x-lunar_bend(z))),x-lunar_bend(z))
    base = V((x, -.06, z))
    sun = R.choice(['6c8249', '4e805a', '518064', '628755'])
    shade = R.choice(['2c654f', '346a54', '477245'])
    n = 10 if near else 8
    for j in range(n):
        def node(i):
            t = i/n
            return base+V((lean*t**1.64, height*t, .086*sin(t*3.7)))
        p, q = node(j), node(j+1)
        r = radius*(1-.46*j/n)
        # The joint is a raised, pale lip above the dark internode.
        tint = pick(shade if j < 4 else sun)
        if not near and z < -2.25:
            # The far culms are viewed against the rear wall. A fluted
            # front and a narrow collar replace the invisible back faces.
            w = X*r
            A.add('leaf', tint, [p-w,p+Z*r,p+w,q-w,q+Z*r,q+w],
                  [(0,1,4,3),(1,2,5,4)], [.62,.94,1.1,.69,1,1.2])
            A.add('leaf', '94a569', [p-w+Z*r,p+w+Z*r,p+w+Z*r+UP*.016,p-w+Z*r+UP*.016],
                  [(0,1,2,3)])
        else:
            rod(p, q, r, tint, 'leaf', 7 if near else 5, r*.93)
        if j and (near or z >= -2.25):
            rod(p-UP*.009, p+UP*.009, r*1.18, '94a569', 'leaf', 7 if near else 5, r*1.068)
            if near:
                rod(p+UP*.009, p+UP*.014, r*1.083, '415539', 'leaf', 6)
        if perch and j == 4:
            rest = V((1.31, 1.89, .66))
            elbow = V((1.647, 1.823, .603))
            rod(p, elbow, .013, '657143', 'leaf', 7, .009)
            rod(elbow, rest, .009, '847847', 'leaf', 7, .007)
            rod(rest, (1.151, 1.904, .671), .007, '857949', 'leaf', 6, .003)
            lunar_spray(elbow, (1.46, 1.737, .742), '6e934b', True, 6)
            lunar_spray((1.185, 1.901, .669), (1.038, 1.918, .651), '7c993e', True, 5)
            continue
        if j < 2 or (perch and j == 5) or R.random() < (.213 if near else .4):
            continue
        a = R.uniform(0, tau)
        for k in range(2 if near and j%2 else 1):
            direction = a+k*1.87
            d = V((cos(direction), R.uniform(.29, .93), sin(direction)))
            if near and 1.3 < p.y < 2.34 and x > 0 and d.x < .12:
                d.x = .32
            if abs(z) < 1.2:
                d.z *= .418
            end = p+d*R.uniform(.24, .467)
            lunar_spray(p, end, sun if j > 4 else shade, near and j == 3, 7 if near else 5)


def lunar_rock(x, z, size, direction):
    # Lake rock with a pierced throat. The narrow saddle is physically
    # supported by two weathered uprights, with a smaller echo at its foot.
    with Transform((x, -.027, z), R.uniform(-.48,.37), size):
        for profile in [
            [(-.14,.01,.252),(-.186,.241,.178),(-.224,.36,.14),(-.216,.506,.12),
             (-.175,.624,.19),(-.056,.72,.237),(-.087,.812,.172),(-.165,.941,.118),
             (-.115,1.026,.156),(-.032,1.129,.067)],
            [(.112,0,.223),(.133,.264,.14),(.148,.379,.116),(.111,.495,.068),
             (.133,.581,.099),(.105,.651,.122),(.071,.729,.038)],
        ]:
            verts, shades, faces = [], [], []
            n = 12
            for j, (cx, cy, r) in enumerate(profile):
                for i in range(n):
                    a = tau*i/n+R.uniform(-.17,.17)
                    u = r*R.uniform(.658,1.172)
                    verts.append((direction*(cx+u*cos(a)), cy+R.uniform(-.038,.038),
                                  u*sin(a)*1.32+R.uniform(-.021,.021)))
                    shades.append((.53+.44*min(1, cy*1.17))*R.uniform(.8,1.24))
                    if j:
                        k, m = (j-1)*n+i, (j-1)*n+(i+1)%n
                        faces.extend([(k, m+n, m), (k, k+n, m+n)])
            faces.append(tuple(range(len(verts)-n,len(verts))))
            A.add('masonry', pick('809696'), verts, faces, shades)
        for cx, w, h in [(.296, .153, .307), (-.216,.225,.217), (.042,.139,.181)]:
            stone(cx*direction,.157,(w,h,.139),0,'74846c')
        for j in range(6):
            tuft(R.uniform(-.38,.32), R.uniform(.162,.32), 0, R.uniform(.46, .89))


def lunar_distance():
    # A low, diagonal study facade and a pale boundary behind the grove.
    # Only the exterior is needed: the next shot uses the existing study.
    block((0, 1.184, -10.13), (25, 2.53, .173), 'e2dfc7', 'plaster')
    block((0, 2.466, -10.13), (25, .137, .474), SLATE, 'masonry')
    with Transform((2.973, 0, -7.242), -.681):
        block((0, 1.383, -.376), (5.448, 2.83, 1.064), 'e6e0c7', 'plaster')
        block((0, 2.508, .491), (5.765, .412, .158), '7f442d')
        block((0, .263, .162), (5.66, .615, .251), '7a8b83', 'masonry')
        for j in range(-2, 3):
            x = j*1.044
            block((x, 1.467, .195), (.951, 1.732, .062), 'efe0ba', 'paper')
            for k in range(-2,3):
                block((x+.195*k, 1.471, .238), (.019, 1.684, .047), '834532')
            for h in [.638, .772, 1.622, 2.152, 2.301]:
                block((x, h, .242), (1.048, .029, .052), '79412e')
            for k in [-1, 1]:
                block((x+.47*k, 1.476, .239), (.052, 1.793, .076), WOOD)
        for k in [-2.65, -.522, 1.568, 2.65]:
            rod((k, 0, .492), (k, 2.687, .492), .084, '843c2b', 'cedar', 9, .076)
            block((k, 2.513, .49), (.286, .206, .27), BLUE)
        block((0, 2.621, .465), (5.74, .207, .238), BLUE)
        block((0, 2.581, .592), (5.73, .024, .033), BRASS)
        lunar_tiles(6.13, 2.746, 1.124, .449, .313, True)
    for i in range(24):
        stone(R.uniform(-6.554, 1.033), R.uniform(-9.63, -8.52),
              (.501, R.uniform(.264, .711), .583), -.096, '708777')


def lunar_gate():
    """Original morning screen test; place reference is not a surveyed door."""
    lunar_path()
    lunar_wall()
    lunar_distance()
    lunar_rock(-1.477, .748, .935, 1)
    lunar_rock(1.571, .711, .612, -1)
    lunar_rock(-1.352, -2.477, .93, -1)
    lunar_rock(1.417, -1.788, .807, 1)
    for d in [-1, 1]:
        for _ in range(19):
            z = R.choice([R.uniform(.41, 2.632), R.uniform(-4.32, -.691)])
            x = d*R.uniform(1.32, 2.455)
            stone(x, z, (R.uniform(.1,.252), R.uniform(.06,.238), .191), -.045, '62755b')
            tuft(x, z+.131, -.032, R.uniform(.61, 1.04), 'faf1cc' if R.random() < .272 else None)
    # Keep a band of sky and lighter leaves behind the silhouette. Neither
    # the painted wall nor a branch crosses the line of the actor's head.
    for x, z, h, lean, r in [
        (1.937,.551,4.06,-.203,.035), (1.808,.916,3.44,.308,.024),
        (2.178,.691,4.106,.451,.028), (2.48,1.201,4.441,-.52,.039),
        (-1.728,.731,3.77,-.441,.032), (-2.047,.94,3.61,.41,.026),
        (-2.421,.672,4.554,-.23,.046), (-1.967,1.682,4.143,.281,.033),
    ]:
        lunar_cane(x, z, h, lean, r, True, x == 1.937)
    for x, z, count in [(-1.872,-1.08,3), (1.703,-1.386,3),
                        (-1.673,-3.622,4), (1.494,-3.321,4),
                        (-2.364,-5.488,4),
                        (.58,-5.467,3), (-2.573,-8.614,4), (-.318,-8.931,3)]:
        for _ in range(count):
            lunar_cane(x+R.uniform(-.376,.376), z+R.uniform(-.33,.33), R.uniform(3.48,5.414),
                       R.uniform(-.842,.829), R.uniform(.02,.047))
    # Lower fans reach across the rocks. The crowns are finer in the
    # distance, preserving a light centre behind the walk.
    for side in [-1, 1]:
        for _ in range(15):
            z = R.uniform(-7.4,-2.4)
            x = side*R.uniform(1.281, 1.812)+lunar_bend(z)
            tuft(x, z, -.036, R.uniform(.96,1.73))
        for _ in range(12):
            z = R.uniform(-9.4,-6.23)
            x = side*R.uniform(1.247,4.581)+lunar_bend(z)
            y = R.uniform(.817,4.018)
            rod((x, -.06, z), (x+side*.231,y,z), .023, '608568', 'leaf', 4, .007)
            for j in [-1,1]:
                end = V((x+side*.231, y, z))
                q = end+V((j*.527,.138,.052))
                rod(end,q,.008,'607852','leaf',4,.002)
                for i in range(7):
                    p = end.lerp(q,i/7)
                    ext = V((R.uniform(-.29,.29),R.uniform(-.27,.012),R.uniform(-.21,.24)))
                    mid = p+ext*.4+UP*.054
                    A.add('leaf', pick('71955b',.49,1.14),
                          [p,mid+UP*.022,p+ext,mid-UP*.02], [(0,1,2,3)], [.62,1.1,1.18,.91])
        for _ in range(11):
            tuft(side*R.uniform(1.496,2.746),R.uniform(.46,2.18),-.041,R.uniform(.64,1.38))
        # Low sprays and denser fans at eye height interrupt the vertical
        # culms and leave quieter light between the clusters.
        for z, y in [(-1.026,2.27),(-2.892,1.026),(-4.363,1.846),(-5.612,2.608)]:
            p = V((side*1.532+lunar_bend(z),-.03,z))
            q = V((side*1.311+lunar_bend(z),y,z+.116))
            rod(p,q,.017,'446951','leaf',5,.006)
            for j in [-1, 0, 1]:
                root = p.lerp(q,1-.047*abs(j))
                tip = q+V((-side*.38,.156+.212*j,.212*j))
                lunar_spray(root,tip,'639257')
                lunar_spray(tip,tip+V((-.196*side,.136*j,.164)),'738e53',False,5)
    A.mark('threshold', (0, 0, 0), radius=1.35, centerHeight=1.2)
    A.mark('approach', (-.2, 0, -1.6))
    A.mark('turn', (.27, 0, 1.41))
    A.mark('bird.perch', (1.31, 1.89, .66))
    return 'xiaoxiangguan'


BUILDERS = {
    **{k:lambda key=k:inner_room(key) for k in ['rest','green','wedding','cottage']},
    'screenroom':four_seasons_screen,'school':schoolroom,'sedan':sedan,'boat':river_in_snow,'shore':empty_shore,'crossing':north_crossing,
    'vision':vision,'roses':rose_fence,'peonies':peony_bank,'cell':quiet_cell,
    'threshold':threshold, 'scholar':scholar_room, 'tavern':tavern, 'trellis':rose_walk,
    'well':lambda:cypress_court(True), 'moss':cypress_court,
    'gate':gate,'pavilion':pavilion,'bamboo':lambda:pavilion(True),
    **{k:lambda key=k:interior(key) for k in ['study','hall','chamber','plain','temple','estate','court']},
    **{k:lambda key=k:waterside(key) for k in ['stream','peach','bridge','snow']},
    'rockery':boundary,'wall':lambda:boundary(True),
    'lunargate':lunar_gate,
}
build_all()
