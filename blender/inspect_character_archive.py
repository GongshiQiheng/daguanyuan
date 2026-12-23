"""Verify the high and low studio rigs saved in simulation_characters.blend.

Run Blender in background mode with the archive open and this script as
--python. The fittings are inputs to report_character_art.mjs --archive.
"""
from pathlib import Path
import json

import bpy
from mathutils import Matrix, Vector


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.local/cast'
OUT.mkdir(exist_ok=True, parents=True)
actors = json.loads((ROOT / 'config/simulation.characters.json').read_text())['characters']
scene = bpy.context.scene
camera = scene.camera
scene.cycles.device = 'CPU'
scene.cycles.denoising_use_gpu = False
scene.cycles.samples = 6
scene.render.resolution_percentage = 100
scene.render.resolution_x = 448
scene.render.resolution_y = 500
roots = [item for item in scene.objects if item.get('agentId')]
assert len(roots) == 2 * len(actors)
for item in roots:
    assert item.name.removesuffix('__low') == item['agentId']
    assert item['actorName'] == actors[item['agentId']]['name']
for image in bpy.data.images:
    if image.type not in {'RENDER_RESULT', 'COMPOSITING'}:
        assert image.packed_file is not None, image.name


def pose_view(location, target, span):
    camera.data.ortho_scale = span
    camera.location = location
    forward = (Vector(target) - camera.location).normalized()
    right = forward.cross(Vector((0, 1, 0))).normalized()
    up = right.cross(forward).normalized()
    camera.rotation_euler = Matrix((right, up, -forward)).transposed().to_euler()


def show(actor):
    for item in roots:
        for piece in [item, *item.children_recursive]:
            piece.hide_render = item != actor or '_book' in piece.name or '_brush' in piece.name
    actor.location.x = 0


def record(actor, detail, state):
    scene.render.filepath = str(OUT / f'{actor}-{detail}-{state}.png')
    bpy.ops.render.render(write_still=True)


for tier, suffix in [('low', '__low'), ('high', '')]:
    show(bpy.data.objects['baoyu' + suffix])
    pose_view((.49, 1.265, 1.2), (0, 1.235, .113), .382)
    token = bpy.data.objects['baoyu_pendantJade' + suffix]
    cord = bpy.data.objects['baoyu_pendantCord' + suffix]
    for label, visible, keep_cord, pitch in [
        ('jade', True, True, 0), ('lift', True, True, -.94),
        ('cord', False, True, 0), ('off', False, False, 0),
    ]:
        token.rotation_euler.x = pitch
        for piece in token.children_recursive:
            piece.hide_render = not visible
        for piece in cord.children_recursive:
            piece.hide_render = not keep_cord
        record('baoyu', tier, label)
    for cid, level in [('baoyu', 1.396), ('daiyu', 1.296)]:
        show(bpy.data.objects[cid + suffix])
        pose_view((0, level + .112, 1.8), (0, level, 0), .69)
        for active in [False, True]:
            bpy.data.objects[cid + '_head' + suffix].rotation_euler.x = .25 if active else 0
            bpy.data.objects[cid + '_body' + suffix].rotation_euler.x = .049 if active else 0
            for sign, part in [(-1, 'left'), (1, 'right')]:
                arm = bpy.data.objects[f'{cid}_{part}Arm{suffix}']
                fore = bpy.data.objects[f'{cid}_{part}Forearm{suffix}']
                lift = (-.001, 0, sign * .342) if cid == 'baoyu' else (
                    -.108 if sign < 0 else -.187, -sign * .023, sign * .296)
                arm.rotation_euler = lift if active else (0, 0, sign * .045)
                fore.rotation_euler = (-1.15, 0, -sign * .18) if active else (0, 0, 0)
            record(cid, tier, 'reach' if active else 'rest')
