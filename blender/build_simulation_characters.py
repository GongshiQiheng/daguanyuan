"""Detailed, articulated garden cast. Run through npm run models:characters.

Y-up geometry retains the existing web rig. Only this character scene is built;
the garden mother scene and its Manual_Adjustments collection are untouched.
"""
import bpy, math, json, hashlib, os, sys, random, copy
from pathlib import Path
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'blender'))
from character_anatomy import Anatomy, PROVENANCE
from style3d_clothing import install as install_ming_clothing, create_cloth_rig
DESIGN = json.loads((ROOT/'config/simulation.characters.json').read_text())
PREVIEW = os.environ.get('GARDEN_CHARACTER_PREVIEW')
ONLY_PERIODS=bool(os.environ.get('GARDEN_CHARACTER_PERIODS'))
EXTRAS=json.loads((ROOT/'config/character-extras.json').read_text())
ONLY_EXTRAS=bool(os.environ.get('GARDEN_CHARACTER_EXTRAS'))
OUT = ROOT/'public/models/characters'
PORTRAITS = ROOT/'public/textures/characters'
EVIDENCE = ROOT/('.local/cast' if PREVIEW else 'reports/characters/silk')
for folder in [OUT, PORTRAITS, EVIDENCE]: folder.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 4 if PREVIEW else 7
scene.cycles.max_bounces = 2
scene.cycles.use_denoising = True
scene.cycles.denoiser = 'OPENIMAGEDENOISE'
scene.cycles.denoising_use_gpu = False
scene.render.threads_mode = 'FIXED'
scene.render.threads = 5
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Character studio')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = (.48,.56,.57,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .35

def linear(c): return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def color(hex): return tuple(linear(int(hex[i:i+2],16)/255) for i in (1,3,5))+(1,)
def mix(a,b,t): return tuple(a[i]*(1-t)+b[i]*t for i in range(4))
def clamp(x): return max(0,min(1,x))
def smooth(x): x=clamp(x);return x*x*(3-2*x)

def micro_normal(name, silk=False):
    image=bpy.data.images.new(name,width=128,height=128,alpha=False)
    image.colorspace_settings.name='Non-Color'
    pixels=[]
    rng=random.Random(328 if silk else 712)
    for y in range(128):
        for x in range(128):
            if silk:
                dx=.18*math.sin(x*math.pi*.5)+.05*math.sin(y*math.pi*.25)
                dy=.13*math.sin(y*math.pi*.5)
            else:
                dx=rng.uniform(-.12,.12);dy=rng.uniform(-.12,.12)
            n=Vector((dx,dy,1)).normalized();pixels.extend(((n.x+1)/2,(n.y+1)/2,(n.z+1)/2,1))
    image.pixels.foreach_set(pixels);image.pack()
    return image
SILK_NORMAL=micro_normal('Authored woven silk',True)

def material(name,roughness=.6,metallic=0,normal=None):
    mat=bpy.data.materials.new(name);mat.use_nodes=True
    n=mat.node_tree.nodes;bsdf=n.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value=roughness
    bsdf.inputs['Metallic'].default_value=metallic
    vc=n.new('ShaderNodeVertexColor');vc.layer_name='Color'
    mat.node_tree.links.new(vc.outputs['Color'],bsdf.inputs['Base Color'])
    if normal:
        tex=n.new('ShaderNodeTexImage');tex.image=normal
        mapping=n.new('ShaderNodeMapping');mapping.inputs['Scale'].default_value=(3,3,3)
        uv=n.new('ShaderNodeTexCoord');mat.node_tree.links.new(uv.outputs['UV'],mapping.inputs['Vector']);mat.node_tree.links.new(mapping.outputs['Vector'],tex.inputs['Vector'])
        bump=n.new('ShaderNodeNormalMap');bump.inputs['Strength'].default_value=.045
        mat.node_tree.links.new(tex.outputs['Color'],bump.inputs['Color']);mat.node_tree.links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
    return mat
MATS={'skin':material('Warm skin',.77),'silk':material('Woven silk',.60,normal=SILK_NORMAL),'hair':material('Combed dark hair',.64),'gold':material('Brushed gold thread',.37,.68),'jade':material('Polished jade and enamel',.25,.08),'eye':material('Wet eyes',.27),'ink':material('Ink and lashes',.82)}
# The only photographic detail is the reviewed, bundled CC0 iris map.
eye_map=bpy.data.images.load(str(ROOT/'assets/characters/makehuman/brown_eye.png'));eye_map.scale(256,256)
eye_pixels=list(eye_map.pixels)
for i in range(0,len(eye_pixels),4):
    if eye_pixels[i]>eye_pixels[i+1]*1.25 and eye_pixels[i]>eye_pixels[i+2]*1.25:
        eye_pixels[i]*=.64;eye_pixels[i+1]*=.76;eye_pixels[i+2]*=.84
# A pair of warm glints on each iris remains legible in diffuse daylight.
for i in range(0,len(eye_pixels),4):
    u=(i//4%256+.5)/256;v=(i//1024+.5)/256
    cx,cy=(.289,.290) if u<.50 else (.706,.702)
    x,y=(u-cx)/.116,(v-cy)/.116
    r=math.hypot(x,y)
    if r>1.15:continue
    tone=.08+.7*max(0,-y)
    iris=mix(color('#170F1B'),color('#9F6135'),tone*min(1,r*2)*smooth((1-r)/.2))
    glaze=mix(iris,color('#FFF7E5'),smooth((.20-math.hypot(x+.36,y-.32))/.061)+.74*smooth((.095-math.hypot(x-.45,y+.25))/.05))
    eye_pixels[i:i+3]=mix((*eye_pixels[i:i+3],1),glaze,smooth((1.07-r)/.15))[:3]
eye_map.pixels.foreach_set(eye_pixels);eye_map.pack()
eye_nodes=MATS['eye'].node_tree.nodes;eye_tex=eye_nodes.new('ShaderNodeTexImage');eye_tex.image=eye_map
MATS['eye'].node_tree.links.new(eye_tex.outputs['Color'],eye_nodes['Principled BSDF'].inputs['Base Color'])

def empty(name,parent=None,position=(0,0,0)):
    obj=bpy.data.objects.new(name,None);scene.collection.objects.link(obj);obj.parent=parent;obj.location=position;return obj

def finish(obj,parent,shade,name,kind='silk'):
    obj.name=name;obj.parent=parent;obj.data.materials.clear();obj.data.materials.append(MATS[kind])
    attr=obj.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER');rgba=color(shade)
    for loop in obj.data.loops:
        p=obj.data.vertices[loop.vertex_index].co
        factor=1+.024*math.sin(p.y*41+p.x*22)*math.sin(p.z*35) if kind=='silk' else 1
        attr.data[loop.index].color=tuple(min(1,v*factor) for v in rgba[:3])+(1,)
    for face in obj.data.polygons:face.use_smooth=True
    return obj

def mesh(name,verts,faces,parent,shade,kind='silk',uvs=None):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update();obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj)
    if uvs:
        uv=data.uv_layers.new(name='UVMap')
        for loop in data.loops:uv.data[loop.index].uv=uvs[loop.vertex_index]
    return finish(obj,parent,shade,name,kind)

def ellipsoid(parent,pos,scale,shade,name='detail',segments=20,rings=12,kind='silk'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings)
    obj=bpy.context.object;obj.location=pos;obj.scale=scale
    return finish(obj,parent,shade,name,kind)

def loft(parent,levels,shade,name,folds=0,center=(0,0,0),segments=48):
    verts=[];uv=[]
    for j,(y,rx,rz) in enumerate(levels):
        for i in range(segments):
            a=i*math.tau/segments
            ripple=1+folds*(.7*math.cos(14*a+.3*y)+.3*math.sin(23*a-.4*y))
            verts.append((center[0]+math.cos(a)*rx*ripple,center[1]+y,center[2]+math.sin(a)*rz*ripple));uv.append((i/segments,y*1.6))
    faces=[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,(j+1)*segments+i) for j in range(len(levels)-1) for i in range(segments)]
    faces += [tuple(reversed(range(segments))),tuple((len(levels)-1)*segments+i for i in range(segments))]
    return mesh(name,verts,[tuple(reversed(face)) for face in faces],parent,shade,uvs=uv)

def stroke(parent,points,shade,radius=.0015,name='thread',kind='silk',sides=5):
    points=[Vector(p) for p in points];verts=[];uv=[]
    for j,p in enumerate(points):
        tangent=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
        u=tangent.cross(Vector((0,0,1)))
        if u.length<.01:u=tangent.cross(Vector((1,0,0)))
        u.normalize();v=tangent.cross(u).normalized()
        taper=.7+.3*math.sin(math.pi*j/max(1,len(points)-1))
        for i in range(sides):
            a=math.tau*i/sides;verts.append(p+(u*math.cos(a)+v*math.sin(a))*radius*taper);uv.append((i/sides,j/len(points)))
    faces=[(j*sides+i,j*sides+(i+1)%sides,(j+1)*sides+(i+1)%sides,(j+1)*sides+i) for j in range(len(points)-1) for i in range(sides)]
    return mesh(name,verts,faces,parent,shade,kind,uv)

def cloth_band(parent,points,width,shade,name):
    """Flat sewn fabric band, with width in the garment surface."""
    points=[Vector(p) for p in points];verts=[];uv=[]
    for i,p in enumerate(points):
        tangent=(points[min(i+1,len(points)-1)]-points[max(i-1,0)]).normalized()
        across=Vector((-tangent.y,tangent.x,0)).normalized()*width*.5
        for sign in [-1,1]:verts.append(p+across*sign);uv.append(((sign+1)*.5,i/max(1,len(points)-1)))
    obj=mesh(name,verts,[(i*2,i*2+1,i*2+3,i*2+2) for i in range(len(points)-1)],parent,shade,uvs=uv)
    solid=obj.modifiers.new('Folded fabric edge','SOLIDIFY');solid.thickness=.0012
    bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=solid.name)
    return obj

def box(parent,pos,scale,shade,name='prop',kind='silk'):
    bpy.ops.mesh.primitive_cube_add(size=1);obj=bpy.context.object;obj.location=pos;obj.scale=scale
    bevel=obj.modifiers.new('Finished edges','BEVEL');bevel.width=.08;bevel.segments=2
    bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=bevel.name)
    return finish(obj,parent,shade,name,kind)

def flower(parent,x,y,z,shade,size=.013,high=True):
    for i in range(5):
        a=math.tau*i/5
        leaf=ellipsoid(parent,(x+math.sin(a)*size,y+math.cos(a)*size,z),(size*.48,size*.75,.0015),shade,'silk petal',12 if high else 8,6 if high else 4)
        leaf.rotation_euler.z=-a
    ellipsoid(parent,(x,y,z+.002),(.003,.003,.002),'#C1A36C','flower heart',10,6,'gold')

def strand(parent,knots,shade,high,kind='hair',name='combed locks',flat=.75,streaks=0):
    """Sweep tapered oval fibres along a cubic curve, parallel transporting its frame."""
    samples=3 if kind=='ink' else 6 if high else 3
    sides=5 if kind=='ink' else 11 if high else 7
    pts=[];radii=[]
    for j in range(len(knots)-1):
        a,b,c,d=[Vector(knots[max(0,min(len(knots)-1,k))]) for k in [j-1,j,j+1,j+2]]
        for i in range(samples+(j==len(knots)-2)):
            t=i/samples
            p=.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)
            pts.append(Vector(p[:3]));radii.append(max(.00008,p.w))
    # Round each substantial termination back into the chignon. An open
    # last ring reads as a hollow cut pipe from behind at inspection scale.
    if kind=='hair':
        for first in [True,False]:
            i=0 if first else -1
            j=1 if first else -2
            if radii[i]<.003:continue
            tangent=(pts[i]-pts[j]).normalized()
            start,radius=pts[i],radii[i]
            for f,r in [(.44,.74),(.67,.22)]:
                if first:
                    pts.insert(0,start+tangent*radius*f);radii.insert(0,radius*r)
                else:
                    pts.append(start+tangent*radius*f);radii.append(radius*r)
    verts=[];cols=[]
    n=Vector((0,0,1))
    for i,p in enumerate(pts):
        t=(pts[min(len(pts)-1,i+1)]-pts[max(0,i-1)]).normalized()
        b=t.cross(n)
        if b.length<.001:b=t.cross(Vector((1,0,0)))
        b.normalize();n=b.cross(t).normalized()
        for k in range(sides):
            a=math.tau*k/sides
            r=radii[i]*(1+.044*math.sin(a*4+(.42*i/len(pts) if kind=='hair' else 0)))
            verts.append(p+(n*math.cos(a)*flat+b*math.sin(a))*r)
            cols.append((.62+.38*math.cos(a)**2+.31*math.sin(3*a+.25)+.46*math.sin(i*math.pi/len(pts))**6) if kind=='hair' else 1.)
    faces=[(j*sides+i,j*sides+(i+1)%sides,(j+1)*sides+(i+1)%sides,(j+1)*sides+i) for j in range(len(pts)-1) for i in range(sides)]
    faces.extend([tuple(reversed(range(sides))),tuple(range(len(verts)-sides,len(verts)))])
    # Follow selected facets of the actual oval brushstroke. Parallel
    # transport keeps the curved silk-like lights flush with the swept lock
    # as it winds behind the ear, rather than drawing across the forehead.
    for j in range(streaks):
        stripe=[0,-1,1,-2,2,-3][j]%sides
        phase=1.71*j+3*pts[0].y+19*pts[1].z
        for i,p in enumerate(pts):
            f=i/(len(pts)-1)
            a=verts[i*sides+stripe]; b=verts[i*sides+(stripe+1)%sides]
            up=((a+b)*.5-p).normalized()
            fade=math.sin(math.pi*f)**.6
            centre=.46+.19*math.cos(phase+f*5.2)
            radius=min(.146,.00062/max(.0008,(a-b).length))*(.69+.31*math.cos(f*6+phase))
            for side in (-1,1):
                verts.append(a.lerp(b,centre+side*radius*fade)+up*(.00007+.00031*fade))
                cols.append(1.02+(1.46+.96*math.sin(phase+f*6.4))*fade)
            if i:
                k=len(verts)
                faces.append((k-4,k-3,k-1,k-2))
    obj=mesh(name,verts,faces,parent,shade,kind)
    base=color(shade);attr=obj.data.color_attributes['Color']
    for loop in obj.data.loops:
        attr.data[loop.index].color=tuple(min(1,v*cols[loop.vertex_index]) for v in base[:3])+(1,)
    return obj

def head_hair(head,c,high,face):
    """Sculpted centre part, temple waves, folded chignons and enamel ornaments."""
    bvh=BVHTree.FromPolygons([v.co for v in face.data.vertices],[list(f.vertices) for f in face.data.polygons])
    origin=Vector((0,.030,-.005))
    shade=c['hair'];gold=c['trim'];style=c['hairStyle']
    young=style in ('paired-low-buns','ribbon','twin','loops')
    male=c['anatomy']['gender']>.5
    fringe=c.get('fringe')
    capped=style in ('chamberlain','ritual','royal','schoolmaster')
    def cap(t,phi):
        front=smooth((math.sin(phi)+.08)/1.08);back=smooth((-math.sin(phi)-.05)/.95)
        theta=.01+t*(1.38+1.11*back-.48*front+.064*front*math.cos(4*(phi-math.pi/2)))
        direction=Vector((math.sin(theta)*math.cos(phi),math.cos(theta),math.sin(theta)*math.sin(phi)))
        hit=bvh.ray_cast(origin,direction,.45)
        offset=.005+.008*(1-t*t)+.0013*math.sin(phi*14+theta*4)**2
        if style in ('nun','wrap','attendant'):offset=.002
        if style=='cropped':offset=.0025+.006*(1-t*t)
        return (hit[0] if hit[0] is not None else origin+direction*.1)+direction*offset
    segments=72 if high else 40;rings=20 if high else 12
    vertices=[cap(j/rings,math.tau*i/segments) for j in range(rings+1) for i in range(segments)]
    cap_shade=('#595969' if style=='nun' else c['skirt']) if style in ('nun','wrap','attendant') else shade
    mesh('gathered crown',vertices,[(j*segments+i,j*segments+(i+1)%segments,(j+1)*segments+(i+1)%segments,(j+1)*segments+i) for j in range(rings) for i in range(segments)],head,cap_shade,'hair')
    # Narrow light-catching fibres follow the fitted cap, with a changing
    # azimuth as they turn in toward the dressing point at the crown.
    if not capped and style not in ('wrap','nun','attendant','kerchief','scholar','magistrate','court'):
        verts=[];quads=[];glints=[]
        plies=68 if high else 34
        intervals=16 if high else 10
        for i in range(plies):
            phase=math.tau*(i+.25*math.sin(i*1.32)+.11*math.cos(4.1*i))/plies
            start=.085+.17*math.sin(i*2.42)**2
            for j in range(intervals+1):
                s=j/intervals
                t=start+(.981-start)*s
                phi=phase+(.39*math.sin(phase-math.pi/2)+.097*math.sin(3*phase))*(1-s)+.052*math.sin(s*4+i*.66)
                p=cap(t,phi)
                across=cap(t,phi+.012)-cap(t,phi-.012)
                direction=(p-origin).normalized()
                for side in [-1,1]:
                    r=(.00029+.00047*math.sin(i*1.31)**2)*math.sin(s*math.pi)**.54
                    verts.append(p+direction*(.00042 if high else .00065)+side*r*across.normalized())
                    glints.append((.29+.31*math.sin(i*2.72)**2)*math.sin(s*math.pi)**.86*(.81+.19*math.cos(s*7+i)))
                if j:
                    k=len(verts)
                    quads.append((k-4,k-3,k-1,k-2))
        obj=mesh('swept hair fibres',verts,quads,head,shade,'hair')
        streak='#D9D1C8' if style=='silver' and c['name']=='贾母' else '#61504D' if style=='matron' else '#493B40'
        attr=obj.data.color_attributes['Color']
        for loop in obj.data.loops:attr.data[loop.index].color=mix(color(shade),color(streak),glints[loop.vertex_index])
        # Separate, tapering sideburns sit directly on the facial boundary.
        for side in [-1,1]:
            for j in range(3):
                x=.046+j*.005
                knots=[]
                for i in range(6):
                    t=i/5
                    px=x+.013*math.sin(t*1.94)+.0006*j*t+.002*math.sin(5*t+side*.7+j*.8)
                    y=.094-(.035+.008*j+.003*math.cos(j*3+side*1.72))*t
                    hit=bvh.ray_cast(Vector((side*px,y,.24)),Vector((0,0,-1)),.34)[0]
                    if hit is not None:
                        knots.append((side*px,y,hit.z+.00051,.00011+.00148*(1-t)**1.33))
                if len(knots)>2:strand(head,knots,shade,False,'hair','temple edge',.52)
    def lock(side,knots,ink=shade,flat=.70):
        front=knots[0][2]>75 and max(k[3] for k in knots)>8
        streaks=(5 if high else 2) if front and ink==shade else 0
        return strand(head,[(side*x/1000,y/1000,z/1000,r/1000) for x,y,z,r in knots],ink,high,flat=flat,streaks=streaks)
    def jewel(x,y,z,r,tint,material='jade'):
        return ellipsoid(head,(x*.001,y*.001,z*.001),(r*.001,r*.00112,r*.001),tint,'enamel pearl',12 if high else 8,8 if high else 5,material)
    def twig(side,x,y,z,count,tint):
        for i in range(count):
            px=x+i*8;py=y+9*math.sin(i*1.8)
            flower(head,side*px*.001,py*.001,(z+i*2)*.001,tint,(.010 if i==0 else .006),high)
            jewel(side*(px+5),py+8,z+2*i,2.6,'#F9E8CB')
    def pendant(side,x,y,z,length):
        stroke(head,[(side*x*.001,y*.001,z*.001),(side*(x+.6)*.001,(y-length)*.001,z*.001)],gold,.00075,'hanging chain','gold',5)
        for t in [.3,.74,1]:jewel(side*x,y-t*length,z,1.8 if t<1 else 3.9,'#EBD6AF' if t<1 else c.get('stone','#91C9BD'))
    for side in [-1,1]:
        if style in ('matron','silver','kerchief'):
            lock(side,[(51,79,61,9),(71,66,46,16),(76,39,21,12),(70,12,28,1)])
            lock(side,[(77,59,0,6),(73,23,-28,13),(35,0,-70,17),(0,30,-84,14)])
            if style!='kerchief':pendant(side,76,8,9,34)
        elif style in ('nun','wrap','attendant'):
            lock(side,[(58,90,58,16),(75,49,38,12),(70,17,29,2)],cap_shade)
        elif style=='cropped':
            # The short hair already present before the change in ch. 63.
            # Keep the temples close cropped and the ears asymmetrically dressed.
            lock(side,[(2,115,91,3),(27,113,89,9),(55,98,74,9),(71,74,45,7),(74,50,21,2)])
            for i in range(4):
                lock(side,[(49+i*5,101,68-i*9,1),(65+i*3,79,53-i*11,5),
                           (72+i*2,57,40-i*10,4),(70+i*2,46-i*4,31-i*8,.1)])
            if side==-1:
                jewel(-76,8,11,3,'#DDE6CD')
            else:
                stroke(head,[(.076,.009,.010),(.078,-.011,.014)],gold,.0016,'gold ear hook','gold',5)
                jewel(78,-11,14,9,'#BC3136')
                jewel(78,-20,14,3,'#DCAE54')
        elif capped or style in ('court','scholar','magistrate'):
            lock(side,[(8,114,95,3),(36,106,89,13),(63,88,73,17),(78,69,44,14),(78,41,22,9),(71,17,23,2)])
        elif male:
            lock(side,[(-6,110,94,5),(30,109,92,18),(65,92,61,16),(77,60,25,12),(72,49,-7,8),(66,74,-51,2)])
            lock(side,[(0,107,97,2),(25,119,96,11),(60,116,63,13),(70,102,16,8),(58,98,-32,1)])
            lock(side,[(0,111,97,1),(47,98,80,4),(70,73,47,6),(76,52,22,4),(66,11,23,.3)])
            lock(side,[(68,82,49,1),(75,62,28,6),(77,41,12,8),(72,20,22,.1)])
        elif fringe in ('side','sweep','curl','willow','bloom','fringe','wings','calm'):
            lock(side,[(-1,112,96,8),(36,120,90,18),(66,96,62,19),(78,58,21,14),(70,26,-19,17),(42,19,-69,13)])
            lock(side,[(3,110,93,1),(40,101,91,10),(65,87,67,11),(73,57,47,8),(68,17,31,.15)])
            lock(side,[(57,62,23,3),(74,54,5,12),(67,11,-21,15),(33,-4,-63,14),(0,40,-86,8)])
            if fringe in ('curl','bloom','calm'):
                lock(side,[(4,106,91,5),(32,138,80,23),(65,128,51,24),(78,76,11,14),(58,43,-51,4)])
            if fringe=='wings':
                lock(side,[(0,121,90,1),(36,117,103,13),(70,96,77,14),(89,91,32,15),(83,113,-20,13),(40,116,-44,6)])
            if fringe in ('willow','side'):
                lock(side,[(61,78,65,2),(74,45,46,5),(71,10,41,3),(77,-24,31,1),(73,-49,29,.1)])
            if c['name']!='巧姐':pendant(side,76,8,9,22 if young else 35)
        else:
            lock(side,[(-1,108,90,5),(30,115,89,21),(64,94,63,24),(77,60,29,17),(78,43,-12,15),(57,42,-63,10),(25,79,-92,5)])
            lock(side,[(0,108,93,2),(24,100,97,12),(52,87,81,14),(72,70,53,13),(78,46,22,8),(76,40,-6,3)])
            lock(side,[(0,109,91,3),(22,130,80,15),(54,130,56,16),(71,102,17,16),(65,80,-47,11),(30,95,-91,7)])
            lock(side,[(1,101,94,1),(42,94,91,4),(69,87,59,6),(83,70,17,4),(75,24,-6,.4)])
            lock(side,[(49,87,80,2),(69,64,60,10),(73,34,46,7),(71,12,30,3),(65,-7,29,.1)])
            lock(side,[(64,68,49,1),(75,49,38,4),(70,14,41,2),(75,-19,38,.2)])
            lock(side,[(76,40,-15,5),(70,7,-22,15),(50,-7,-52,17),(18,7,-74,13),(0,38,-83,6)])
            lock(side,[(0,95,-86,5),(48,88,-75,18),(72,54,-43,13),(68,0,-27,12),(47,-15,-44,5)])
            if young:
                lock(side,[(side*6,114,97,1),(15,100,102,5),(36,93,99,4),(60,82,74,2),(68,63,62,.1)])
                lock(side,[(71,42,32,3),(71,15,39,3),(72,-18,40,2),(65,-53,41,.1)])
            if style not in ('nun','wrap') and c['name']!='巧姐':
                pendant(side,76,8,9,31 if young else 42)
    # A few finer curved hairs taper onto the actual brow, rather than
    # drawing the same symmetrical point at both temples.
    if c['name'] in ('林黛玉','贾宝玉','薛宝钗','王熙凤') and not fringe:
        for side in (-1,1):
            fine=[]
            for i in range(7):
                t=i/6
                x=(.022+.037*t+.0019*math.sin(t*5+side))*side
                y=.102-(.028+.006*side)*t**1.55+.0017*math.cos(t*5+side)
                hit=bvh.ray_cast(Vector((x,y,.24)),Vector((0,0,-1)),.34)[0]
                if hit is not None:
                    fine.append((x,y,hit.z+.00068,.00012+.0021*(1-t)**1.21))
            if len(fine)>2:strand(head,fine,shade,False,'hair','temple wisp',.45)
    if fringe in ('fringe','bloom'):
        for i in range(-4,5):
            x=i*11
            y=(81 if fringe=='fringe' else 86)+math.sin(i*.8)*5-abs(i)*.6
            z=101-abs(i)*2
            lock(1,[(x*.45,148,56,4),(x*.86,119,94-abs(i)*2,10),(x+6,101,104-abs(i)*2,12),(x+3,y+7,z,9),(x-8,y,z,.15)])
    elif fringe in ('side','sweep','willow','curl'):
        sign=-1 if fringe in ('side','willow') else 1
        depth={'side':0,'sweep':5,'willow':-6,'curl':-3}[fringe]
        lock(sign,[(-53,111,75,1),(-20,108,100,9),(15,101+depth,105,12),(56,103+depth,83,11),(79,80,46,6),(83,60,17,.1)])
        lock(sign,[(-37,109,88,1),(-23,98+depth,105,4),(4,90+depth,110,4),(26,88+depth,106,2),(59,95,88,.1)])
        if fringe in ('curl','willow'):
            lock(sign,[(-33,101,97,1),(-38,91,100,5),(-32,84,105,4),(-24,79,102,.25)])
    elif young:
        lock(1,[(-8,116,97,.15),(3,104,103,2.7),(18,97,108,2.5),(35,93,105,1.3),(49,83,99,.08)])
        lock(1,[(-11,107,94,.05),(-34,91,100,1.9),(-57,84,85,1.3),(-69,67,66,.05)])
    if c.get('period') in ('daiyu-winter','xiangyun-winter'):
        winter_cap(head,c['period']=='daiyu-winter')
        return
    if male:
        if style=='plain-tie':
            # The ch. 65 journey and vows take place in plain clothes. Keep
            # the wrap around the knot, leaving the temples and crown visible.
            lock(1,[(-3,130,-31,16),(-31,155,-45,31),(-12,182,-18,28),
                    (17,183,-14,29),(23,151,-27,21),(-3,136,-37,9)],flat=.95)
            for side in [-1,1]:
                lock(side,[(2,100,99,1),(49,103,87,6),(74,113,41,7),(49,146,-11,6),(14,158,-41,3)])
                lock(side,[(0,151,23,9),(27,160,16,13),(51,163,-15,13),(44,158,-50,10),(3,147,-78,8)],c['band'],.58)
                lock(side,[(2,145,29,1),(31,149,19,2),(50,157,-16,2),(44,151,-58,.4)],c['lining'],.44)
                lock(side,[(12,151,-60,8),(27,139,-74,13),(36,83,-103,14),
                           (29,9,-95,12),(23,-53,-91,5)],c['band'],.29)
        elif style=='tuft':
            # A child's soft knot with a central wisp and two tied ends.
            lock(1,[(-19,139,-15,11),(-25,163,-23,23),(5,175,-17,21),(19,149,1,8)],flat=1.)
            for side in [-1,1]:
                lock(side,[(0,152,12,3),(21,156,7,6),(30,155,-22,6),(18,146,-51,2)],c['band'])
                lock(side,[(2,108,93,1),(17,107,99,5),(27,97,101,4),(32,81,96,.1)])
            lock(1,[(23,156,-7,4),(50,169,1,8),(56,155,2,7),(31,149,-2,5),(72,134,-19,1)],c['band'],.38)
            lock(-1,[(-17,120,80,2),(-5,110,96,8),(9,94,107,6),(4,75,105,.2)])
        elif style in ('boy-crown','jade-crown'):
            boy=style=='boy-crown'
            cloth=c['skirt'] if boy else c['band']
            lock(1,[(0,132,-30,15),(-21,161,-23,27),(9,171,-7,20),(18,157,-9,9)],flat=1.)
            loft(head,[(.147,.041,.040),(.153,.045,.043),(.173,.041,.036),(.184,.03,.03)],cloth,
                 'bound hair crown',center=(0,0,-.013),segments=24)
            for y,r in ((.153,.046),(.177,.04)):
                stroke(head,[(r*math.cos(a*.2),y,-.013+(r-.002)*math.sin(a*.2)) for a in range(33)],
                       gold,.0017,'brocade trim','gold',5)
            jewel(0,166,29,6,c['trim'] if boy else '#DDE0C0')
            if not boy:
                stroke(head,[(-.085,.165,-.01),(.081,.168,-.01)],'#B7D9C8',.003,'jade hair pin','jade',7)
                jewel(-85,165,-10,6,'#C8DCC6')
                for side in [-1,1]:
                    lock(side,[(21,158,-21,4),(41,117,-61,8),(60,60,-75,7),(51,-22,-84,5),(60,-61,-95,1)],cloth,.32)
            else:
                lock(-1,[(-42,116,76,2),(-15,101,101,4),(15,96,109,4),(36,87,100,.15)])
        elif capped:
            # Silhouettes carry rank at a distance. A turned-back pair of
            # tabs, a fluted crown, a winged cap and a folded linen scholar's cap.
            rise={'chamberlain':.187,'ritual':.22,'royal':.194,'schoolmaster':.192}[style]
            cloth=c['skirt']
            crown=loft(head,[(.091,.09,.111),(.106,.098,.121),(.136,.094,.109),
                             (rise-.009,.077,.076),(rise,.068,.068)],cloth,'dress cap',segments=36)
            for v in crown.data.vertices:
                f=smooth((v.co.y-.134)/(rise-.134))
                if style=='schoolmaster':
                    v.co.y+=f*.022*math.cos(math.atan2(v.co.z,v.co.x)*2)
                    v.co.x+=f*.012
                elif style=='chamberlain':v.co.z-=f*.036
                elif style=='ritual':v.co.x*=1-.25*f
            trim=gold if style in ('ritual','royal') else c['band']
            for y in (.102,.115):
                stroke(head,[(.098*math.cos(i*.1),y,.121*math.sin(i*.1)) for i in range(64)],
                       trim,.0023,'cap binding','silk',5)
            if style in ('royal','ritual'):
                # Project each thread back onto the tapered crown so it cannot
                # disappear where the slope changes below the top.
                cap_surface=BVHTree.FromPolygons([v.co for v in crown.data.vertices],[list(p.vertices) for p in crown.data.polygons])
                def gild(x_at):
                    line=[]
                    for j in range(24):
                        t=j/23
                        y=.115+(rise-.116)*t
                        p=cap_surface.ray_cast(Vector((x_at(t),y,.2)),Vector((0,0,-1)),.2)[0]
                        line.append(p+Vector((0,0,.001)))
                    stroke(head,line,gold,.0018,'woven gold ridge','gold',5)
            if style=='ritual':
                for i in [-2,-1,0,1,2]:
                    gild(lambda t:i*(.017-.004*t))
            for side in [-1,1]:
                if style=='chamberlain':
                    lock(side,[(68,109,-65,11),(92,123,-92,18),(83,174,-119,20),
                               (53,195,-119,14),(31,189,-103,6)],cloth,.52)
                    lock(side,[(74,113,-60,2),(99,137,-98,4),(82,178,-114,4),(40,195,-105,.6)],'#514356')
                elif style=='royal':
                    lock(side,[(53,142,-53,9),(94,138,-81,17),(142,143,-97,18),
                               (167,146,-111,14),(177,145,-119,2)],cloth,.52)
                    lock(side,[(70,146,-54,1),(104,146,-73,2),(143,151,-85,2),(170,151,-108,.5)],gold)
                    gild(lambda t:side*.023*math.sin(t*math.pi))
                elif style=='schoolmaster':
                    lock(side,[(4,109,121,3),(38,126,115,7),(78,151,65,9),(82,120,-46,12),
                               (44,66,-92,9),(49,-48,-99,4)],c['band'],.49)
            if style!='schoolmaster':
                jewel(0,114,121,8,trim)
                jewel(0,115,127,5,'#93C5AB' if style=='royal' else '#BFB08A')
        elif style=='prince':
            # White winged cap. The silver plumes and kingfisher beads
            # are an interpretation of ch. 15 rather than an extant object.
            loft(head,[(.091,.089,.107),(.101,.098,.119),(.118,.097,.118),(.133,.089,.107),
                       (.155,.081,.092),(.186,.056,.053),(.196,.028,.033)],'#DEE0E6','white court cap',segments=36)
            for y,r,d in ((.104,.099,.120),(.121,.096,.116)):
                stroke(head,[(r*math.sin(a*math.tau/44),y,d*math.cos(a*math.tau/44)) for a in range(45)],'#788A9E',.002,'silver binding','gold',5)
            for side in [-1,1]:
                for j in range(3):
                    lock(side,[(72,119+j*7,-20,3),(101,127+j*8,-32,10),(134-j*7,126+j*11,-52,8),
                               (159-j*11,154+j*12,-64,4),(163-j*13,169+j*12,-67,.5)],'#A3B2C4' if j==1 else '#E8EDFA',.45)
                lock(side,[(1,119,117,3),(22,142,104,6),(34,167,73,5),(22,183,50,5),(2,204,24,.7)],'#98A9BE')
                lock(side,[(0,191,-4,4),(18,212,-1,9),(11,224,8,5),(3,236,14,.1)],'#D7DAE0')
                lock(side,[(29,115,-91,5),(55,73,-85,11),(54,-25,-89,10),(33,-116,-114,4)],'#C2CFD8',.32)
            jewel(0,117,118,11,'#BED0DE')
            jewel(0,118,125,8,'#6CADA3')
            jewel(0,196,27,9,'#B1D5CD')
        elif style in ('physician','failed'):
            wise=style=='physician'
            cloth='#48545A' if wise else '#50383A'
            crown=loft(head,[(.094,.084,.105),(.110,.096,.118),(.126,.098,.117),(.157,.088,.088),
                       (.185,.077,.063),(.192,.053,.057)],cloth,'soft headkerchief',segments=32)
            for v in crown.data.vertices:
                v.co.y+=.012*math.cos(2*math.atan2(v.co.x,v.co.z))*smooth((v.co.y-.13)/.06)
                v.co.x+=(-.008 if wise else .030)*smooth((v.co.y-.12)/.07)
            for side in [-1,1]:
                lock(side,[(0,106,119,6),(43,113,108,9),(88,124,51,12),(90,128,-41,14),(35,106,-95,6)],c['band'])
                lock(side,[(0,112,-97,6),(34,88,-93,16),(51,25,-83,17),(43,-64,-90,10),(43,-125,-114,7)],cloth,.37)
            if wise:
                lock(1,[(-82,142,52,2),(-57,162,78,5),(-9,176,74,5),(45,162,72,4),(79,135,62,1)],'#687B81')
                jewel(0,110,120,6,'#ABBAA0')
            else:
                lock(1,[(64,132,81,1),(89,123,36,9),(104,120,29,14),(119,96,11,5)],'#654143')
        elif style=='tough':
            for side in [-1,1]:
                lock(side,[(0,87,113,9),(44,89,100,13),(78,84,64,16),(90,75,-8,16),(72,68,-68,14),(0,65,-94,6)],'#4E3324')
                lock(side,[(0,92,118,2),(44,94,108,3),(72,92,79,5),(93,78,3,5),(81,74,-45,3)],'#946440')
                lock(side,[(47,124,79,3),(52,102,99,10),(39,83,112,8),(23,64,109,.2)])
            lock(1,[(-47,87,87,4),(-21,117,108,15),(-48,151,81,16),(-9,164,42,11),(22,163,-31,5)])
            lock(1,[(-12,118,-45,22),(28,157,-65,37),(-4,173,-53,31),(-43,132,-32,24),(-12,111,-44,6)])
            for i in range(3):
                lock(1,[(0,60,-92,10),(56,47+i*14,-84,18),(95,16+i*17,-77,8),(116,-26+i*26,-96,1)],'#654532')
        elif style in ('performer','schoolboy'):
            for side in [-1,1]:
                lock(side,[(0,100,96,5),(28,114,95,11),(64,106,76,13),(76,109,-7,17),(34,131,-66,9)])
            if style=='schoolboy':
                lock(1,[(-12,145,-19,9),(-21,173,-26,21),(1,176,-15,19),(18,157,-12,9),(7,142,-11,2)],flat=1.)
                for side in [-1,1]:
                    lock(side,[(0,152,8,3),(19,157,3,5),(27,157,-13,6),(20,151,-40,4),(5,135,-65,2)],c['robe'])
                    lock(side,[(4,107,100,.5),(27,94,112,4),(36,90,108,2),(46,83,97,.2)])
            else:
                lock(-1,[(-15,135,-25,6),(-36,154,-34,16),(-11,189,-8,17),(23,168,-4,19),(26,132,-31,12),(8,121,-58,3)])
                for side in [-1,1]:
                    lock(side,[(3,97,107,2),(23,101,105,7),(63,93,81,8),(86,83,26,5),(76,96,-48,4)],'#B85566')
                    lock(side,[(7,91,106,.3),(39,89,100,4),(64,66,76,4),(69,20,48,.4)])
                    lock(side,[(6,166,-34,3),(41,163,-39,9),(46,138,-71,8),(27,61,-96,4),(19,-16,-92,2)],'#C07793')
                jewel(0,99,109,6,'#E3C59D')
        elif style=='dao':
            lock(1,[(7,132,-26,7),(-32,161,-20,26),(-24,191,-23,24),(16,196,-24,26),(33,157,-25,19),(11,132,-33,5)],flat=1.)
            for side in [-1,1]:
                lock(side,[(17,114,92,2),(48,117,84,13),(79,102,35,14),(67,108,-53,16),(23,142,-68,5)])
                lock(side,[(40,112,82,.3),(73,101,56,2),(82,74,17,4),(78,24,20,2),(74,-11,26,.2)],'#C7BFAE')
                lock(side,[(59,77,-39,6),(68,44,-65,15),(53,-12,-77,18),(54,-114,-112,13),(39,-168,-131,.2)],'#756B5D')
            stroke(head,[(-.091,.153,-.018),(.086,.185,-.017)],'#7B583B',.0032,'plain wood hairpin','silk',7)
            jewel(-91,153,-18,5,'#A58760')
        elif style=='house':
            lock(1,[(-39,109,87,.3),(-23,99,103,3),(4,96,109,4),(38,103,95,5),(61,117,49,.1)])
            lock(-1,[(18,106,101,.1),(26,96,103,4),(20,89,104,2),(14,85,104,.1)])
            for side in [-1,1]:
                for j in range(3):
                    xx=27+j*19
                    lock(side,[(xx,99-j*4,94-j*10,2),(xx+8,125-j*7,83-j*8,5),(xx+5,151-j*5,26,6),(xx*.58,162-j*3,-17,5),(6,151,-69,3)])
                    lock(side,[(xx+6,113-j*4,94-j*10,1),(xx+11,136-j*7,74-j*8,1.8),(xx+5,157-j*5,25,1),(8,155,-59,.3)],'#CA473D')
                lock(side,[(56,110,56,3),(78,92,31,8),(84,82,-26,9),(55,118,-68,14),(10,141,-66,8)])
                lock(side,[(20,139,-43,4),(28,161,-58,10),(6,162,-67,9),(-12,149,-62,3)],'#D74944')
            for j in range(3):
                strand(head,[(.011*math.sin(i*1.16+j*math.tau/3),.157-i*.013,-.065-.045*(1-math.exp(-i*.32))-.00008*i*i+.011*math.cos(i*1.16+j*math.tau/3),.011-.00014*i) for i in range(26)],'#26232B' if j!=0 else '#372936',False,'hair','braid',.87)
            for i,y in enumerate([.122,.043,-.034,-.116]):
                z=[-.106,-.130,-.139,-.160][i]
                jewel(0,y*1000,z*1000,9,'#F7D9A0')
            lock(1,[(0,-158,-158,10),(0,-171,-158,8),(0,-185,-161,5)],'#D9B777')
        elif style in ('clerk','traveller','dealer','master','hermit','runner'):
            # Cloth caps are fitted to the skull. Their cut, depth, binding
            # and back ties distinguish the wearer's role on a distant stage.
            tall,radius,base={'clerk':(.192,.069,.095),'traveller':(.200,.055,.111),
                              'dealer':(.179,.028,.113),'master':(.207,.053,.109),
                              'hermit':(.188,.066,.106),'runner':(.165,.052,.101)}[style]
            cloth={'dealer':'#442D2C','clerk':'#22252B','master':'#251E29','runner':'#4C4440','hermit':'#57575B','traveller':'#283238'}[style]
            if c['name']=='霍启':tall,radius,cloth=.182,.056,c['skirt']
            loft(head,[(base-.029,.076,.092),(base-.011,.091,.11),(base,.098,.118),(base+.013,.098,.118),(base+.030,.094,.112),(tall-.021,radius+.020,radius+.026),(tall,radius,radius+.005)],cloth,'fitted headcloth',segments=36)
            for i in range(2):
                stroke(head,[(.098*math.cos(a*math.tau/44),base+.003+.014*i,.118*math.sin(a*math.tau/44)) for a in range(45)],c['band'] if i==0 or style in ('runner','traveller','hermit') else gold,.0021,'braided hem','silk',5)
            for side in [-1,1]:
                lock(side,[(15,base*1000+4,112,3),(65,base*1000+12,89,8),(93,108,16,10),(83,84,-27,14),(42,65,-83,8),(0,61,-91,3)],cloth,.74)
                if style in ('traveller','hermit','runner'):
                    lock(side,[(0,86,-93,5),(29,82,-99,14),(48,51,-95,17),(43,-9,-85,16),(39,-72,-76,8)],cloth,.34)
                if style in ('master','dealer'):
                    lock(side,[(0,base*1000+12,118,1),(49,base*1000+11,103,8),(92,base*1000+5,40,9),(86,114,-52,8),(0,110,-111,2)],c['band'],.63)
            if style in ('dealer','master'):
                jewel(0,base*1000+12,119,10,gold)
                jewel(0,base*1000+12,126,7,'#95BBAC' if style=='master' else '#9D462D')
            if style=='dealer':
                jewel(0,180,0,6,'#B58555')
                for side in [-1,1]:
                    lock(side,[(1,179,17,.2),(33,171,45,2),(48,150,81,3),(54,135,96,2),(57,124,98,.2)],'#74443A')
            if style=='master':
                for side in [-1,1]:
                    lock(side,[(0,129,117,1),(52,133,104,5),(91,123,45,7),(79,118,-64,3)],gold)
                    for i in range(3):
                        a=.32*(i+1)
                        jewel(99*side*math.sin(a),121,119*math.cos(a),4,'#CBAC71')
            if style in ('traveller','hermit'):
                if style=='traveller':
                    loft(head,[(.160,.071,.080),(.188,.066,.067),(.199,.060,.063),(.206,.051,.049)],cloth,'peaked kerchief',center=(0,0,-.015),segments=28)
                    for i in range(2):
                        lock(-1,[(-84,112+i*6,58,2),(-58,129+i*6,94,5),(-12,148+i*6,109,6),(47,167+i*6,83,5),(74,161+i*6,39,1)],'#39474C',.69)
                else:
                    lock(1,[(-75,124,29,3),(-61,151,63,10),(-17,168,85,9),(34,162,82,8),(68,143,53,6),(84,121,22,2)],'#6D6964',.68)
            if style=='clerk':
                lock(-1,[(0,108,113,1),(41,118,108,6),(82,125,62,7),(94,130,11,5),(77,126,-34,1)],c['band'])
                lock(1,[(0,108,113,1),(41,118,108,6),(82,125,62,7),(94,130,11,5),(77,126,-34,1)],c['band'])
            if style=='runner':
                lock(1,[(76,87,-37,7),(102,88,-54,18),(112,66,-62,13),(103,23,-83,7)],c['band'])
        elif style in ('page','student','swordsman','brocade'):
            if style=='page':
                for side in [-1,1]:
                    lock(side,[(20,139,-29,8),(54,155,-36,20),(69,153,-18,22),(63,135,-7,12),(37,122,-14,3)],flat=1.)
                    lock(side,[(32,153,-39,2),(43,150,-11,8),(55,133,9,8),(68,113,7,2)],'#B76547')
                lock(1,[(-29,115,92,2),(-9,97,111,7),(12,90,105,6),(26,83,98,.1)])
            else:
                y=178 if style=='brocade' else 172 if style=='student' else 194
                lock(1,[(5,129,-47,14),(-27,y,-17,24),(-3,y+14,-14,28),(22,y,-15,22),(15,133,-32,13)],flat=1.)
                if style=='student':
                    loft(head,[(.143,.058,.061),(.154,.058,.061),(.168,.052,.055)],c['band'],'school ribbon',center=(0,0,-.016),segments=30)
                    for side in [-1,1]:
                        lock(side,[(34,150,-39,4),(33,153,12,7),(0,152,36,10),(-25,155,17,6)],c['band'])
                        lock(side,[(20,148,-7,4),(54,151,-22,9),(79,124,-35,6),(90,74,-49,.4)],c['robe'],.38)
                    lock(1,[(-34,118,91,2),(-18,102,107,8),(8,97,105,9),(35,99,87,4),(59,104,58,.2)])
                else:
                    loft(head,[(.149,.056,.058),(.158,.060,.059),(.175,.052,.053),(.181,.049,.050)],c['band'],'silk hair clasp',center=(0,0,-.016),segments=32)
                    stroke(head,[(-.084,.166,-.019),(.092,.168,-.017)],gold,.0024,'hair clasp','gold',6)
                    jewel(-84,166,-19,5,'#A6C8BB')
                    jewel(0,166,42,9,gold)
                    for side in [-1,1]:
                        lock(side,[(12,177,-39,2),(43,151,-76,7),(54,103,-85,8),(49,46,-93,6),(47,-10,-82,4),(57,-57,-66,.4)],c['trim'],.39)
                if style=='swordsman':
                    for side in [-1,1]:
                        lock(side,[(0,81,-90,5),(33,41,-97,14),(25,-13,-118,17),(13,-101,-140,12),(8,-202,-157,.3)])
                        lock(side,[(0,145,-62,5),(41,69,-94,9),(36,21,-98,9),(36,-92,-136,5),(17,-203,-157,.1)],'#382D32')
                    lock(1,[(-10,160,-33,7),(-26,137,-92,17),(2,87,-115,23),(13,-4,-112,29),(9,-104,-139,25),(16,-197,-153,5)],flat=.85)
                    lock(1,[(-2,158,-30,8),(14,138,-87,19),(-6,79,-119,22),(-21,-13,-106,22),(-11,-124,-143,16),(-15,-188,-147,.3)],'#352A32')
                    lock(-1,[(38,111,86,.2),(70,78,61,6),(76,40,47,5),(66,8,48,2),(70,-39,38,.1)])
        elif style=='merchant':
            lock(1,[(-32,140,-20,20),(-43,173,-12,33),(16,180,-20,34),(48,158,-16,29),(0,126,-34,19)],flat=1.)
            loft(head,[(.115,.093,.116),(.135,.09,.112),(.148,.087,.105)],c['band'],'merchant velvet band',segments=40)
            jewel(0,133,113,10,'#CFAC5E')
            for side in [-1,1]:
                jewel(side*44,130,99,4,'#E0BB77')
                lock(side,[(0,-15,110,1),(12,-15,109,3),(22,-19,102,3),(26,-20,98,.5)])
        elif c['name']=='贾宝玉':
            for side in [-1,1]:
                if c.get('period')=='baoyu-formal':
                    lock(side,[(0,97,115,6),(29,99,112,8),(59,96,88,6),(79,82,49,5),(88,79,3,3)],'#BF8842',.58)
                    lock(side,[(0,97,119,1),(24,97,116,2),(59,94,92,2),(80,83,50,.1)],'#F4D080')
                    for i in range(3):jewel(side*(18+i*18),98,118-i*i*6,3,'#EAC078')
                lock(side,[(1,108,103,4),(29,111,99,14),(59,107,70,18),(76,97,31,16),(80,94,-23,11),(45,146,-34,6)])
                lock(side,[(8,108,101,.2),(33,103,102,6),(61,93,78,10),(77,78,46,8),(78,47,21,.5)])
                lock(side,[(56,107,66,3),(77,117,17,11),(65,122,-54,21),(17,141,-75,18),(1,158,-36,4)])
                lock(side,[(66,55,19,1),(84,64,-3,8),(77,69,-42,11),(45,111,-79,18),(10,155,-49,12)])
                lock(side,[(0,31,-85,6),(34,51,-91,9),(50,91,-80,13),(25,130,-68,11),(7,142,-42,7)])
                lock(side,[(15,134,-36,2),(42,118,-78,5),(54,75,-93,7),(56,18,-83,6),(31,-23,-81,4),(28,-52,-68,.1)],c['lining'],.31)
            if c.get('period')=='baoyu-formal':jewel(0,97,117,7,'#E9CA77')
            lock(1,[(-54,105,67,.5),(-26,101,102,5),(8,97,111,7),(39,102,95,10),(63,111,65,7),(78,100,32,.1)])
            lock(1,[(-33,105,94,.2),(-12,94,109,3),(8,89,111,2),(26,92,105,.3)],'#302431')
            lock(-1,[(38,104,88,.15),(45,94,90,3),(43,86,92,2),(36,80,95,.1)])
            lock(1,[(0,144,-42,19),(-20,180,-19,20),(0,196,-17,23),(21,182,-18,21),(9,153,-4,12)],flat=1.09)
            loft(head,[(.157,.050,.055),(.163,.058,.057),(.176,.054,.054),(.190,.048,.049)],'#7A3138','gilt bound crown',center=(0,0,-.017),segments=32)
            for y,r in [(.163,.058),(.188,.049)]:
                stroke(head,[(r*math.cos(i*math.tau/36),y,-.017+r*math.sin(i*math.tau/36)) for i in range(37)],gold,.002,'gold fillet','gold',5)
            stroke(head,[(-.089,.175,-.022),(.088,.175,-.022)],gold,.0026,'jade-hilted pin','gold',7)
            jewel(-87,175,-22,6,'#9EC6AE')
            for side in [-1,1]:jewel(side*55,175,-22,4,'#F2CD72')
            for i in range(-3,4):
                a=i*.37
                jewel(56*math.sin(a),176,-17+56*math.cos(a),3.7 if i else 8,'#F1CD7E' if i else '#97BEAB')
            # Gilt bezels follow the curve of the narrow cap. The topknot
            # remains visible through the centre instead of a metallic dome.
            for i in range(-3,4):
                arc=[]
                for j in range(9):
                    t=j/8
                    a=.37*i+.161*math.sin(math.pi*2*t)
                    r=.057-.006*t
                    arc.append((r*math.sin(a),.165+.021*t,-.017+r*math.cos(a)))
                stroke(head,arc,gold,.00115,'braided gold filigree','gold',4)
            for side in [-1,1]:
                lock(side,[(68,105,56,.2),(79,85,39,3.3),(79,65,23,1.7),(76,52,22,.12)])
                lock(side,[(70,101,62,.1),(76,84,46,1.5),(74,72,39,.9),(76,60,30,.1)],'#3B2C31')
        elif style=='junior':
            lock(1,[(0,127,-35,12),(-6,162,-21,31),(19,175,-12,24),(26,132,-8,10)],flat=1.08)
            for sign in [-1,1]:
                lock(sign,[(0,143,26,11),(29,149,15,12),(32,144,-4,9),(4,145,-43,4)],c['robe'])
            lock(-1,[(0,127,79,5),(31,104,106,10),(46,86,95,7),(43,71,89,.1)])
        elif style=='apprentice':
            for side in [-1,1]:
                lock(side,[(0,113,103,9),(47,115,94,11),(84,102,37,10),(70,98,-45,9),(0,105,-92,6)],c['band'],.52)
            lock(1,[(-4,120,-41,20),(-35,151,-37,35),(9,164,-34,31),(34,131,-37,29),(17,109,-46,10)],flat=1.15)
            lock(1,[(59,109,-12,7),(91,116,-11,11),(106,101,-14,6),(119,70,-13,.1)],c['robe'])
        elif style not in ('court','scholar','magistrate'):
            lock(1,[(0,153,-40,16),(0,184,-24,35),(0,191,2,26),(0,161,12,12)],flat=.96)
            loft(head,[(.159,.044,.037),(.165,.049,.042),(.174,.045,.039),(.188,.042,.033)],'#623737','Ming silk crown',center=(0,0,-.012),segments=24)
            for y,r in [(.163,.049),(.185,.044)]:
                stroke(head,[(r*math.cos(i*.2),y,-.012+r*.88*math.sin(i*.2)) for i in range(33)],gold,.0017,'crown edge','gold',5)
            stroke(head,[(-.083,.178,-.012),(.079,.178,-.012)],gold,.0022,'guan fastening pin','gold',8)
            jewel(-82,178,-12,5,'#9EC6AE')
            jewel(0,176,27,7,'#C4DBB5')
            for side in [-1,1]:
                lock(side,[(11,171,-28,5),(37,136,-63,4),(58,77,-82,6),(55,21,-87,6),(46,-56,-80,.5)],c['lining'],.25)
        if style in ('court','scholar','magistrate'):
            cloth='#252333' if style=='court' else c['skirt']
            cap=loft(head,[(.103,.095,.117),(.109,.096,.116),(.121,.096,.114),(.131,.094,.111),
                      (.154,.09,.097),(.169,.085,.082),(.188,.078,.076),(.201,.068,.066),(.204,.055,.056)],
                      cloth,'bound cap',center=(0,0,.002),segments=32)
            ink=cap.data.color_attributes['Color']
            for v in cap.data.vertices:
                t=smooth((v.co.y-.124)/.083)
                bx=v.co.x;z=v.co.z
                v.co.z-=t*(.022 if style=='court' else .011)
                v.co.y+=.008*t*math.cos(26*bx)-.008*(1-t)*smooth(-z/.073)
                if style=='scholar':v.co.x*=1-.13*t
            for p in cap.data.polygons:
                row=p.index//32
                for i in p.loop_indices:
                    factor=.65 if row==1 else 1.41 if row in (0,2) else 1.0
                    ink.data[i].color=tuple(v*factor for v in color(cloth)[:3])+(1.,)
            cap.data.update()
            for side in [-1,1]:
                if style=='court':
                    lock(side,[(57,146,-39,13),(119,137,-64,16),(163,148,-71,10),(174,151,-75,1)],cloth,.38)
                    lock(side,[(91,138,-55,1.5),(122,131,-60,1.8),(154,140,-69,1),(169,148,-73,.1)],'#47424B',.58)
                    lock(side,[(61,103,83,.2),(77,85,58,3),(82,65,29,3.2),(80,36,19,.2)],'#39313A')
                    lock(side,[(71,90,67,.2),(78,77,49,1.1),(82,64,30,1.2),(79,43,24,.1)],'#7C6C68')
            if style=='magistrate':
                for side in [-1,1]:
                    lock(side,[(61,147,-29,9),(100,146,-44,9),(131,157,-66,15),(153,159,-65,9),(162,159,-67,.6)],cloth,.5)
            if style=='scholar':
                for y in [.118,.124]:
                    stroke(head,[(.096*math.cos(i*.1),y,.116*math.sin(i*.1)) for i in range(64)],gold,.0014,'scholar braid','gold',5)
            jewel(0,125,116,7,'#BCBB91')
        if c.get('beard') in ('fork','long','heavy','stache'):
            beard=c['beard']
            for side in [-1,1]:
                lock(side,[(1,-12,111,.2),(11,-13,111,4),(23,-18,104,5),(32,-31,96,2),(36,-40,92,.1)])
                if beard!='stache':
                    length={'fork':120,'heavy':126,'long':152}[beard]
                    tint='#48352B' if c['name']=='包勇' else '#8D8277' if beard=='long' else '#694F46' if beard=='heavy' else '#3A2B2B'
                    lock(side,[(2,-43,92,4),(8,-68,87,12),(13,-84,90,8),(15,-length,86,.3)])
                    lock(side,[(1,-52,95,.5),(7,-78,97,4),(10,-length+4,87,.1)],tint)
                    if c['name']=='包勇':
                        lock(side,[(63,-4,37,2),(48,-42,56,11),(25,-70,84,12),(13,-126,90,9),(8,-170,84,.4)])
                        lock(side,[(2,-51,90,6),(9,-95,91,14),(8,-135,88,9),(3,-187,87,.2)],shade)
                    elif beard=='long':
                        lock(side,[(2,-52,90,6),(8,-78,90,11),(6,-132,90,9),(7,-175,88,.2)],'#878278')
                        lock(side,[(1,-59,95,3),(7,-94,103,4),(4,-135,101,3),(4,-171,91,.1)],'#ABA294')
                    if beard=='heavy':
                        lock(side,[(68,3,32,2),(55,-41,54,9),(33,-71,73,14),(8,-106,83,10),(6,-127,78,.3)])
        elif c.get('beard')=='thin':
            for side in [-1,1]:
                lock(side,[(0,-15,112,.2),(8,-12,113,2.3),(22,-18,105,2),(26,-19,106,.4)])
        elif c.get('beard')=='rough':
            for side in [-1,1]:
                lock(side,[(1,-9,111,.5),(13,-13,112,5),(26,-19,105,7),(36,-28,96,2)])
                lock(side,[(70,19,18,3),(63,-28,47,11),(51,-52,56,14),(26,-69,74,12),(7,-84,80,4)])
                for j in range(4):
                    lock(side,[(j*6,-52,82,5),(j*7,-72,86,9),(j*8,-85+j*2,73,5),(j*9,-101+j*4,73,.3)])
        elif c.get('beard'):
            for side in [-1,1]:
                lock(side,[(0,-14,110,.3),(10,-16,110,3.7),(20,-21,103,4.1),(27,-32,99,1.9),(32,-42,95,.14)])
                lock(side,[(5,-14,112,.1),(16,-18,108,1.1),(25,-27,103,1.3),(31,-36,100,.1)],'#47373A')
                lock(side,[(2,-53,93,6),(5,-73,91,9),(10,-94,84,8),(12,-124,72,.3)])
                lock(side,[(14,-60,85,5),(16,-80,85,6),(13,-105,74,4),(19,-119,68,.2)],'#3E3233')
                lock(side,[(4,-61,97,.4),(7,-75,99,1.4),(13,-99,89,1.2),(13,-116,79,.2)],'#6B5954')
    elif style in ('silver','kerchief','matron'):
        for side in [-1,1]:
            lock(side,[(0,109,92,3),(22,128,86,20),(63,102,58,23),(76,74,18,19),(75,31,-27,17),(43,19,-67,18)])
            lock(side,[(5,102,96,1),(37,103,93,11),(62,79,70,11),(75,54,39,8),(76,35,13,.1)])
        if style in ('silver','matron'):
            senior=c['name']=='贾母'
            if senior:
                ellipsoid(head,(0,.132,-.071),(.061,.046,.032),'#817E84','silver chignon',22,12,'hair')
                for side in [-1,1]:
                    lock(side,[(0,17,-81,11),(51,33,-75,15),(70,60,-56,19),(50,94,-80,15),(22,118,-96,9),(11,132,-92,3)],'#949199',.84)
                    lock(side,[(73,62,-32,4),(62,56,-76,11),(27,66,-97,14),(3,103,-105,12),(17,119,-91,7)])
                    lock(side,[(6,37,-94,.6),(47,43,-86,2),(66,68,-72,2),(43,97,-96,1),(21,115,-98,.2)],'#D2CFC8')
                    lock(side,[(12,8,-80,1),(41,7,-79,2),(67,32,-62,2),(77,57,-17,.2)],'#E2DCD4')
                lock(1,[(21,94,-92,1),(-8,80,-112,12),(-33,99,-105,14),(8,122,-110,15),(27,154,-88,8)],'#AAA6AC')
                lock(1,[(13,115,-96,4),(-3,120,-114,13),(-31,136,-112,18),(-13,151,-100,20),(22,144,-107,17),(34,110,-100,11),(16,99,-88,4)],'#A3A1A6',.92)
                lock(-1,[(3,135,-91,3),(-13,125,-122,10),(-1,105,-120,13),(31,99,-110,10),(33,84,-98,3)],'#969395',.85)
                for i in [-1,1]:
                    lock(i,[(76,74,20,2),(88,79,11,8),(83,86,-41,6),(56,99,-80,4),(39,115,-96,1)],c['band'],.66)
                # Two folded coils behind a level centre part. The fine
                # silver lengths turn into the bun from the temples.
                lock(1,[(-22,94,-60,6),(-48,132,-62,29),(-40,160,-50,22),(10,164,-44,24),(46,147,-56,23),(7,107,-69,12)],flat=1.1)
                lock(1,[(21,112,-68,18),(52,144,-55,24),(28,182,-27,21),(-7,183,-18,18),(-48,162,-32,14),(-36,129,-63,10)],'#8D8990',1.2)
                lock(-1,[(0,158,-37,14),(36,177,-20,13),(14,194,-3,12),(-19,189,-9,12),(-35,163,-25,5)],'#BEBCC0',1.)
                stroke(head,[(-.102,.157,-.012),(.087,.146,-.015)],gold,.0021,'floral hairpin','gold',6)
                twig(-1,72,154,2,2,'#EBC9B5')
                pendant(-1,96,157,-10,41)
            elif style=='matron':
                # A flatter coiled chignon and a jewelled silk headband.
                lock(-1,[(-21,78,-69,14),(-36,115,-71,30),(0,153,-57,26),(39,141,-57,28),(40,99,-77,23),(7,68,-89,7)],flat=1.)
                lock(-1,[(-37,140,-59,9),(-8,168,-44,21),(24,168,-31,18),(52,132,-43,21),(46,85,-70,10)],'#45363A',.84)
                for side in [-1,1]:
                    lock(side,[(0,108,93,9),(33,137,78,20),(67,121,42,17),(79,98,-13,12),(33,85,-78,6)])
                    lock(side,[(14,127,92,.5),(35,141,86,1.1),(66,126,58,.9),(79,102,28,.1)],'#796360')
                stroke(head,[(-.085,.141,-.031),(.088,.126,-.035)],gold,.0024,'hairpin','gold',6)
                twig(1,78,127,-2,2,'#C79A57')
            else:
                lock(1,[(-20,93,-63,16),(-47,137,-43,24),(-11,165,-39,21),(37,158,-34,24),(46,122,-40,20),(0,86,-62,12)],flat=1.16)
                twig(1,78,120,29,2,'#F3CAAE')
            for side in [-1,1]:
                lock(side,[(8,118,97,1),(34,120,91,12),(64,110,70,15),(80,75,25,15),(69,44,-39,14),(22,75,-75,9)])
                lock(side,[(1,106,108,10),(30,101,109,12),(65,87,84,11),(87,79,33,11),(72,65,-32,9),(0,78,-84,5)],c['band'],.38)
                lock(side,[(0,102,112,.6),(31,97,113,.9),(66,83,89,.84),(88,75,38,.8),(74,61,-29,.18)],gold,.73)
                if senior:twig(side,78,101,63,2,gold)
                if style=='matron':jewel(side*64,86,90,3,'#F0C989')
                if senior:
                    for i in range(2):
                        lock(side,[(7,124+i*3,100,.5),(42,121+i*3,94,1.1),(66,105+i*3,79,1.1),(86,76+i*3,32,.1)],'#D3D1D3')
            jewel(0,106,113,9,gold)
            jewel(0,106,118,7,'#8EBFAE' if senior else '#78A695')
        else:
            # Gather a one-piece ochre kerchief over the full crown.
            # Its top edge sweeps across the grey part, dropping to the
            # nape. Pleats converge into a loose side knot behind the ear.
            points=[];faces=[];cols=[]
            levels=[0,.1,.23,.35,.46,.55,.63,.71,.79,.86,.88,.91,.96,.982,1]
            count=48
            for j,t in enumerate(levels):
                for k in range(count):
                    p=k*math.tau/count
                    x,z=math.sin(p),math.cos(p)
                    a=.01+t*(1.51-.61*z+.099*z*z+.085*x)
                    r=math.sin(a)
                    fold=(.0024*math.cos(11*p+1.7*t)+.0033*math.cos(5*p-.85*t))*r
                    points.append(Vector((x*r*(.103+fold),.052+math.cos(a)*(.131+fold),-.012+z*r*(.123+fold))))
                    cols.append(.88+.14*math.cos(11*p+1.7*t)+.12*math.cos(5*p-.85*t))
                    if j:
                        base=(j-1)*count
                        faces.append((base+k,base+k+count,base+(k+1)%count+count,base+(k+1)%count))
            kerchief=mesh('indigo edged kerchief',points,faces,head,'#806044','hair')
            ink=kerchief.data.color_attributes['Color']
            for p in kerchief.data.polygons:
                level=levels[p.index//count]
                tint=color('#C9AA80' if level in (.86,.982) else '#564C43' if level in (.88,.96) else '#745238')
                for i in p.loop_indices:
                    f=cols[kerchief.data.loops[i].vertex_index]
                    ink.data[i].color=tuple(v*f for v in tint[:3])+(1.,)
            for side in [-1,1]:
                lock(side,[(10,105,100,.2),(39,95,99,2),(74,76,59,1),(73,51,38,.1)],'#C4B5A2')
                lock(side,[(61,83,71,.1),(77,55,48,3),(80,28,23,2),(68,8,26,.1)],'#BCAD98')
                lock(side,[(44,138,89,2),(83,107,56,7),(95,53,-1,6),(76,25,-64,7),(29,-9,-101,6),(-2,-21,-114,2)],'#53493E')
            lock(1,[(69,58,-72,6),(95,59,-74,18),(89,28,-87,17),(75,43,-78,10)],'#71543A')
            for i in [-1,1]:
                lock(1,[(85,42,-74,6),(91,34,-97,11),(83+i*8,10,-109,13),(63+i*19,-18,-115,16),(46+i*21,-42,-102,4)],'#806448' if i==1 else '#594535',.4)
            lock(1,[(75,38,-71,5),(87,64,-93,14),(104,83,-101,10),(115,82,-90,.6)],'#8E7457')
    elif style=='immortal':
        for side in [-1,1]:
            lock(side,[(3,96,97,3),(42,103,96,13),(66,116,60,24),(39,169,32,19),(4,211,13,5)])
            lock(side,[(5,135,-21,7),(42,182,-25,31),(16,223,-30,24),(-16,237,-22,23),(-27,212,-32,14),(-14,180,-25,5)])
            lock(side,[(5,114,106,1),(51,131,78,7),(78,149,35,12),(94,169,16,4),(94,183,3,.4)],'#6FC0B5')
            lock(side,[(18,153,69,4),(45,165,43,8),(50,197,27,9),(35,222,22,.3)],'#A4D7C9')
            lock(side,[(45,105,-61,8),(66,61,-52,19),(55,-6,-83,17),(49,-98,-116,11),(44,-171,-122,.2)])
            lock(side,[(60,94,58,2),(71,59,41,6),(72,25,49,3),(67,-17,57,.1)])
            twig(side,59,139,69,2,'#F3D0C4')
            pendant(side,87,144,44,108)
            pendant(side,94,159,28,84)
        jewel(0,107,104,7,'#E3E6C5')
    elif style=='down':
        # Loose tresses at the mirror, before dressing the hair.
        for side in [-1,1]:
            lock(side,[(7,140,-43,7),(44,99,-74,26),(22,31,-99,32),(38,-56,-94,24),(24,-154,-129,9),(12,-268,-145,.1)])
            lock(side,[(41,110,-60,1),(62,65,-68,12),(76,-26,-79,11),(53,-108,-114,9),(69,-194,-133,7),(52,-251,-142,.2)],'#342532')
            lock(side,[(29,120,-55,8),(66,76,-56,32),(46,-12,-79,42),(54,-116,-107,32),(46,-216,-131,18),(28,-290,-147,.4)],flat=.64)
            lock(side,[(2,128,-40,12),(23,72,-92,31),(17,-23,-104,28),(23,-117,-119,28),(9,-225,-144,23),(21,-320,-163,2)],flat=.67)
            lock(side,[(73,80,23,2),(86,22,-14,10),(88,-42,-41,13),(94,-105,-53,9),(82,-176,-95,.2)])
    elif style in ('side-loop','loop-left','braid'):
        if style=='side-loop':
            lock(1,[(9,142,-43,17),(54,186,-32,15),(89,185,-36,14),(86,152,-41,15),(34,127,-54,10)],flat=1.1)
            lock(-1,[(31,115,-30,14),(67,129,-15,18),(88,105,-8,15),(64,77,-39,18),(38,77,-49,12)])
            twig(1,69,151,7,2,c['trim'])
            twig(-1,76,113,28,2,'#E98679')
        if style=='loop-left':
            lock(-1,[(9,119,-48,12),(68,136,-32,25),(90,110,-35,26),(63,75,-51,15),(38,79,-61,8)])
            twig(-1,78,122,19,2,c['robe'])
            lock(-1,[(72,116,4,1),(93,101,3,7),(97,61,-9,7),(89,15,-18,.2)],c['robe'])
        if style=='braid':
            for side in [-1,1]:
                for j in range(2):
                    knots=[(78+7*math.sin(i*1.65+j*math.pi),81-i*14,-38+6*math.cos(i*1.65+j*math.pi),10-i*.4) for i in range(13)]
                    lock(side,knots,shade if not j else '#3B3242')
                twig(side,76,78,-9,1,c['trim'])
                jewel(side*81,-74,-37,10,c['robe'])
    elif style=='flower-bun':
        # A fresh high coiffure and asymmetrical flower pins for ch. 65.
        # The text specifies a change of head dress but no formal regalia.
        lock(1,[(-22,109,-53,18),(-55,147,-59,32),(-38,190,-37,33),(8,193,-19,32),
                (42,159,-24,29),(25,123,-62,17)],flat=1.)
        lock(-1,[(-26,134,-65,9),(-48,174,-52,21),(-3,187,-3,24),(43,172,-28,21),
                 (51,123,-48,16),(23,88,-61,6)],flat=1.)
        for side in [-1,1]:
            lock(side,[(0,133,76,3),(44,134,69,15),(76,119,23,22),(71,76,-43,21),
                       (33,54,-83,17),(0,93,-89,8)])
            lock(side,[(0,144,74,2),(27,144,77,4),(59,138,58,4),(78,127,29,5),
                       (71,101,-28,.6)],'#B0383F',.45)
            lock(side,[(0,152,70,1),(40,151,69,2),(65,141,54,2),(81,123,28,2),(88,107,-13,.3)],gold)
            twig(side,66,126,53,3 if side==1 else 2,'#EEAA7B')
            twig(side,47,146,65,1,'#C0303C')
            for i in range(5):
                a=(i+.5)*math.pi/12
                jewel(side*79*math.sin(a),143-18*math.sin(a)**2,78*math.cos(a),2.5,'#FDE5BF')
            pendant(side,84,125,50,55 if side==1 else 34)
            lock(side,[(1,128,-82,3),(27,123,-86,8),(44,120,-78,8),(51,128,-61,3)],'#842635',.4)
        flower(head,.001,.149,.078,'#B72E3D',.018,high)
        jewel(1,149,84,4,'#E5BA6C')
        stroke(head,[(-.089,.165,-.012),(.103,.151,-.014)],gold,.0022,'flower pin','gold',6)
        jewel(103,151,-14,5,'#F6D3A9')
        pendant(1,101,151,-14,69)
    elif style=='cropped':
        for i in range(-3,4):
            x=i*12
            lock(1,[(x*.29,146,19,3),(x*.56,134,73,8),(x,111,98-abs(i)*3,10),
                    (x+4,97+abs(i)*2,101-abs(i)*3,6),(x-3,85+abs(i)*3,103-abs(i)*3,.1)])
        lock(1,[(-14,135,-18,8),(-19,161,-25,25),(9,166,-10,22),(21,142,-8,6)],flat=.92)
        for side in [-1,1]:
            lock(side,[(0,149,9,3),(21,153,6,5),(29,149,-29,5),(16,138,-64,1)],'#A5444C')
    elif style in ('wrap','nun','attendant'):
        cloth='#595969' if style=='nun' else c['skirt']
        loft(head,[(.083,.086,.11),(.10,.092,.113),(.124,.087,.105),(.161,.075,.086),(.182,.060,.071),(.194,.032,.041)],cloth,'cloth headdress',center=(0,0,-.001),segments=32)
        for y in (.091,.101):
            stroke(head,[(.092*math.cos(a*.1),y,.114*math.sin(a*.1)) for a in range(64)],c['trim'] if style!='nun' else '#748489',.0014,'headcloth seam',sides=5)
        if c['name']=='栊翠庵女尼':
            veil=[];quad=[]
            for j in range(10):
                t=j/9
                for k in range(25):
                    a=math.pi*(.39+k*1.22/24)
                    x=math.sin(a)*(.091-.017*math.sin(3.14*t)+.012*t)
                    z=math.cos(a)*(.106-.031*math.sin(3.14*t))-.046*t
                    y=.108-.198*t-.045*t*math.sin(3.14*k/24)
                    n=len(veil);veil.append((x,y,z))
                    if j and k:quad.append((n-26,n-1,n,n-25))
            mesh('linen wimple',veil,quad,head,'#555764')
            for side in [-1,1]:
                lock(side,[(0,100,114,6),(46,110,105,11),(85,100,47,12),(86,62,-8,13),(72,-2,-54,13),(51,-95,-112,11)],'#4F5058',.6)
        if style=='wrap':
            for side in [-1,1]:
                lock(side,[(0,92,113,8),(41,105,103,16),(83,99,50,21),(85,69,-11,18),(71,66,-40,6)],c['band'],.54)
            lock(-1,[(60,110,37,10),(95,111,18,17),(122,91,11,16),(104,56,25,1)],c['band'])
        elif style=='attendant':
            for side in [-1,1]:
                lock(side,[(-41,103,100,6),(4,105,114,13),(66,128,76,13),(83,122,-36,13),
                           (54,68,-91,16),(61,-72,-95,19),(36,-132,-141,7)],c['band'],.45)
                lock(side,[(0,95,116,3),(41,93,105,4),(80,96,43,5),(80,81,-46,1)],'#948E82')
        for side in [-1,1]:
            lock(side,[(42,85,-60,22),(72,47,-48,35),(56,-21,-62,32),(0,-52,-68,30)],cloth,.7)
    elif style in ('twin','loops','ribbon'):
        for side in [-1,1]:
            height={'loops':91,'ribbon':127,'twin':146}[style]
            lock(side,[(43,height,-37,17),(83,height+4,-29,31),(82,height-27,-39,29),(49,height-31,-61,16)],flat=1.)
            lock(side,[(56,height+8,-2,3),(83,height-13,2,7),(93,height-53,-12,6),(94,height-104,-30,.4)],c['robe'],.4)
            twig(side,76,height,13,1,c['trim'])
    elif style in ('plain','simple','lotus','comb'):
        y={'plain':67,'simple':102,'lotus':135,'comb':161}[style]
        lock(1,[(-16,y-22,-75,14),(-42,y,-74,27),(0,y+20,-78,30),(45,y,-74,26),(21,y-28,-68,15)],flat=1.)
        stroke(head,[(-.098,y*.001,-.059),(.083,y*.001,-.059)],gold,.0024,'comb','gold',6)
        if style!='plain':twig(-1,70,117,52,3 if style=='lotus' else 1,c['trim'])
        elif c['name']=='袭人':
            twig(1,74,117,50,2,'#CB8284')
            lock(1,[(69,117,47,7),(87,93,36,7),(86,46,17,5),(102,-3,-29,.1)],c['robe'])
        elif c['name']=='李纨':
            lock(1,[(-31,137,-59,21),(-9,170,-49,25),(32,163,-50,17),(37,124,-51,7)])
            stroke(head,[(-.094,.15,-.038),(.06,.142,-.038)],'#E1E1CE',.0026,'silver pin','gold',6)
        if c['name']=='夏金桂':
            for side in [-1,1]:
                lock(side,[(0,109,97,6),(35,115,94,13),(75,136,53,22),(62,157,22,19),(0,158,-14,7)])
                lock(side,[(0,110,99,4),(30,124,97,5),(64,143,69,3),(88,133,38,.4)],'#DE9A33')
                twig(side,46,133,86,3,'#FFCC6D')
                twig(side,70,140,63,2,'#CD4F31')
                jewel(side*60,147,79,4,'#FFFFC3')
                pendant(side,76,149,74,73)
            jewel(0,111,101,8,'#CB5364')
        if c['name']=='柳五儿':
            for i in range(3):
                strand(head,[(.034+.012*math.sin(j+i*math.tau/3),.112-j*.015,-.088-.003*j+.012*math.cos(j+i*math.tau/3),.011-.0002*j) for j in range(20)],shade,False,'hair','long braid',.9)
            lock(1,[(36,-146,-149,7),(34,-165,-148,12),(26,-201,-146,.3)],c['robe'])
        if style=='comb':pendant(-1,95,y,-58,70)
    elif style=='paired-low-buns':
        for side in [-1,1]:
            lock(side,[(10,141,-48,12),(55,160,-53,24),(79,139,-52,19),(57,111,-55,18),(31,126,-62,13)],flat=1.25)
            lock(side,[(2,104,-76,12),(30,95,-84,12),(53,73,-81,14),(57,42,-74,15),(23,29,-84,14),(-10,44,-90,8)])
            lock(side,[(-5,87,-84,3),(15,78,-91,10),(28,73,-90,9),(31,86,-81,5)])
            lock(side,[(67,81,-44,12),(82,66,-53,27),(75,28,-58,23),(48,24,-76,18),(31,67,-78,14)])
            lock(side,[(71,44,-49,8),(69,3,-54,13),(73,-32,-53,10),(77,-62,-49,6),(69,-97,-46,.1)])
            lock(side,[(64,62,-53,6),(78,14,-51,8),(78,-21,-48,6),(72,-58,-45,2),(76,-81,-40,.1)])
            lock(side,[(54,104,-17,5),(69,77,-32,20),(75,54,-57,24),(58,28,-65,11),(35,33,-61,5)])
            lock(side,[(67,72,-45,3),(89,46,-37,6),(91,14,-35,5),(82,-32,-26,3.6),(85,-59,-20,.15)],c['lining'],.28)
        stroke(head,[(-.115,.121,.038),(.085,.110,.033)],'#BBC9AE',.0024,'jade hairpin','jade',7)
        for side in [-1,1]:
            for i in range(3):
                lock(side,[(67,114,43,1),(78+i*4,121+i*4,34,3),(86+i*6,137+i*6,18,.2)],'#80A7A4',.5)
        twig(-1,75,120,43,3,'#F7E8D9')
        pendant(-1,102,121,38,63)
        pendant(-1,111,121,38,43)
        twig(1,77,111,46,1,'#EEC6BB')
    else:
        lock(1,[(-1,37,-74,10),(-48,76,-83,38),(0,122,-84,45),(48,76,-83,34),(0,39,-89,25)],flat=1.)
        if style=='ming-diji-bun':
            lock(1,[(-27,127,-20,24),(-37,166,-29,35),(0,183,-35,41),(37,166,-28,35),(23,137,-25,24)],flat=1.24)
            for side in [-1,1]:
                stroke(head,[(side*.105,.142,.018),(side*.06,.136,.040),(0,.143,.073)],gold,.0024,'phoenix pin','gold',6)
                twig(side,57,136,58,3,'#C49146')
                for i in range(3):pendant(side,87+i*7,140+i,27-i*4,38+14*i)
                for i in range(4):
                    x=i*13
                    lock(side,[(x,133,71-x*.28,1),(x+8,147,68-x*.32,4),(x+17,171,50-x*.42,.3)],gold,.38)
                    jewel(side*x,140,73-x*.29,3,'#F7D899')
            jewel(0,150,73,7,'#AF3648')
            if c['name']=='贾元春':
                for side in [-1,1]:
                    for k in range(3):
                        lock(side,[(0,152,64,1),(42,170+k*3,55,7),(70,175+k*8,35,6),(94+k*5,166+k*15,22,.1)],'#D8AC57',.35)
                        jewel(side*(94+k*5),166+k*15,22,3.5,'#FCE5AB')
                jewel(0,160,67,9,'#8CC0A9')
        else:
            for side in [-1,1]:
                lock(side,[(37,108,-36,7),(63,137,-37,23),(67,110,-49,28),(57,66,-66,13)])
            stroke(head,[(-.097,.120,.048),(.085,.118,.048)],gold,.002,'floral comb','gold',6)
            twig(-1,68,120,51,3,'#F1DCA6')
            pendant(-1,93,120,48,45)
            twig(1,68,117,51,1,'#ECD3A2')


    if c.get('period')=='daiyu-early':
        for side in [-1,1]:
            lock(side,[(32,105,-38,9),(61,105,-51,15),(90,104,-35,18),(101,83,-28,17),(92,60,-41,16),(63,48,-54,7)],flat=.87)
            lock(side,[(55,109,-24,.3),(72,110,-20,6),(97,91,-11,6),(100,64,-19,4),(87,42,-34,1)],'#46373C')
            twig(side,87,92,12,2,'#F1D7C5')
            lock(side,[(81,91,11,1),(84,86,14,4),(88,69,13,4),(97,48,9,.3)],'#63968A',.45)
    if c.get('period')=='xiangling-early':
        for side in [-1,1]:
            lock(side,[(49,129,-17,11),(73,169,-27,14),(95,154,-34,20),(94,116,-28,18),(72,104,-29,8)],flat=.92)
            lock(side,[(50,125,-22,.2),(76,159,-12,3),(95,145,-15,5),(94,114,-24,.2)],'#645046')
    if c['name']=='龄官':
        lock(1,[(21,143,-30,2),(61,157,-26,21),(79,126,-22,22),(71,99,-24,7)])
        for side in [-1,1]:
            lock(side,[(3,107,106,.2),(33,93,102,5),(56,87,81,6),(73,64,47,.2)])
            twig(side,76,119,14,3,'#CD495C')
    elif c['name']=='莺儿':
        for side in [-1,1]:
            lock(side,[(62,100,12,7),(90,103,11,11),(99,77,-8,8),(83,68,-27,7)],c['robe'],.7)
            lock(side,[(84,74,-25,3),(91,28,-23,5),(96,-25,-35,5),(87,-74,-42,.3)],c['trim'],.35)
    elif c['name']=='待书':
        lock(1,[(-41,114,-34,13),(-41,162,-21,29),(17,170,-18,26),(55,123,-36,17),(17,99,-55,5)])
        for i in range(-3,4):
            lock(1,[(i*10,141,48,3),(i*12,156,43,4),(i*14,174-i*i*1.2,32,1)],'#A1B8A9',.66)
    elif c['name']=='琥珀':
        for i in range(9):
            angle=i*.37
            jewel(83*math.cos(angle),109+10*math.sin(angle*2),98*math.sin(angle),4,'#D68C33')
        twig(1,74,98,38,3,'#B96423')
    elif c['name']=='尤二姐':
        for side in [-1,1]:
            twig(side,69,112,49,3,'#FFF1E7')
            pendant(side,86,113,54,59)
    elif c['name']=='尤三姐':
        lock(1,[(-16,145,-36,10),(-34,175,-25,30),(11,199,-20,22),(57,165,-37,22),(33,128,-58,10)])
        stroke(head,[(-.078,.136,-.030),(.095,.202,-.025)],gold,.0028,'gold hairpin','gold',6)
        stroke(head,[(.036,.177,-.025),(.074,.194,-.025),(.105,.206,-.023)],gold,.0024,'flower stem','gold',5)
        twig(1,85,199,-25,3,'#DF6B45')
        pendant(1,102,199,-24,84)
    elif c['name']=='佳蕙':
        for side in [-1,1]:twig(side,84,146,-2,2,'#C54D45')

def cloud_collar(body,c,anatomy,high):
    """Drape the lobes on the actual upper garment. Smooth the field of
    contact distances, keeping the stitched edge free of rigid kinks at
    panel seams. Fit to the rest pose before the cloth follows the arms."""
    s=anatomy.joints['joint-l-shoulder']
    neck=anatomy.joints['joint-neck']
    rich=anatomy.identity=='wangxifeng'
    ivory=anatomy.identity=='baochai'
    silk='#E3BF8C' if ivory else '#60283D' if rich else '#467E79'
    edge='#9C6741' if ivory else '#EDC469' if rich else '#EBD5B0'
    thread='#FEEDD3' if ivory else '#D68261' if rich else '#B3D3C3'
    petals=12 if ivory else 8 if rich else 6
    count=112 if high else 72
    levels=[0,.045,.09,.16,.26,.37,.49,.62,.74,.81,.848,.884,.94,.977,1]
    if high:levels=sorted(levels+[(a+b)/2 for a,b in zip(levels,levels[1:]) if b-a>.08])
    layers=len(levels)-1
    verts=[];faces=[]
    for item in body.children_recursive:
        if item.type!='MESH' or not ('_ming_' in item.name or 'continuousSleeve' in item.name or 'inset sleeve lining' in item.name):continue
        start=len(verts)
        verts.extend([v.co.copy() for v in item.data.vertices])
        faces.extend([[i+start for i in p.vertices] for p in item.data.polygons])
    form=BVHTree.FromPolygons(verts,faces)
    def shape(a,t):
        x,z=math.sin(a),math.cos(a)
        petal=math.cos(petals*a)
        depth=.096+.014*petal+(.052 if z>0 else .032)*abs(z)**3
        depth+=.006*math.cos(2*petals*a+.73)+.004*math.sin(3*a+.42)
        if ivory:depth=.087+.006*petal+.013*abs(z)
        y=neck.y-.026-depth*t**1.38
        spread=1-(1-t)**1.42
        rx=.043+spread*(s.x+(.049 if ivory else .052)-.043)
        rz=.049+spread*(.055 if z>0 else .040)
        return Vector((x*rx,y,z*rz))
    def normal(a,t):
        return Vector((math.sin(a)*.81,1.36-t,math.cos(a))).normalized()
    points=[];dirs=[];offsets=[]
    for j,t in enumerate(levels):
        for i in range(count):
            a=i*math.tau/count
            p=shape(a,t);n=normal(a,t)
            hit=form.ray_cast(p+n*.063,-n,.12)[0]
            offset=0 if hit is None else max(-.015,min(.050,(hit-p).dot(n)+.006))
            points.append(p);dirs.append(n);offsets.append(offset*smooth(t/.28))
    contact=list(offsets)
    for _ in range(4):
        smoothed=[]
        for j in range(layers+1):
            for i in range(count):
                k=j*count+i
                side=(offsets[j*count+(i+1)%count]+offsets[j*count+(i-1)%count])*.5
                up=(offsets[max(0,j-1)*count+i]+offsets[min(layers,j+1)*count+i])*.5
                smoothed.append(max(contact[k]-.0025,.43*offsets[k]+.39*side+.18*up))
        offsets=smoothed
    verts=[]
    for i,p in enumerate(points):
        a=i%count*math.tau/count
        t=levels[i//count]
        fold=(.00195*math.cos(13*a+1.1*t)+.00064*math.sin(23*a-.6*t))*t
        fold+=.0034*t*math.cos(7*a-.96*t+.6*math.sin(a))**2
        fold+=.0011*math.sin(math.pi*t)*math.sin(8*a+3.7*t)
        if levels[i//count] in (.848,.884,.977):fold+=.00072
        verts.append(p+dirs[i]*(offsets[i]+fold+.002*math.sin(a)**2*smooth(t/.68)))
    faces=[(j*count+k,(j+1)*count+k,(j+1)*count+(k+1)%count,j*count+(k+1)%count) for j in range(layers) for k in range(count)]
    obj=mesh('lined cloud collar',verts,faces,body,silk)
    attr=obj.data.color_attributes['Color']
    for poly in obj.data.polygons:
        ring=levels[poly.index//count]
        for li in poly.loop_indices:
            i=obj.data.loops[li].vertex_index
            t=levels[i//count];a=i%count*math.tau/count
            tint=mix(color(silk),color(c['robe']),.48*(1-t)+.085*math.sin(12*a+t))
            ripple=.955+.084*t*math.cos(13*a+.95*t)-.10*math.exp(-((t-.82)/.032)**2)
            tint=tuple(min(1,v*ripple) for v in tint[:3])+(1.,)
            if ring in (.045,.848,.977):tint=color(edge)
            if ring==.884:tint=mix(color(silk),color(thread),.42)
            attr.data[li].color=tint
    def surface(a,t):
        j=next(j for j in range(1,layers+1) if levels[j]>=t)
        i=math.floor(a*count/math.tau)
        v=a*count/math.tau-i
        def row(k):return verts[k*count+i%count].lerp(verts[k*count+(i+1)%count],v)
        return row(j-1).lerp(row(j),(t-levels[j-1])/(levels[j]-levels[j-1]))+normal(a,t)*.0016
    stroke(body,[surface(i*math.tau/count,1) for i in range(count+1)],edge,.0019,'braided silk binding','silk',5)
    for i in range(petals):
        angle=math.tau*i/petals
        for side in [-1,1]:
            for j in range(1 if ivory else 2):
                path=[]
                for k in range(9):
                    t=k/8
                    a=side*(.155 if ivory else .114 if j==0 else .247)*math.sin(t*math.pi)**.8
                    path.append(surface(angle+a,(.29 if j==0 else .44)+(.49 if j==0 else .34)*t))
                stroke(body,path,thread if ivory else edge if j==0 else thread,.00135 if j==0 else .001,'petal embroidery',sides=4)
        ellipsoid(body,surface(angle,.57),(.0048,.0055,.0048),'#F6DDB2','couched pearl',8,4,'gold' if ivory else 'jade')
    # The turned inner collar closes the edge behind the neck in profile.
    inside=verts[:count]
    seam=[Vector((.041*math.sin(i*math.tau/count),neck.y-.017,.042*math.cos(i*math.tau/count))) for i in range(count)]
    mesh('turned collar',seam+inside,[(k,k+count,count+(k+1)%count,(k+1)%count) for k in range(count)],body,silk)
    stroke(body,[(.041*math.cos(i*math.tau/40),neck.y-.017,.042*math.sin(i*math.tau/40)) for i in range(41)],edge,.0015,'inner braid',sides=5)

def fitted_neckline(body,c,robe_bvh,profiles,shoulder,waist,shoulder_x):
    """Wrap a scalloped shoulder collar or fitted overlapping panels on the
    torso. All seams are baked into the same cloth draw as the jacket."""
    style=c['garment']
    band=c['band']; trim=c['trim']
    neck=profiles[-1][0]
    depth=neck-shoulder
    if style in ('cloud','matron','imperial','round','child','court'):
        petals={'matron':8,'cloud':6,'imperial':10,'round':4,'child':6,'court':4}[style]
        drop={'matron':.156,'cloud':.139,'imperial':.181,'round':.098,'court':.093,'child':.134}[style]
        rise={'round':.006,'court':.006}.get(style,.017)
        segments=64 if petals in (4,8) else 60
        levels=[0,.06,.10,.26,.46,.67,.78,.82,.87,.95,1]
        def surface(a,t):
            x,z=math.sin(a),math.cos(a)
            span=depth+.005+(drop-depth)*abs(z)**1.7+math.cos(a*petals)*rise*(.5+.5*abs(z))
            span+=.075*abs(x)**5
            if style=='court':
                # A low wrap over each shoulder; the front opens just
                # above the first toggle. The side droops under its own
                # weight, with a narrow fold above the sewn border.
                span+=.011*abs(x)**6-.009*math.sin(2*a)**4
                span+=.004*math.sin(7*a+.32)
            y=neck+.002-span*t**1.45
            rx,rz=profiles[-1][1:]
            for (a0,u0,v0),(a1,u1,v1) in zip(profiles,profiles[1:]):
                if a0<=y<=a1:
                    f=(y-a0)/(a1-a0)
                    rx=u0+(u1-u0)*f
                    rz=v0+(v1-v0)*f
                    break
            # The hem spreads at the shoulder, tapering into the neck seam.
            size=(.057 if c['anatomy']['gender']<.5 else .067)*c['anatomy']['height']/1.7
            sleeve=shoulder_x+size*c['ease']*.954-.007
            rx+=(sleeve-rx)*smooth((t-.14)/.84)*abs(x)**1.8
            # Round the collar over the cap of each fitted sleeve. From
            # front to back the cross-section follows the shoulder oval.
            cap=smooth((t-.21)/.65)*abs(x)**3
            tuck=.0024*math.sin(11*a+1.57*t)*t
            turn=.004*math.cos(7*a+.85*t+.38)*t**2
            tuck+=.0025*math.sin(4*a)*math.cos((t-.82)*13)*t*t
            return Vector((x*(rx+.005+tuck),y+turn,z*(rz+.005+.004*t+.071*cap+tuck)))
        verts=[surface(i*math.tau/segments,t) for t in levels for i in range(segments)]
        # Turn the piping back under the shoulder. From low or oblique
        # angles this return hides the dark space above the moving sleeve.
        edge=verts[-segments:]
        for roll,lower in ((.082,.003),(.255,.004),(1,.001)):
            for i,p in enumerate(edge):
                a=i*math.tau/segments
                x,z=math.sin(a),math.cos(a)
                span=abs(x)**3
                verts.append(p-Vector((x*(.014+.036*span)*roll,lower,z*(.015+.067*span)*roll)))
        quads=[(j*segments+k,(j+1)*segments+k,(j+1)*segments+(k+1)%segments,j*segments+(k+1)%segments) for j in range(len(verts)//segments-1) for k in range(segments)]
        obj=mesh('bound shoulder panels',verts,quads,body,band)
        ink=obj.data.color_attributes['Color']
        for p in obj.data.polygons:
            row=p.index//segments
            for i in p.loop_indices:
                ring=obj.data.loops[i].vertex_index//segments
                if ring<len(levels):
                    rgba=mix(color(band),color(c['robe']),.47*(1-levels[ring]))
                else:
                    rgba=mix(color(c['robe']),color(trim),.23 if ring==len(levels) else .082)
                if row in (1,6,9,10):rgba=color(trim)
                ink.data[i].color=rgba
        if style in ('matron','cloud','imperial','child'):
            for k in range(petals):
                a=k*math.tau/petals
                for s in [-1,1]:
                    path=[]
                    for j in range(10):
                        t=j/9
                        r=a+s*.16*math.sin(t*math.pi)
                        path.append(surface(r,.24+t*.51)+Vector((.002*math.sin(r),.001,.002*math.cos(r))))
                    stroke(body,path,trim,.0012,'cloud collar scroll',sides=4)
                p=surface(a,.56)+Vector((.002*math.sin(a),.001,.002*math.cos(a)))
                ellipsoid(body,p,(.005,.006,.004),'#F5E1B9','couched bud',8,4)
        else:
            for j in range(3):
                y=neck-drop-.022-.025*j
                hit=robe_bvh.ray_cast(Vector((0,y,1)),Vector((0,0,-1)),2)[0]
                if hit:
                    # A pair of silk eyes with a brass centre. The curved
                    # loops remain on the fitted shirt at oblique angles.
                    for side in [-1,1]:
                        eye=[]
                        for i in range(11):
                            t=i/10
                            x=side*(.003+.022*math.sin(math.pi*t))
                            h=y+.0043*math.sin(math.tau*t)
                            seam=robe_bvh.ray_cast((x,h,.34),(0,0,-1),.35)[0]
                            if seam is not None:eye.append(seam+Vector((0,0,.0025)))
                        if len(eye)>1:stroke(body,eye,trim if j==0 else band,.0018,'button loop',sides=4)
                    ellipsoid(body,hit+Vector((0,0,.005)),(.006,.007,.005),trim,'frog button',10,5)
        return
    def binding(points,width,raise_z,overlap):
        path=[]
        for a,b in zip(points,points[1:]):
            for j in range(8):
                path.append(Vector(a).lerp(Vector(b),j/8))
        path.append(Vector(points[-1]))
        rows=[-.5,-.4,-.31,.27,.33,.5]
        verts=[];quads=[]
        for i,p in enumerate(path):
            tangent=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            across=Vector((-tangent.y,tangent.x))
            for k,f in enumerate(rows):
                x,y=p+across*width*f
                y=min(neck-.0002,y)
                v=robe_bvh.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)[0]
                verts.append((x,y,(v.z if v else .030)+raise_z+.0015*math.cos(f*math.pi)))
                if i and k:
                    n=len(verts)-1;r=len(rows)
                    quads.append((n-r-1,n-1,n,n-r))
        obj=mesh('corded lapel',verts,quads,body,band)
        ink=obj.data.color_attributes['Color']
        for p in obj.data.polygons:
            k=p.index%(len(rows)-1)
            ink_color=color(trim if k in (1,3) or (overlap and k==4) else band)
            if c['name']=='贾宝玉' and k==4:ink_color=color('#CCE3CD')
            for i in p.loop_indices:ink.data[i].color=ink_color
    width={'double':.049,'crossed':.046,'coarse':.037,'plain':.035,'jacket':.032,'short':.030}[style]
    drop={'double':.127,'crossed':.16,'coarse':.107,'plain':.165,'jacket':.080,'short':.101}[style]
    for side in [-1,1]:
        points=[(side*.035,neck),(side*.040,neck-.018),(side*.037,neck-.036),
                (side*.028,neck-.036-(drop-.036)*.33),(0,neck-drop)]
        if side==1:
            if style=='jacket':points.extend([(0,neck-drop-.052),(0,waist)])
            elif style in ('crossed','plain'):points.extend([(-.048,neck-drop-.077),(-.075,waist)])
            elif c['name']=='贾宝玉':points.extend([(-.058,neck-drop-.070),(-.117,neck-drop-.120),(-.135,neck-drop-.137)])
            else:points.extend([(-.058,neck-drop-.070),(-.115,neck-drop-.120)])
        raised=.0015 if c.get('period')=='youerjie-ceremony' else 0
        binding(points,width,raised+(.004 if side==1 else .002),side==1)
    if style=='jacket':
        for j in range(5):
            y=neck-drop-.034-j*.046
            z=robe_bvh.ray_cast(Vector((0,y,1)),Vector((0,0,-1)),2)[0].z
            stroke(body,[(-.029,y,z+.004),(0,y,z+.008),(.026,y,z+.003)],trim,.0029,'frog fastening')
            ellipsoid(body,(.015,y,z+.007),(.005,.005,.004),trim,'silk toggle',8,4)


def ornament_robe(body,skirt,c,robe_bvh,lower,waist_y,hem_y,high):
    """Stitch flat plum, orchid and cloud motifs directly to their cloth.
    Every strip follows the garment surface, including across the pleats."""
    needle=BVHTree.FromPolygons([v.co for v in lower.data.vertices],[list(f.vertices) for f in lower.data.polygons])
    male=c['anatomy']['gender']>.5
    pattern=c.get('pattern','cloud')
    golden=c['trim']
    def thread(obj,bvh,points,width,shade,lift=.002,taper=True):
        verts=[];faces=[]
        path=[Vector(p) for p in points]
        for i,p in enumerate(path):
            t=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
            r=width*(.11+.89*math.sin(i*math.pi/(len(path)-1))) if taper else width
            for sign in [-1,1]:
                x=p.x-t.y*sign*r
                y=p.y+t.x*sign*r
                hit=bvh.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)[0]
                if hit is None:return
                verts.append((x,y,hit.z+lift))
            if i:faces.append((2*i-2,2*i,2*i+1,2*i-1))
        mesh('embroidered silk',verts,faces,obj,shade)
    def blossom(obj,bvh,x,y,side,scale):
        if pattern=='plain':return
        def paint(pts,w,tint=golden):
            thread(obj,bvh,[(x+side*u*scale,y+v*scale) for u,v in pts],w*scale,tint)
        ts=[i/14 for i in range(15)]
        if pattern=='dragon':
            if obj==body:
                # An S-shaped dragon within the pearl roundel, surrounded
                # by paired clouds and four five-clawed limbs.
                steel='#607F91'
                paint([(.031*math.sin(t*8.7+1),.05-.097*t) for t in ts],.010,golden)
                paint([(.031*math.sin(t*8.7+1),.05-.097*t) for t in ts],.003,steel)
                for d in [-1,1]:
                    paint([(.024+d*.015*t,.035+.029*t) for t in ts],.003,steel)
                    paint([(.024+d*.012*math.sin(3*t),.037+.014*t) for t in ts],.005)
                    paint([(.024+d*.007,.041+.006*t) for t in ts],.003,steel)
                    paint([(.024+d*(.036*t),.036-.009*math.sin(t*4)) for t in ts],.0015,steel)
                    for k in [-1,1]:
                        x0=.047*d;y0=.027*k
                        paint([(.013*d+.034*d*t,y0*t+.012*math.sin(t*math.pi)) for t in ts],.003)
                        for i in range(-2,3):
                            paint([(x0+d*(.012-.005*abs(i))*t,y0+i*.006*t) for t in (.0,.43,.69,1.)],.0013,steel)
                paint([(-.033+.009*math.cos(t*math.tau),.039+.009*math.sin(t*math.tau)) for t in ts],.003)
            else:
                # Split wave crests of the lower seascape.
                for i in range(4):
                    paint([(.056*math.cos(t*math.pi),-.017+i*.009+.036*math.sin(t*math.pi)) for t in ts],.002,('#A4B6CA' if i%2 else golden))
                paint([(-.031+.033*t*math.cos(t*6.0),.057+.021*t*math.sin(t*6.0)) for t in ts],.003,'#718BA0')
            return
        if pattern=='osmanthus':
            paint([(.034*math.sin(3*t)-.022,.116*t-.036) for t in ts],.002)
            for u,v in ((-.028,.021),(.023,.041),(-.013,.069)):
                for k in range(4):
                    a=k*math.pi/2+.5
                    paint([(u+.019*t*math.sin(a),v+.019*t*math.cos(a)) for t in ts],.006,golden)
                paint([(u,v+.007*t-.003) for t in ts],.004,'#AD5134')
            for d in [-1,1]:
                paint([(d*.033*t,-.024+.036*t*t) for t in ts],.0055,'#FFCB66')
            return
        if pattern=='lotus':
            for i in range(-2,3):
                paint([(.023*i*t,.062*t-.011*abs(i)*t*t) for t in ts],.007,'#FCEAD9' if i%2 else golden)
            for d in [-1,1]:paint([(d*.045*t,-.018*t-.008*math.sin(5*t)) for t in ts],.006)
            return
        if pattern=='bamboo':
            for i in range(3):
                paint([(.007*i+.006*t,.044*i+.039*t-.048) for t in ts],.0027)
                d=(-1)**i
                for j in range(2):
                    paint([(.007*i+d*(.022+.019*j)*t,.044*i+.012*t-.035*t*t*j-.016) for t in ts],.0044)
            return
        if pattern=='butterfly':
            paint([(0,.055*t-.012) for t in ts],.0022)
            for d in [-1,1]:
                for j in [-1,1]:
                    paint([(d*(.041*math.sin(math.pi*t)+.006),.011+j*.035*(math.sin(math.pi*t)+.35*math.sin(math.tau*t))) for t in ts],.005 if j==1 else .003)
                paint([(d*.018*t,.033+.026*t-.010*t**3) for t in ts],.0016)
            return
        if pattern=='feather':
            paint([(.045*t*t-.011,.122*t-.046) for t in ts],.0023)
            for i in range(5):
                for d in [-1,1]:
                    paint([(.001*i*i-.011+.028*d*t,.014*i-.035+.036*t*t) for t in ts],.0034)
            return
        if pattern=='cloud':
            for d in [-1,1]:
                paint([(d*(.015-.023*t*math.cos(t*6.0)),.015+t*.030*math.sin(t*6.0)) for t in ts],.002)
                paint([(d*(.025+.043*t),-.010+.012*math.sin(t*4.8)) for t in ts],.0024)
            return
        paint([(.024*math.sin(t*3.8)-.014,t*.112-.046) for t in ts],.0015)
        for k in range(3):
            d=-1 if k==1 else 1
            paint([(.009+d*.032*t,-.030+k*.025+.026*t*t) for t in ts],.005)
        if pattern=='plum':
            for i in range(5):
                a=i*math.tau/5
                paint([(-.022+.020*math.cos(a)*t,.065+.020*math.sin(a)*t) for t in ts],.0057,'#EFD4B6')
        else:
            for i in [-1,0,1]:paint([(-.021+.036*t*i,.052+.035*t-.022*t*t*abs(i)) for t in ts],.004)
    style=c.get('garment')
    band=c.get('band',c['lining'])
    rich=style in ('imperial','court','matron','cloud','round')
    if pattern=='dragon':
        for i in range(-10,11):
            thread(skirt,needle,[(i*.017+.004*math.sin(t*math.pi),hem_y+.049+t*(.122-.006*abs(i))) for t in [j/12 for j in range(13)]],.004,'#93B3C1')
    if pattern=='plain':return
    if style is None:
        for side in [-1,1]:blossom(skirt,needle,side*.043,hem_y+.121,side,.83)
        blossom(body,robe_bvh,.066,waist_y+.134,1,.84)
    else:
        # Sparse tone-on-tone brocade catches the light at arm's length.
        # Tiny petals are flat projected strips, not separate material draws.
        def tint(a,b,t):
            return '#'+''.join(f'{round(int(a[i:i+2],16)*(1-t)+int(b[i:i+2],16)*t):02x}' for i in (1,3,5))
        def sprig(obj,bvh,x,y,s,ink):
            for k in range(4):
                a=math.pi*(.5*k+(.25 if pattern=='cloud' else 0))
                thread(obj,bvh,[(x+math.cos(a)*s*t,y+math.sin(a)*s*t) for t in [.02,.42,.78,1]],s*.25,ink)
        # Baoyu's bodice already carries two sizes of roselles. A second
        # row of stitches over them causes speckling next to the jade.
        for row in range(0 if c['name']=='贾宝玉' else 4 if rich else 2):
            for col in range(-2,3):
                x=.044*(col+.5*(row%2))
                if abs(x)<.024:continue
                y=waist_y+.042+row*.052
                sprig(body,robe_bvh,x,y,.013 if rich else .009,tint(c['robe'],golden,.25 if rich else .14))
        if style=='court':
            for d in [.080,.075,.063]:
                path=[(d*math.sin(t*math.tau/38),waist_y+.158+d*math.cos(t*math.tau/38)) for t in range(39)]
                thread(body,robe_bvh,path,.0023,golden)
            blossom(body,robe_bvh,0,waist_y+.149,1,.93)
        elif c.get('period')=='xiangyun-winter':
            blossom(body,robe_bvh,.037,waist_y+.132,1,1.16)
        elif style not in ('child','plain'):
            blossom(body,robe_bvh,.068,waist_y+.109,1,.76 if rich else .61)
        for side in [-1,1]:
            blossom(skirt,needle,side*.047,hem_y+.132,side,.81 if not rich else 1.02)
            if rich:
                blossom(skirt,needle,side*.127,hem_y+.092,side,.57)
                blossom(skirt,needle,side*.092,hem_y+.238,side,.58)
            for j in range(5 if rich else 3):
                x=side*(.118-j*.009)
                y=hem_y+.31+j*.075
                sprig(skirt,needle,x,y,.017-j*.0015,tint(c['skirt'] if not male else c['robe'],golden,.39 if rich else .20))
            if style in ('cloud','imperial','round','double','matron'):
                pts=[(side*(.045+.044*t+.008*math.sin(6*t)),waist_y-.018-(.57 if rich else .32)*t) for t in [i/26 for i in range(27)]]
                ribbon='#BC6551' if c['name']=='贾宝玉' else band
                thread(skirt,needle,pts,.019,ribbon,.0033)
                thread(skirt,needle,[(x+side*.006,y) for x,y in pts],.0018,golden,.0048)
        # Match the embroidered hem to the pleated skirt, including the
        # contour at the flanks, rather than laying a rigid disc over it.
        for row in range(2 if rich else 1):
            y=hem_y+.054+.017*row
            pts=[(i*.003,y+.007*math.sin(i*.295)) for i in range(-56,57)]
            thread(skirt,needle,pts,.0026,golden,.003,taper=False)
    for side in [-1,1]:
        seam=[(side*(.055+t*.055),waist_y-.014-t*(waist_y-hem_y-.068)) for t in [i/48 for i in range(49)]]
        thread(skirt,needle,seam,.00215,golden,.0026,taper=False)
    if c.get('period')=='xiangyun-winter':return
    # Twin silk cords and a carved clasp. Hang each tassel from the actual
    # skirt surface so it remains on the moving panel during a step.
    edge=.114*c['anatomy']['height']/1.7
    ellipsoid(body,(0,waist_y,edge),(.024,.018,.007),band,'inset silk knot',14,6)
    ellipsoid(body,(0,waist_y,edge+.006),(.012,.013,.005),'#C8D6AF','inset jade',12,6,'jade')
    for side in [-1,1]:
        path=[]
        drop=(.202 if rich else .137)+side*.012
        for i in range(11):
            t=i/10
            x=side*(.025*math.sin(3*t)+.019*t)
            y=waist_y-.006-drop*t
            z=needle.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)[0].z
            path.append((x,y,max(edge+.005,z+.009),.003 if i!=4 else .005))
        strand(skirt,path,golden,False,'silk','looped cord',.42)
        x,y,z,_=path[-1]
        ellipsoid(skirt,(x,y,z),(.007,.009,.006),golden,'carved tassel head',8,4)
        for i in [-1,0,1]:
            strand(skirt,[(x,y-.004,z,.002),(x+i*.004,y-.023,z+.004,.004),
                          (x+i*.007,y-.061,z+.006,.0035)],('#BA6B4F' if c['name']=='贾宝玉' else band) if i else golden,False,'silk','silk fringe',.55)

def flowering_branch(parent,points,columns,center,top,bottom):
    """Couch a fine stem and plum flowers on a folded vest, in panel space."""
    def stitch(u,v):
        row=int(v);col=int(u);i=row*columns+col
        a=points[i].lerp(points[i+1],u-col)
        b=points[i+columns].lerp(points[i+columns+1],u-col)
        p=a.lerp(b,v-row)
        return p+Vector((p.x,0,p.z)).normalized()*.0016
    def stem(t):
        return center+.60*math.sin(9*t+.7),top+(bottom-top)*t
    stroke(parent,[stitch(*stem(i/48)) for i in range(49)],'#D59B56',.0014,'silk branch',sides=4)
    for k in range(6):
        u,v=stem((k+.32)/6)
        direction=1 if k%2 else -1
        x=u+.81*direction;y=v-.42
        stroke(parent,[stitch(u,v),stitch(u+.4*direction,v-.15),stitch(x,y)],
               '#D59B56',.0013,'blossom stem',sides=4)
        # Alternating sizes and colours keep the paired panels legible.
        size=.75 if k%3==1 else 1.
        rim=[]
        for i in range(30):
            angle=i*math.tau/30
            r=size*(.75+.22*math.cos(5*angle))
            rim.append(stitch(x+r*math.cos(angle),y+.54*r*math.sin(angle)))
        mesh('embroidered plum',[stitch(x,y),*rim],[(0,1+i,1+(i+1)%30) for i in range(30)],parent,
             '#E4B16A' if k%2 else '#D97860')
        ellipsoid(parent,stitch(x,y),(.0028,.0028,.0028),'#F6D691','flower heart',8,4)

def outer_panels(cid,c,body,robe_bvh,lower,neck,waist,shoulder):
    """Open vests and long crossed dustcoats, fitted independently to the
    upper and lower garment. Their rolled borders share the silk material."""
    panel_lengths={'zhouruijia':.26,'cuilv':.18,'yinger':.21,'hupo':.24,
        'jiayucun':.45,'zhenshiyin':.36,'lishier':.14,'mingyan':.11,'liuxianglian':.38,
        'youerjie':.30,'daishu':.22,'qinzhong':.20,'lingguan':.12,'jiahui':.10,'zhangyoushi':.30,'jinchuan':.14,'yuchuan':.115,'liuwuer':.235,
        'ruhua':.13,'wuxindengjia':.28,'liwen':.31,'xingxiuyan':.21,'jiadairu':.38,
        'fenger':.11,'daopo':.25,'zhenbaoyu':.34,'youlaoniang':.20,'wangr':.24}
    if c.get('period')=='baoyu-formal':panel_lengths['baoyu']=.33
    if c.get('period')=='youerjie-ceremony':panel_lengths['youerjie']=.51
    if cid not in panel_lengths:return
    length=panel_lengths[cid]
    coat=cid in ('jiayucun','zhenshiyin','liuxianglian','youerjie','zhangyoushi','liuwuer','jiadairu','zhenbaoyu','wangr')
    pale=cid in ('qinzhong','daishu','zhenshiyin','hupo','youerjie','lingguan','yuchuan','liuwuer','ruhua','liwen','xingxiuyan','zhenbaoyu')
    base=color(c['robe']); band=color(c['band']); trim=color(c['trim'])
    cloth=color('#305469') if cid=='baoyu' else mix(base,trim if pale else band,.31 if pale else .66)
    if c.get('period')=='youerjie-ceremony':cloth=color('#A13740')
    needle=BVHTree.FromPolygons([v.co for v in lower.data.vertices],[list(f.vertices) for f in lower.data.polygons])
    # The two front facings meet at the nape and wrap continuously
    # around both flanks. The top tucks under the shoulder seam.
    columns=[0,.015,.027,.043]+[.077+j*.923/20 for j in range(21)]
    rows=32
    for side in [-1,1]:
        points=[];quads=[]
        for i in range(rows+1):
            t=i/rows
            gap=.54 if coat else .43
            gap+=.24*smooth((t-.48)/.55)
            for k,u in enumerate(columns):
                theta=gap+(math.pi-gap)*u
                lateral=math.sin(theta)
                direction=Vector((side*lateral,0,math.cos(theta)))
                y=neck-.017-(neck-shoulder-.021)*lateral**2
                y+=(waist-length-y)*t
                top=smooth(t/.085)
                source=robe_bvh if y>=waist else needle
                hit=source.ray_cast(Vector((0,y,0))+direction*.36,-direction,.35)[0]
                distance=hit.dot(direction) if hit is not None else .063
                at_sash=math.exp(-((waist-y)/.081)**2)
                ease=.009+.021*at_sash+.002*math.sin(11*theta+2*t)
                ease+=.004*smooth((waist-y)/.21)*math.cos(theta*14)
                inset=.006 if c.get('period')=='youerjie-ceremony' else .001
                points.append(Vector((0,y,0))+direction*(distance+ease*top-inset*(1-top)))
                if i and k:
                    n=len(points)-1
                    q=(n-len(columns)-1,n-1,n,n-len(columns))
                    quads.append(q if side==1 else tuple(reversed(q)))
        panel=mesh('bound sleeveless surcoat',points,quads,body,c['robe'])
        attr=panel.data.color_attributes['Color']
        for p in panel.data.polygons:
            row,col=divmod(p.index,len(columns)-1)
            ink=cloth
            if row in (30,31) or col in (0,1,2):ink=band
            if row==30 or col==1:ink=trim
            for index in p.loop_indices:
                obj_row=panel.data.loops[index].vertex_index//len(columns)
                fade=1-smooth(obj_row/5) if col>2 else 0.
                attr.data[index].color=mix(ink,color('#1F3E5D') if cid=='baoyu' else base,max(fade,.22*math.sin(row*.36+col*.55)**2))
        if c.get('period')=='youerjie-ceremony':
            flowering_branch(body,points,len(columns),5.8,10,29)
            flowering_branch(body,points,len(columns),20,14,29)

def snow_cloak(body,x,y,neck,height):
    """A scarlet felt cloak hangs open over a plain inner robe. The upper
    wrap falls across both shoulders, with space in front for joined hands."""
    levels=[(neck+.012,.055,.061,.04),(neck-.014,.077,.067,.01),
            (y+.025,x-.028,.103,.018),(y-.004,x+.038,.135,.017),
            (y-.055,x+.085,.168,.061),(y-.164,x+.113,.195,.122),
            (y-.301,x+.129,.212,.249),(y-.432,x+.15,.223,.332),
            (y-.563,x+.176,.218,.418),(height*.38,.361,.213,.425),
            (height*.28,.363,.213,.413),(height*.154,.372,.221,.40),
            (height*.138,.371,.218,.399)]
    verts=[];faces=[];count=64
    for j,(level,rx,rz,gap) in enumerate(levels):
        t=j/(len(levels)-1)
        for i in range(count+1):
            theta=gap+(math.tau-2*gap)*i/count
            w=.94+.064*math.cos(theta*13+.3*t)+.043*math.sin(theta*7+t)
            ease=1+(w-1)*smooth((t-.1)/.64)
            point=(math.sin(theta)*rx*ease,level+.014*t*math.cos(9*theta),math.cos(theta)*rz*ease-.017*t)
            verts.append(point)
            n=len(verts)-1
            if j and i:faces.append((n-count-2,n-1,n,n-count-1))
    panel=mesh('scarlet felt cloak',verts,faces,body,'#B42428')
    colors=panel.data.color_attributes['Color']
    for p in panel.data.polygons:
        row,col=divmod(p.index,count)
        for i in p.loop_indices:
            v=panel.data.loops[i].vertex_index
            shade=mix(color('#8E141E'),color('#C33031'),.55+.35*math.sin(verts[v][0]*42+verts[v][1]))
            if col in (0,count-1) or row in (0,len(levels)-2):shade=color('#791322')
            colors.data[i].color=shade
    for side in [-1,1]:
        strike=[(0,y+.002,.142),(side*.023,y+.016,.122),(side*.034,y+.004,.131),(side*.027,y-.009,.138),(0,y+.002,.142)]
        stroke(body,strike,'#6D1F24',.0036,'cloak fastening','silk',6)
        strand(body,[(0,y,.142,.003),(side*.014,y-.057,.164,.005),(side*.019,y-.116,.171,.005)],'#751923',False,'silk','tie',.45)
    ellipsoid(body,(0,y+.004,.143),(.008,.008,.005),'#8A2624','felt button',10,6)


# Stage interpretation of the snowfall in chapters 49 and 50. Keep all
# articulation and facial measurements from the identified adult cast.
WINTER_PALETTE={
    # robe, lining, raised binding, braid, skirt
    'baoqin':('#13675E','#C9DAB2','#E6BC61','#134349','#935357'),
    'daiyu':('#B51F33','#FFF0DC','#E8C499','#245954','#C3CCC1'),
    'baochai':('#4A487C','#DBD9ED','#D6BD91','#2E335D','#E5D4B1'),
    'xiangyun':('#AF9145','#EBD8A5','#F4C45B','#634339','#C36D6D')
}


def winter_cap(head,hood):
    """A snow hood with a fur return, or a red felt cap with a gilt inset.
    Only the shape of the front opening is shared, to clear the gaze rig."""
    count=64
    rows=[0,.16,.32,.48,.62,.73,.80,.82,.845,.88,.93,.966,.985,1,1.02]
    points=[];faces=[];tints=[]
    for j,t in enumerate(rows):
        for k in range(count):
            p=k*math.tau/count
            x,z=math.sin(p),math.cos(p)
            # The hood falls at the nape. The felt cap sits farther up.
            seam=1.85-.86*z+.12*z*z if hood else 1.47-.46*z+.12*z*z
            a=seam*t
            if not hood:a+=.065*math.cos(8*p)*smooth((t-.8)/.12)
            roll=max(0,math.sin(math.pi*clamp((t-.80)/.22)))
            r=math.sin(a)
            extra=(.014 if hood else .006)*roll+.0028*math.sin(9*p+t)*r
            if t>1:extra-=.011
            if not hood:extra+=.012*max(z,0)**3*smooth(r/.65)
            points.append((((.106 if hood else .114)+extra)*x*r,.055+((.139 if hood else .146)+extra)*math.cos(a),-.006+((.138 if hood else .150)+extra)*z*r))
            if j:
                b=(j-1)*count
                faces.append((b+k,b+count+k,b+count+(k+1)%count,b+(k+1)%count))
                if hood:
                    tint='#AB2435' if j<=6 else '#ECD3A4' if j==7 else '#FCF3E1' if j<=13 else '#D7BFAE'
                else:
                    tint='#B51E2D' if j<=6 or j in (9,10,11,13) else '#F1C55B' if j in (7,8,12) else '#DE9734'
                tints.append(tint)
    # All longitude samples meet at the crown in one shared vertex.
    points=points[count-1:]
    faces=[(0,1+k,1+(k+1)%count) if j==0 else tuple(idx-count+1 for idx in f)
           for i,f in enumerate(faces) for j,k in [divmod(i,count)]]
    cap=mesh('snow hood' if hood else 'red gilt felt cap',points,faces,head,'#A42131')
    ink=cap.data.color_attributes['Color']
    for p in cap.data.polygons:
        for i in p.loop_indices:
            index=cap.data.loops[i].vertex_index
            tone=.96+.08*math.cos((index-1)*math.tau/count*9)
            ink.data[i].color=tuple(x*tone for x in color(tints[p.index])[:3])+(1.,)
    if hood:
        # Two pointed ties rather than a stiff rim around the cheeks.
        for s in (-1,1):
            strand(head,[(s*.106,.043,.024,.006),(s*.096,-.008,.046,.011),
                         (s*.073,-.049,.072,.010),(s*.044,-.104,.086,.002)],'#EFE4D4',False,'silk','hood ribbon',.4)
    else:
        # Raised gold cloud curls straddling the dipped centre of the cap.
        surface=BVHTree.FromPolygons(points,faces)
        def front(x,y):
            return surface.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)[0].z+.003
        for s in (-1,1):
            knots=[(x,y,front(x,y),r) for x,y,r in [(0,.127,.001),(s*.021,.146,.004),
                                                           (s*.044,.135,.004),(s*.039,.121,.003),(s*.025,.128,.0005)]]
            strand(head,knots,'#EAC162',False,'silk','gilt cloud',.5)
        ellipsoid(head,(0,.123,front(0,.123)),(.009,.012,.005),'#F3C458','gilt knot',12,6)
        ellipsoid(head,(0,.123,front(0,.123)+.005),(.006,.008,.003),'#488074','green button',10,5)


def winter_coat(cid,body,c,x,y,neck,height):
    """Open the skirts below the hands. The original weighted sleeves move
    separately through the armholes and carry the same cuff bindings."""
    jade=cid=='baoqin'; scarlet=cid=='daiyu'
    base,lining,trim,braid=[c[k] for k in ('robe','lining','trim','band')]
    if cid=='xiangyun':
        waist=height*.59
        # A short wrap jacket above the second, rose-coloured satin skirt.
        loft(body,[(waist-.130,.165,.122),(waist-.112,.166,.123),(waist-.075,.162,.119),
                   (waist-.025,.147,.107),(waist,.139,.105)],base,'short lined jacket',.018)
        loft(body,[(waist-.157,.169,.127),(waist-.137,.169,.126),(waist-.128,.166,.124)],
             '#DF8B83','rose satin lining',.02)
        loft(body,[(waist-.134,.167,.126),(waist-.113,.168,.125)],braid,'bound hem',.019)
        loft(body,[(waist-.125,.169,.128),(waist-.120,.170,.128)],trim,'gold hem',.021)
        shades=['#C2443A','#EEC759','#7EA773','#427E87','#7F4F87']
        for s in (-1,1):
            for k,shade in enumerate(shades):
                a=.011*k
                strand(body,[(0,waist,.123,.003),(s*(.026+a*.74),waist+.012+a*.48,.115,.004),
                             (s*(.033+a*.66),waist-.013-a*.31,.116,.004),(s*.009,waist-.006,.124,.003)],
                       shade,False,'silk','butterfly bow',.52)
                u=s*(.026+a)
                drop=.19+.018*math.sin(k*2.3)+.025*k
                strand(body,[(s*.004,waist,.127,.002),(u*.9,waist-.066,.130,.005),
                             (u*.73,waist-drop,.134,.004),(u,waist-drop-.031,.134,.007),
                             (u*1.12,waist-drop-.091,.136,.003)],shade,False,'silk','five-colour tassel',.55)
        ellipsoid(body,(0,waist,.13),(.014,.014,.005),trim,'braided knot',12,6)
        return
    # Levels go down from the neckline. The fourth column opens the lapels.
    hem=height*(.135 if jade else .161 if scarlet else .187)
    levels=[(neck-.019,.042,.042,0),(neck-.005,.063,.061,0),
            (neck-.012,.079,.073,0),(y+.029,.117,.098,0),(y+.010,x+.007,.116,0),
            (y-.016,x+.043,.135,0),(y-.049,x+.050,.142,0),
            (y-.086,x+.047,.146,0),(y-.135,x+.027,.149,0),
            (y-.208,x+.018,.152,0),(height*.618,.165,.151,.008),
            (height*.56,.155 if jade else .139,.152,.046),(height*.493,.161 if jade else .136,.156,.116),
            (height*.434,.165 if jade else .139,.166,.182),(height*.366,.192 if jade else .172,.176,.228),
            (height*.303,.226,.191,.283),(height*.249 if jade or scarlet else height*.262,.251,.211,.323),
            (hem+.057,.275,.228,.363),(hem+.039,.279,.229,.37),
            (hem+.031,.281,.230,.377),(hem+.008,.284,.231,.382),
            (hem,.284,.230,.38),(hem+.004,.278,.224,.38)]
    if jade:
        levels=[p for a,b in zip(levels,levels[1:]) for p in (a,tuple((m+n)/2 for m,n in zip(a,b)))]+[levels[-1]]
    # Concentrate samples at both turned facings. Soft vertical flutes
    # break into a wider rhythm toward the free edge.
    half=42 if jade else 26
    u=[0,.055,.071,.096]+[.13+(math.pi-.13)*k/(half-4) for k in range(half-3)]
    angles=u+[math.tau-p for p in reversed(u[:-1])]
    count=len(angles)-1
    points=[];faces=[];shades=[]
    for j,(level,rx,rz,gap) in enumerate(levels):
        t=j/(len(levels)-1)
        for k,p in enumerate(angles):
            a=gap+p*(1-gap/math.pi)
            w=.97+.032*math.cos(a*14+.9*t)+.029*math.sin(a*9-1.3*t)
            ease=1+(w-1)*smooth((t-.22)/.4)
            if jade:
                ease+=.008*math.cos(p*22-.5*j)*smooth(t/.21)
            side,front=math.sin(a),math.cos(a)
            edge=.017*math.cos(8*a)*smooth((t-.5)/.46)
            drop=.076*max(front,0)**4*math.sin(math.pi*min(1,t/.42))**2
            # Behind each arm the back panel fans out. At the front the
            # wrist can swing free without cutting through that panel.
            fan=smooth((.71-level/height)/.22)*smooth((level/height-.22)/.16)
            rear=smooth((-front-.06)/.37)
            width=rx+fan*rear*(.080 if jade else .099)
            points.append((side*width*ease,level+edge-drop,front*rz*ease-.013*t))
            n=len(points)-1
            if j and k:
                faces.append((n-count-2,n-1,n,n-count-1))
                row=(j-1)//(2 if jade else 1);col=min(k-1,count-k)
                shade=base
                if row<3:shade=lining if scarlet else '#174646' if jade else braid
                elif row==3:shade=lining if scarlet else trim
                elif row in (17,19) or col==1:shade=trim
                elif row in (18,20) or col in (0,2):shade=lining if scarlet else braid
                elif row==21:shade=lining
                shades.append(shade)
    coat=mesh('feather cape' if jade else 'lined crane mantle',points,faces,body,base)
    ink=coat.data.color_attributes['Color']
    for f in coat.data.polygons:
        for i in f.loop_indices:
            r,k=divmod(coat.data.loops[i].vertex_index,count+1)
            shade=color(shades[f.index])
            if shades[f.index]==base:
                p=angles[k]
                if jade:
                    feather=math.cos(32*p+math.pi*(r//2))*.5+.5
                    shade=mix(color('#134456'),color('#298563'),.5+.30*math.sin(8*p+r*.35))
                    shade=mix(shade,color('#62AB7F'),feather*.30)
                elif not scarlet:
                    diamond=math.cos(17*p+math.pi*r)
                    shade=mix(color('#373456'),color('#6C6594'),.48+.43*diamond)
                else:
                    shade=mix(color('#A5122C'),color('#D72D34'),.58+.38*math.cos(10*p+.34*r))
            ink.data[i].color=shade
    # Couch drawn threads directly on the triangular cloth grid. Stagger
    # open vanes around the teal mantle, closed diamonds on lotus brocade.
    if not scarlet:
        threads=[];quads=[]
        stride=count+1
        start,stop,step=(9,len(levels)-4,3) if jade else (5,len(levels)-3,2)
        for r in range(start,stop-1,step):
            for k in range(4+(r//step)%2,count-4,3 if jade else 2):
                b=r*stride+k
                path=[b-1,b+stride,b+1]
                if not jade:path.extend([b-stride,b-1])
                for i,v in enumerate(path):
                    a=angles[v%stride]
                    pos=Vector(points[v])+Vector((.0016*math.sin(a),.0006,.0016*math.cos(a)))
                    n=len(threads)
                    h=(.0035 if jade else .0021) if i%2 else .00058
                    threads.extend([pos+Vector((0,h,0)),pos-Vector((0,h,0))])
                    if i:quads.append((n-2,n-1,n+1,n))
        mesh('couched vanes' if jade else 'diamond brocade',threads,quads,body,'#DCBB66' if jade else '#ACA4BB')
    if jade:
        # Fine double rows of chevrons, with alternating bronze tips.
        for row in (29,32):
            path=[]
            for k in range(3,count-2):
                a=angles[k]
                v=Vector(points[(row+k%2)*(count+1)+k])
                path.append(v+Vector((.002*math.sin(a),0,.002*math.cos(a))))
            stroke(body,path,'#C8AE5E',.0016,'embroidered chevrons',sides=5)
    # Gold edging is rolled into the fur, with a second fine piping.
    for r in ([3,4] if not jade else [6,8]):
        path=[]
        for k in range(count+1):
            a=angles[k]
            offset=Vector((math.sin(a)*.002,.0017,math.cos(a)*.002))
            v=Vector(points[r*(count+1)+k])
            path.append(v+offset)
        stroke(body,path,trim,.0015,'gold piping',sides=5)
    # Embroider the curved facing in the same vertex-colour material.
    # Individual buds sit against the local collar, including at the nape.
    stride=count+1
    for k in range(3,count-2,3 if jade else 2):
        a=angles[k]
        v=Vector(points[(7 if jade else 3)*stride+k])
        if not jade:v=v.lerp(Vector(points[4*stride+k]),.54)
        v+=Vector((.0015*math.sin(a),.002,.0015*math.cos(a)))
        for sign in [-1,1]:
            offset=.006*sign
            bud=ellipsoid(body,v+Vector((offset*math.cos(a),0,-offset*math.sin(a))),
                          (.0034,.0056,.0033),braid if jade else '#BD9164' if scarlet else '#76638B','stem stitch',8,4)
            bud.rotation_euler.y=a
            bud.rotation_euler.z=-sign*.7
        ellipsoid(body,v+Vector((0,.003,0)),(.004,.003,.004),lining,'pearl bud',8,4)
    for s in [-1,1]:
        y0=y-.105
        for k in (0,1):
            offset=.011*k
            strand(body,[(0,y0,.151,.004),(s*(.029+offset),y0+.016+offset,.151,.004),
                         (s*(.046+offset),y0,.146,.004),(s*.029,y0-.014-offset,.154,.004),
                         (0,y0,.156,.003)],braid if scarlet else trim,False,'silk','linked cord',.74)
        strand(body,[(0,y0,.155,.003),(s*.016,y0-.052,.157,.004),(s*.023,y0-.119,.162,.004),
                     (s*.028,y0-.133,.164,.008),(s*.03,y0-.198,.165,.004)],
                     '#46867B' if scarlet else trim,False,'silk','pendant braid',.74)
    ellipsoid(body,(0,y0,.158),(.011,.012,.007),trim,'knotted button',10,6)


def fit_sleeve_lining(cloth,around,x,y,z):
    """Fit the hidden return to the draped, outer bell. A separate
    radius and gravity offset for each layer would force the lining
    through the rim where the fabric hangs furthest below the arm.
    The first seven rings (turned wrist hem) stay fixed."""
    centre=Vector((x,y,z))
    verts=cloth.vertices
    for k in range(around):
        def ring(row):return verts[row*around+k].co
        lip=ring(13)-centre
        drop=max(.044,min(.074,lip.y))
        lip.y=0
        wrist=ring(6)-centre;wrist.y=0
        core=wrist.length
        # Leave a visible strip of lining even on a narrow working coat.
        reach=max(core+.014,lip.length)
        lip=lip.normalized()*reach
        opening=wrist.normalized()*(core+.003)
        # Ease the binding under the draped outer contour, ending in
        # a rolled edge. Each radial spoke follows the same drape.
        for row,h,a in [(7,.042,.02),(8,drop+.003,.095),(9,drop+.022,.175),
                        (10,drop+.039,.28),(11,drop+.027,.65),
                        (12,drop+.006,.89),(13,drop,1.)]:
            p=opening.lerp(lip,a)
            ring(row).xyz=(x+p.x,y+h,z+p.z)
        # Keep the three bands visible and the outside smooth. Their
        # inner tangent follows the turned edge instead of the arm axis.
        for row,h,t in [(14,.068,.994),(15,.079,.978),(16,.086,.969),
                        (17,.111,.948),(18,.117,.924)]:
            p=opening.lerp(lip,t)
            ring(row).xyz=(x+p.x,y+h+(drop-.062)*(1-(h-.062)/.07),z+p.z)
        # A long back point can reach the first pleat above the bands.
        # Follow the new tangent into the body of the sleeve.
        for row in (19,20,21,22):
            ring(row).y=max(ring(row).y,ring(row-1).y+.005)
    cloth.update()


def lower_robe(skirt,c,cid,hem,waist_y,waist,high):
    """A quiet wrap front between groups of fan pleats. Small side gores
    open below hand level so that a long gown need not be a scaled tube.
    Dimensions are wardrobe choices in the wearer's unscaled rig space.
    The first and last rings stay at the original ankle and belt."""
    style=c['garment']
    if cid in ('baoyu','zhenbaoyu','qinzhong','jiaqiang','qiguan'):
        cut='young'
    elif style in ('short','jacket','coarse') or cid in ('liuxianglian','jiayun'):
        cut='working'
    elif waist>.174 or cid in ('xuepan','lengzixing','jiashe','jiazhen'):
        cut='broad'
    elif c['portrait'].get('years',0)>.4:
        cut='elder'
    elif style=='court':
        cut='formal'
    else:
        cut='scholar'
    # Radius at the hip, knee and ankle, front and back depth, pleat
    # intake, side seam opening and hem facing. Heavier cloth breaks
    # lower and has fewer, wider pleats than a boy's gauze robe.
    hip,knee,sweep,depth,back,intake,turn,facing={
        'young':   (.160,.191,.238,.139,.146,.018,.031,.026),
        'working': (.157,.180,.209,.135,.147,.012,.039,.038),
        'scholar': (.170,.206,.227,.146,.161,.013,.018,.034),
        'formal':  (.176,.217,.256,.141,.164,.018,.019,.023),
        'elder':   (.186,.243,.266,.155,.175,.022,.011,.036),
        'broad':   (.197,.240,.257,.166,.179,.016,.013,.045),
    }[cut]
    hip+=(waist-.15)*.29
    knee+=(waist-.15)*.38
    spread=waist_y-hem
    width=80 if high else 56
    # Close the underside behind the hem piping in the same mesh.
    rises=[0,.006,facing-.005,facing,.087,.176,.284,.397,.498,.622,.738,.849,.925,.972,1]
    if high:rises+= [.127,.224,.343,.445,.551,.676,.793,.885]
    rises.sort()
    levels=[]
    for u in rises:
        drop=1-u
        w=waist+(hip-waist)*smooth(drop/.30)
        w+=(knee-hip)*smooth((drop-.241)/.54)
        w+=(sweep-knee)*smooth((drop-.583)/.495)
        levels.append((hem+u*spread,w,.1+(.5*(depth+back)-.1)*smooth(drop/.81)))
    obj=loft(skirt,levels,c['robe'],'wrap front and folded side gores',segments=width)
    shade=[]
    light=cut in ('young','formal','working')
    for v in obj.data.vertices:
        row,col=divmod(v.index,width)
        u=rises[row];d=1-u;a=math.tau*col/width
        x,z=math.cos(a),math.sin(a)
        # Retain the flat front where the two rows of stitching meet.
        # Each flank has a pressed return next to a soft billowing ridge.
        side=abs(x)
        theta=math.asin(min(1,side))
        fan=smooth((side-.41)/.295)*smooth(d/.138)
        retreat=.064*math.sin(4*d+1.5*x)+(.096 if light else -.058)*d
        curve=theta-retreat+.033*math.sin(d*8+2*z)*x
        fold=0
        for angle,w in ([(.63,.083),(.92,.087),(1.25,.106)] if light else [(.73,.096),(1.128,.127)]):
            t=(curve-angle)/w
            fold+=.51*math.exp(-.37*(t-1.42)**2)-math.exp(-t*t)
        splay=intake*fan*fold*(.56+.48*d)
        centre=.004*math.sin(6*a+3*d+x)*smooth(d/.18)
        k=math.sin(math.pi*d)
        v.co.x+=x*splay+.0048*k*math.sin(4*d+.6)
        v.co.z+=z*(splay+centre)-.5*(back-depth)*smooth(d/.72)
        # The weighted centre falls lower, clear of the toes. A subtle
        # difference between the two side seams survives the walking pose.
        v.co.y+=d**3*(turn*side**3+.006*(1+math.sin(4*a+.9))-.003*fan*fold)
        shade.append(.93+.21*fan*fold+.053*math.cos(5*a+1.3*d)-.15*smooth((d-.5)/.55))
    attr=obj.data.color_attributes['Color']
    base=color(c['robe'])
    binding=mix(base,color(c['band']),.89)
    piping=mix(binding,color(c['trim']),.49 if style in ('court','round','double') else .12)
    for p in obj.data.polygons:
        row=p.index//width
        ink=piping if row in (0,2) else binding if row==1 else base
        for i in p.loop_indices:
            factor=shade[obj.data.loops[i].vertex_index]
            attr.data[i].color=tuple(min(1,v*factor) for v in ink[:3])+(1.,)
    obj.data.update()
    return obj

def pleated_skirt(skirt,c,cid,hem,waist_y,waist,hip,sy):
    """Tailored skirt with flat overlap panels, folded side widths and a
    continuous turned hem. Coordinates are in the unscaled costume rig.
    Keep the upper hip modest so a lowered hand clears the open pleats."""
    style=c['garment']
    if style in ('cloud','round','imperial','matron','child','coarse','short','jacket','plain'):
        cut=style
    else:
        cut='full' if c['ease']>1.07 else 'narrow'
    if cid in ('miaoyu','nuni'):cut='convent'
    # Fullness at knee and ankle, back drape, height of lifted side,
    # depth of pleats, width of border and number of pleats per flank.
    knee,sweep,train,lift,intake,border,folds={
        'imperial':(.246,.315,.064,.009,.022,.039,4),
        'matron':  (.250,.281,.041,.014,.021,.036,3),
        'round':   (.210,.272,.032,.028,.018,.029,3),
        'cloud':   (.227,.293,.050,.017,.020,.032,4),
        'child':   (.204,.284,.017,.033,.014,.027,3),
        'coarse':  (.201,.213,.009,.032,.011,.025,2),
        'short':   (.175,.218,.013,.029,.014,.016,2),
        'jacket':  (.198,.239,.016,.021,.014,.020,3),
        'convent': (.190,.243,.029,.011,.011,.032,2),
        'plain':   (.197,.226,.016,.014,.013,.017,2),
        'full':    (.222,.259,.028,.013,.017,.025,3),
        'narrow':  (.192,.243,.020,.023,.015,.019,3),
    }[cut]
    bias=(c['ease']-1.)*.25+(c.get('frame',1.)-1.)*.37
    knee=sy*knee*(1+bias)
    sweep=sy*sweep*(1+.54*bias)
    span=waist_y-hem
    width=72 if folds==4 else 60 if folds==3 else 48
    turns=[0,.004,border-.004,border,.071,.118,.179,.260,.344,.435,.541,.633,.735,.803,.884,.953,1]
    levels=[]
    for u in turns:
        d=1-u
        h=hip-.009
        radius=waist+(h-waist)*smooth(d/.187)+(knee-h)*smooth((d-.197)/.455)
        radius+=(sweep-knee)*smooth((d-.494)/.568)
        depth=sy*(.10+.021*smooth(d/.212)+.021*smooth((d-.233)/.77))
        levels.append((hem+u*span,radius,depth))
    obj=loft(skirt,levels,c['skirt'],'folded skirt and brocade facing',segments=width)
    shade=[]
    for v in obj.data.vertices:
        row,col=divmod(v.index,width)
        d=1-turns[row];a=math.tau*col/width
        x,z=math.cos(a),math.sin(a)
        side=abs(x)
        # The folds open away from the two flat centre panels. Each is
        # shallower and narrower at the top, where the sash pins it.
        opening=smooth((side-.406)/.251)*smooth(d/.229)
        angle=math.asin(side)+.057*x*math.sin(d*5+z)+.035*math.cos(5*d+2*z)
        spacing=.987/folds
        roll=0
        for i in range(folds):
            t=(angle-.602-i*spacing)/(spacing*.272)
            roll+=.54*math.exp(-.39*(t-1.46)**2)-math.exp(-t*t)
        fold=opening*roll
        splay=intake*fold*(.51+.49*d)
        weight=smooth((d-.33)/.57)
        v.co.x+=x*splay+weight*(.005*math.sin(d*6+x*1.2)+bias*.038)
        v.co.z+=z*splay-train*weight*max(0,-z)**2
        v.co.z+=z*(1-opening)*smooth(d/.22)*(.003+.018*side**2)
        # The moss-path fall exposes the back ankle during the long
        # right step. Its folded hem needs its full depth below the calf.
        turn=(.003*side**4 if cid=='liulaolao' else
              lift*side**3+.0041*(1+math.cos(4*a+.65))-.003*fold)
        v.co.y+=d**3*turn
        if c.get('period')=='baoqin-winter':v.co.x*=1-.26*smooth((v.co.y-.26)/.43)
        shade.append(.968+.26*fold+.036*math.sin(6*a+1.7*d)-.113*d*d)
    # The border and underturn share the pleated mesh, including the
    # raised outside hem. A separate cylindrical strip would cut its folds.
    base=color(c['skirt']);lining=color(c['lining'])
    band=color(c['band'])
    ink=obj.data.color_attributes['Color']
    for p in obj.data.polygons:
        row=p.index//width
        tint=lining if row in (0,2) else band if row==1 else base
        for i in p.loop_indices:
            light=shade[obj.data.loops[i].vertex_index]
            ink.data[i].color=tuple(min(1,v*light) for v in tint[:3])+(1.,)
    obj.data.update()
    return obj


def build(cid,c,high):
    root=empty(cid);root['agentId']=cid;root['artisticInterpretation']=c['motif'];root['detailLevel']='high' if high else 'low'
    root['faceIdentity']=c['anatomy'].get('identity',{})
    root['actorName']=c['name']
    snow=c.get('period')=='baoyu-snow'
    winter=c.get('period','').endswith('-winter')
    body=empty(cid+'_body',root);skirt=empty(cid+'_skirt',body)
    if cid=='baoyu':
        c=copy.deepcopy(c)
        c.update(skin='#E9BDA2',garment='double',band='#762E3F',trim='#E0B267',
                 lining='#9FCDB4',ease=1.08,pattern='cloud')
        c['face'].update(brow='#493032',lip='#AE4D4F',browThickness=.95)
        c['portrait'].update(taper=.130,slant=.060,shorten=.010,browTilt=.015,smile=.0025,arch=-.17,drop=.014,
                             eyeWidth=1.12,aperture=1.23,spacing=.0005,nose=-.002,jawLength=.968,
                             lipWidth=.94,cheek=.0035)
    if snow:
        c.update(skin='#DBA78A',robe='#DBD3BD',trim='#C9BCAA',band='#93826D',lining='#E6DDBE',
                 garment='double',pattern='plain',ease=1.03)
        c['portrait'].update(cheek=.0006,smile=.0001,aperture=.94,taper=.14)
        c['face'].update(brow='#3B2F31',browThickness=.93,lip='#944C4A')
    elif c.get('period')=='zhenshiyin-dao':
        c=copy.deepcopy(c)
        c.update(robe='#AEB7AE',skirt='#7B8680',trim='#E6DCC2',band='#576258',lining='#D2CEB6',
                 garment='plain',hairStyle='dao',pattern='plain',ease=1.21)
    elif c.get('period')=='jialian-ceremony':
        c=copy.deepcopy(c)
        c.update(robe='#D9D7CC',skirt='#A4AAA1',trim='#F4EFDA',band='#677670',lining='#C1C9C1',
                 garment='crossed',hairStyle='plain-tie',pattern='plain',ease=1.02,shoe='#343C39')
    elif c.get('period')=='youerjie-ceremony':
        c=copy.deepcopy(c)
        c.update(robe='#BD3B3F',skirt='#872637',trim='#E6BC72',band='#6A202E',lining='#DE9B59',
                 garment='double',hairStyle='flower-bun',fringe='calm',pattern='plum',ease=1.16,
                 stone='#C43443',shoe='#882A38')
    elif winter:
        c=copy.deepcopy(c)
        c.update(zip(('robe','lining','trim','band','skirt'),WINTER_PALETTE[cid]))
        c.update(garment='short' if cid=='xiangyun' else 'double',ease=1.08 if cid=='xiangyun' else 1.17,
                 pattern='dragon' if cid=='xiangyun' else 'plain')
    elif c.get('period'):
        c=copy.deepcopy(c)
        c['portrait'].update(child=True,shorten=.005,drop=.006)
        if cid=='daiyu':
            c['portrait'].update(width=.005,eyeWidth=1.02,aperture=1.13,spacing=.0008,nose=-.002,jawLength=.90,lipWidth=.90,cheek=.004,taper=.137,browTilt=-.109)
            c['face'].update(browThickness=.74,lip='#AC5656')
            c['hairStyle']='loops'
            c.update(fringe='willow',trim='#D6DFC5',lining='#A8CCBA')
        elif cid=='xiangling':
            c['portrait'].update(child=False,jawLength=.86,cheek=.006,width=.002,aperture=1.15,taper=.124,drop=.018)
            c.update(hairStyle='twin',fringe='sweep',garment='short',band='#975548',robe='#EBBC7D',skirt='#6B4245',pattern='plum')
        elif cid=='baoyu':
            c['portrait'].update(jawLength=.87,aperture=1.25,taper=.121,browTilt=.023,cheek=.0056)
            c.update(robe='#C45450',skirt='#204050',band='#304754',trim='#D8AD5A',lining='#EBBDAA',shape={'shoulder':.94})
            c['face'].update(browThickness=1.03,brow='#33242B',lip='#B94E4F')
            if c.get('period')=='baoyu-home':
                c.update(hairStyle='house',robe='#DA7575',band='#A63B46',trim='#E9C591',pattern='plum')
    if c.get('period'):
        root['periodVariant']=c['period']
        root['periodHeightM']=EXTRAS['periodVariants'][c['period']]['heightM']
        root['artisticInterpretation']=EXTRAS['periodVariants'][c['period']]['basis']
    anatomy=Anatomy(cid,c);skinmat=MATS['skin']
    height=c['anatomy']['height'];sy=height/1.7
    shoulder_y=anatomy.joints['joint-l-shoulder'].y
    shoulder_x=anatomy.joints['joint-l-shoulder'].x
    extra='base' in c
    neck_y=anatomy.joints['joint-neck'].y-(.023 if cid=='baoyu' else (.023 if extra else 0))
    waist_y=height*.59;hem_y=height*(.125 if c.get('period')=='baoyu-home' else .045)
    if cid in ('nier','jinrong','jiajun'):hem_y=.278 if cid=='nier' else .168
    short_coat=cid in ('baner','huoqi','caiming','fangguan','baoyong','xinger')
    if short_coat:
        hem_y=height*{'baner':.326,'huoqi':.259,'caiming':.309,'fangguan':.37,'baoyong':.30,'xinger':.285}[cid]
    male=c['anatomy']['gender']>.5;segments=80 if high else 48
    # The garments fit a measured MPFB torso; 15–25 mm wearing ease.
    chest=shoulder_x*(1.00 if male else 1.05)
    waist=shoulder_x*.82;hip=shoulder_x*1.08
    waist*=c.get('frame',1.)
    chest*=c.get('frame',1.)
    style=c.get('garment')
    rich=style in ('matron','imperial','cloud','court','round')
    jacket_hem=waist_y if male else height*.50
    profiles=[(jacket_hem,hip,.112*sy),(waist_y,waist,.092*sy),(height*.68,chest*.95,.11*sy),(shoulder_y-.035,chest,.096*sy),(shoulder_y+.025,chest*.84,.081*sy),(neck_y-.012,.061*sy,.055*sy)]
    if male or extra:
        profiles=profiles[1:];profiles[0]=(waist_y,waist,.10*sy)
        profiles[-3]=(shoulder_y-.036,chest*1.01,.109*sy)
        profiles[-2]=(shoulder_y-.002,chest*.91,.092*sy)
        profiles.insert(-1,(shoulder_y+.012,chest*.83,.086*sy))
        profiles.insert(-1,(shoulder_y+.026,chest*.67,.077))
        profiles.insert(-1,(max(shoulder_y+.027,neck_y-.023),.072,.064))
        profiles.insert(1,tuple(.58*a+.42*b for a,b in zip(profiles[0],profiles[1])))
    robe_surface=loft(body,profiles,'#305269' if c.get('period')=='baoyu-formal' else c['robe'],'Ming fitted cross-collar upper robe',.009,segments=segments)
    if male or extra:
        # Slightly different tension either side of the sash. Leave the
        # chest, lapels, shoulders and both sleeve attachments unchanged.
        cloth=robe_surface.data
        for v in cloth.vertices:
            a=math.tau*(v.index%segments)/segments
            h=(v.co.y-waist_y)/max(.01,shoulder_y-waist_y)
            pull=smooth(h/.22)*smooth((.74-h)/.42)*smooth((abs(v.co.x)-.045)/.044)
            pleat=.77*math.sin(a*11+h*4.8)+.44*math.cos(a*7-3.2*h)
            v.co.x+=.0038*math.cos(a)*pleat*pull
            v.co.z+=.0049*math.sin(a)*pleat*pull
        cloth.update()
    if c.get('period')=='baoqin-winter':
        for v in robe_surface.data.vertices:v.co.z*=.76
        robe_surface.data.update()
    robe_bvh=BVHTree.FromPolygons([v.co for v in robe_surface.data.vertices],[list(p.vertices) for p in robe_surface.data.polygons])
    def garment_band(points,width,shade,name):
        dense=[]
        for p,q in zip(points,points[1:]):
            for k in range(16):
                v=Vector(p).lerp(Vector(q),k/16)
                hit=robe_bvh.ray_cast(Vector((v.x,v.y,1)),Vector((0,0,-1)),2)
                if hit[0] is not None:v.z=hit[0].z+.005
                dense.append(v)
        v=Vector(points[-1])
        hit=robe_bvh.ray_cast(Vector((v.x,v.y,1)),Vector((0,0,-1)),2)
        if hit[0] is not None:v.z=hit[0].z+.005
        dense.append(v);return cloth_band(body,dense,width,shade,name)
    # The under-collar disappears under the left front panel. The visible
    # overlap continues to the wearer's right side, never two dangling bands.
    if extra or male:
        if c.get('period')!='baoqin-winter':fitted_neckline(body,c,robe_bvh,profiles,shoulder_y,waist_y,shoulder_x)
    else:
        crossing=(0,shoulder_y-.035,.10*sy)
        garment_band([(-.044*sy,neck_y-.010,.05*sy),(-.051*sy,neck_y-.052,.069*sy),crossing],.018*sy,c['lining'],'underlapping collar')
        garment_band([(.044*sy,neck_y-.010,.05*sy),(.051*sy,neck_y-.052,.069*sy),crossing,(-chest*.85,shoulder_y-.18,.08*sy)],.020*sy,c['lining'],'right fastening collar')
    if short_coat:
        # A separate pair of walking trousers remains under the wrap front.
        # The lowest ring must stay below both thighs even with a lifted foot.
        skirt_width=hip+.022
        lower=loft(skirt,[(hem_y,skirt_width,.134*sy),(hem_y+.028,skirt_width,.133*sy),
                          ((waist_y+hem_y)/2,hip+.009,.121*sy),(waist_y-.052,waist+.024,.109*sy),
                          (waist_y,waist,.10*sy)],c['robe'],'short wrap jacket',.029,segments=segments)
        loft(skirt,[(hem_y,skirt_width+.002,.136*sy),(hem_y+.022,skirt_width+.002,.135*sy)],
             c['band'],'jacket facing',.029,segments=segments)
    elif male:
        lower=lower_robe(skirt,c,cid,hem_y,waist_y,waist,high)
        if cid=='baoyu' and not snow:
            # Wrapped roselles in two alternating sizes, from the centre
            # outward to both shoulder seams. Project separately onto the
            # front and the back rather than repeating flat floating beads.
            for sign in [-1,1]:
                for row in range(7):
                    y=waist_y+.05+row*.044
                    for col in range(-3,4):
                        x=col*.042+(row%2)*.021
                        if abs(x)>.129:continue
                        if sign>0 and (abs(x)<.019 or abs(x-.38*(y-waist_y-.254))<.029):continue
                        points=[];quads=[]
                        for k in range(23):
                            a=k*math.tau/22
                            r=(.014 if (row+col)%2 else .010)*(.79+.21*math.cos(4*a))
                            for radius in (r-.0012,r+.0003):
                                px=x+radius*math.cos(a);py=y+radius*math.sin(a)
                                hit=robe_bvh.ray_cast(Vector((px,py,sign)),Vector((0,0,-sign)),2)[0]
                                if hit is not None:points.append(hit+Vector((0,0,.00092*sign)))
                            if k:quads.append((2*k-2,2*k,2*k+1,2*k-1))
                        if len(points)==46:
                            if sign>0:quads=[tuple(reversed(f)) for f in quads]
                            mesh('roselle damask',points,quads,body,'#B6534B' if (row+col)%2 else '#AF504A')

    elif extra:
        lower=pleated_skirt(skirt,c,cid,hem_y,waist_y,waist,hip,sy)
    if extra or male:
        if short_coat:
            attr=lower.data.color_attributes['Color']
            base=color(c['robe'])
            for loop in lower.data.loops:
                v=lower.data.vertices[loop.vertex_index].co
                a=math.atan2(v.z,v.x)
                light=.96+.14*math.cos(15*a+.15*v.y)+.07*math.sin(24*a-.3*v.y)-.12*(1-v.y)
                attr.data[loop.index].color=tuple(min(1,b*light) for b in base[:3])+(1.,)
        if cid=='fangguan':
            # Three satin colours meet at the seams of a water-field jacket.
            # The small pieces use the cloth's own corners, with no decal maps.
            blocks=[color(c['robe']),color('#764152'),color('#C58074')]
            for piece in [robe_surface,lower]:
                ink=piece.data.color_attributes['Color']
                for p in piece.data.polygons:
                    row,col=divmod(p.index,segments)
                    index=(row+col//4+(col//8)*(row%2))%3
                    for i in p.loop_indices:ink.data[i].color=blocks[index]
        if cid=='baner':
            # A mended corner follows the curved front, including the stitches.
            surface=BVHTree.FromPolygons([v.co for v in lower.data.vertices],[list(p.vertices) for p in lower.data.polygons])
            def patch(u,v):
                hit=surface.ray_cast(Vector((-.134+.078*u,hem_y+.068+.091*v-.012*u,.3)),Vector((0,0,-1)),.32)[0]
                return hit+Vector((0,0,.002))
            mesh('stitched cotton patch',[patch(i/6,j/6) for j in range(7) for i in range(7)],
                 [(j*7+i,j*7+i+1,j*7+i+8,j*7+i+7) for j in range(6) for i in range(6)],skirt,'#93613C')
            for k in range(5):
                for fn in [lambda t:(t,.07),lambda t:(t,.93),lambda t:(.07,t),lambda t:(.93,t)]:
                    stroke(skirt,[patch(*fn((k+t)/5))+Vector((0,0,.001)) for t in (.25,.75)],
                           c['trim'],.0014,'darning thread',sides=4)
        ornament_robe(body,skirt,c,robe_bvh,lower,waist_y,hem_y,high)
    if extra or c.get('period')=='baoyu-formal':outer_panels(cid,c,body,robe_bvh,lower,neck_y,waist_y,shoulder_y)
    sash=loft(body,[(waist_y+h,waist+.016,.114*sy) for h in [-.025,-.019,.019,.025]],c['trim'],'woven sash',segments=48)
    if extra or male:
        ink=sash.data.color_attributes['Color']
        for p in sash.data.polygons[48:96]:
            for i in p.loop_indices:
                ink.data[i].color=mix(color(c['band']),color(c['trim']),.28 if rich and p.index%3==1 else .06)
    if cid in ('shuirong','qiguan'):
        accent='#933535' if cid=='shuirong' else '#C8D58C'
        for p in sash.data.polygons[48:96]:
            for i in p.loop_indices:ink.data[i].color=color(accent)
        if cid=='qiguan':
            for j in range(2):
                points=[(.110-.038*t+.028*math.sin(5*t+j*.75),waist_y-.011-t*(.26-.035*j),.088+.039*t-.003*j) for t in [i/22 for i in range(23)]]
                cloth_band(skirt,points,.038-.011*j,accent if j==0 else '#A0BC74','pine-pollen sash')
            ellipsoid(body,(.124,waist_y,.079),(.018,.025,.017),accent,'sash knot',10,6)
    if c.get('period')=='jialian-ceremony':
        needle=BVHTree.FromPolygons([v.co for v in lower.data.vertices],[list(p.vertices) for p in lower.data.polygons])
        for side in [-1,1]:
            tail=[]
            for j in range(24):
                t=j/23
                x=-.063+side*(.009+.027*t)+.007*math.sin(t*5)
                y=waist_y-.018-t*(.286+side*.035)
                point=needle.ray_cast(Vector((x,y,.4)),Vector((0,0,-1)),.42)[0]
                tail.append(point+Vector((0,0,.006+.012*(1-t)**5)))
            cloth_band(skirt,tail,.026,c['band'],'plain sash ends')
        ellipsoid(body,(-.063,waist_y-.004,.111),(.027,.025,.012),c['band'],'plain sash knot',16,8)
    if cid in ('lengzixing','jiaqiang','jiashe','yousanjie','shuirong','xiping','xiashouzhong'):
        for side in [-1,1]:
            for j in range(3):
                angle=(.30+.23*j)*side
                centre=Vector(((waist+.019)*math.sin(angle),waist_y,(.114*sy+.002)*math.cos(angle)))
                ellipsoid(body,centre,(.012,.014,.008),c['trim'],'belt buckle',8,5)
                ellipsoid(body,centre+Vector((.002*side,0,.006)),(.008,.009,.004),'#9AB1A1' if cid!='lengzixing' else '#AF5526','belt cabochon',8,4)
    if cid in ('mingyan','lishier','menzi','liuxianglian','xinger','caiming','baner','fangguan'):
        for side in [-1,1]:
            for j in range(2):
                stroke(skirt,[(side*(.032+k*.004),waist_y-.006-k*.009-j*.008,.118-.0005*k) for k in range(13)],c['band'] if j==0 else c['trim'],.004 if j==0 else .0015,'cloth belt ties',sides=5)
    for side,label in [(-1,'left'),(1,'right')]:
        leg=empty(cid+'_'+label+'Leg',body,(side*.080*sy,.66*sy,0))
        if snow:
            anatomy.foot(leg,side,skinmat,color(c['skin']))
        else:
            loft(leg,[(-.631*sy,.036*sy,.044*sy),(-.597*sy,.034*sy,.042*sy),
                      (-.565*sy,.031*sy,.036*sy),(-.477*sy,.041*sy,.047*sy)],
                 '#53483F' if male else '#E2D2B8','cloth gaiter',center=(0,0,.013*sy),segments=16)
            if cid in ('nier','jinrong','jiajun'):
                loft(leg,[(-.611,.042,.051),(-.599,.044,.056),(-.550,.042,.055),(-.510,.055,.061),
                          (-.469,.052,.059),(-.426,.065,.068),(-.350,.073,.077)],c['skirt'],'bound cotton trouser',.052,segments=24)
                for j in range(3):
                    stroke(leg,[(.050*math.cos(i*math.tau/24),-.590+j*.022+.010*math.cos(i*math.tau/24),.058*math.sin(i*math.tau/24)) for i in range(25)],c['band'],.004,'cotton ties','silk',5)
            if short_coat:
                loose=cid in ('fangguan','baner','caiming')
                width=.069 if loose else .046
                trouser=loft(leg,[(y*sy,r*sy,d*sy) for y,r,d in [(-.59,width,.07),(-.572,width,.07),
                    (-.502,width+.002,.064),(-.414,.073,.078),(-.33,.075,.08),(-.26,.077,.08),
                    (-.175,.072,.077),(-.105,.077,.082),(.033,.08,.09)]],c['skirt'],'walking trouser',.054,segments=24)
                if not loose:
                    for j in range(4):
                        stroke(leg,[(.051*sy*math.cos(i*math.tau/24),(-.580+j*.023+.009*math.cos(i*math.tau/24))*sy,
                                      .071*sy*math.sin(i*math.tau/24)) for i in range(25)],c['band'],.004,'leg binding',sides=5)
                elif cid=='fangguan':
                    # Small blossoms on each separate trouser follow the leg.
                    probe=BVHTree.FromPolygons([v.co for v in trouser.data.vertices],[list(p.vertices) for p in trouser.data.polygons])
                    for row in range(5):
                        for col in range(4):
                            a=(col+.5*(row%2))*math.pi/2
                            direction=Vector((math.sin(a),0,math.cos(a)))
                            y=(-.542+row*.098)*sy
                            pos=probe.ray_cast(Vector((0,y,0))+direction*.15,-direction,.13)[0]
                            if pos is None:continue
                            pos+=direction*.002
                            across=Vector((direction.z,0,-direction.x))
                            petal=[pos]+[pos+(across*math.sin(t*math.pi/5)+Vector((0,math.cos(t*math.pi/5),0)))*(.013 if t%2 else .006) for t in range(10)]
                            mesh('damask flower',petal,[(0,1+(t+1)%10,t+1) for t in range(10)],leg,'#EFB2A3')
            if c.get('period')=='baoyu-home':
                loft(leg,[(-.607,.046,.054),(-.594,.043,.049),(-.567,.051,.057),(-.524,.059,.060),(-.412,.061,.066)],'#BBB36C','pale damask trouser',.036,segments=24)
                for y in [-.592,-.578]:
                    stroke(leg,[(.047*math.cos(i*math.tau/24),y,.056*math.sin(i*math.tau/24)) for i in range(25)],'#8E5638',.002,'trouser binding','silk',5)
            shoe_ink='#973638' if c.get('period') in ('baoyu-home','daiyu-winter') else '#87533D' if c.get('period')=='xiangyun-winter' else c.get('shoe','#353230')
            shoe=ellipsoid(leg,(0,-.625*sy,.06*sy),(.046*sy,.033*sy,.116*sy),shoe_ink,'cloth shoe',24,12)
            if cid=='shadajie':
                shoe.scale.x*=1.16
                shoe.scale.z*=1.1
            if c.get('shoe'):
                # Trace the top of the actual ellipsoid, including wider shoes.
                vamp=[]
                for i in range(-9,10):
                    u=i/12
                    v=.70-.93*u*u
                    surface=Vector((u,math.sqrt(1-u*u-v*v),v))
                    vamp.append(shoe.location+Vector(tuple(a*b for a,b in zip(surface,shoe.scale))))
            else:
                vamp=[(-.035*sy,-.603*sy,.073*sy),(0,-.59*sy,.147*sy),(.035*sy,-.603*sy,.073*sy)]
            stroke(leg,vamp,c['lining'],.002,'shoe embroidered vamp',sides=5)
        arm=empty(cid+'_'+label+'Arm',body,(side*shoulder_x,shoulder_y,anatomy.joints['joint-l-shoulder'].z))
        upper=(anatomy.joints['joint-l-shoulder']-anatomy.joints['joint-l-elbow']).length
        fore_length=anatomy.fore_length
        fore=empty(cid+'_'+label+'Forearm',arm,(0,-upper,0))
        fore['handAnchorY']=-fore_length-.065
        hand=anatomy.hand(fore,side,skinmat,color(c['skin']),high)
        hand.rotation_euler.y=side*math.pi/2
        arm.rotation_euler.z=side*.075
    if not male and not extra:
        for obj in list(root.children_recursive):
            if obj.type=='MESH' and 'Hand' not in obj.name and 'shoe' not in obj.name and 'gaiter' not in obj.name:
                bpy.data.objects.remove(obj,do_unlink=True)
        for part in ['leftArm','rightArm']:bpy.data.objects[cid+'_'+part].rotation_euler.z=0
        rig,panels=install_ming_clothing(cid,anatomy,body,high)
        # Tuck the old neckline behind the fitted standing collar.
        for obj in panels:
            for v in obj.data.vertices:
                x,y,z=v.co
                if z<-.022 and y>neck_y-.064:
                    v.co.y-=.012*smooth((-z-.022)/.016)*smooth((y-neck_y+.064)/.043)
            obj.data.update()
        # A matching underlayer behind the wide side pleats closes the
        # occasional gaps between separate panels on the mobile pattern.
        points=[];faces=[]
        for item in panels:
            first=len(points)
            points.extend([v.co for v in item.data.vertices])
            faces.extend([[i+first for i in p.vertices] for p in item.data.polygons])
        probe=BVHTree.FromPolygons(points,faces)
        verts=[];quads=[];count=48
        for j in range(8):
            y=.066+(height*.48-.066)*j/7
            for i in range(count):
                a=math.tau*i/count
                normal=Vector((math.sin(a),0,math.cos(a)))
                # Probe from the inside. The outside hit can be a
                # ribbon or a ridge, well beyond the inner return of a
                # neighbouring pleat. Allow for interpolation between rows.
                contact=probe.ray_cast(Vector((0,y,0)),normal,.34)[0]
                distance=contact.dot(normal) if contact is not None else .106
                verts.append(Vector((0,y,0))+normal*(distance-.027))
                if j:
                    k=(j-1)*count
                    quads.append((k+i,k+(i+1)%count,k+count+(i+1)%count,k+count+i))
        under=mesh('pleat underlining',verts,quads,body,{'daiyu':'#294C45','baochai':'#543F31','wangxifeng':'#562437'}[cid])
        # Treat the lining, pleats and hanging front ribbons as one cut.
        # Below the hands the gauze sways left, Baochai's heavier skirt
        # breaks over the back and Xifeng's closer-fitting skirt flares
        # abruptly above the shoes. The source topology and UVs stay put.
        swing,knee,sweep,trail,turn={
            'daiyu':     (-.018,-.037,.058,.016,.020),
            'baochai':   (.005,.073,.044,.033,.010),
            'wangxifeng':(.010,-.058,.113,.027,.017),
        }[cid]
        for part in [under,*panels]:
            for v in part.data.vertices:
                x,y,z=v.co
                fall=smooth((.382-y/height)/.36)
                if not fall:continue
                side=min(1,abs(x)/.198)
                v.co.x=x*(1+knee*math.sin(math.pi*fall)+sweep*fall**3)+swing*fall**1.6
                v.co.z-=trail*fall*smooth(-z/.13)
                v.co.y+=turn*fall**2*side**3*(1+.22*math.sin(22*z+6*x))
            part.data.update()
        if winter:
            # Take in the inner pleats near the hanging thumb, leaving the
            # shoulder, root scale and hand driver coordinates untouched.
            for part in [under,*panels]:
                for v in part.data.vertices:
                    h=v.co.y/height
                    v.co.x*=1-.29*smooth((.66-h)/.14)*smooth((h-.28)/.115)
                part.data.update()
    else:
        rig=create_cloth_rig(cid,anatomy,body)
    # The original sleeved personas retain the imported jacket. All visible
    # arms share one continuous pattern and carry the same motion weights.
    garment=dict(c)
    if not male and not extra:
        tint,edge,binding,cut={
            'daiyu':('#D7E6DB','#56887F','#E6CEB2',1.13),
            'wangxifeng':('#CB7978','#773043','#E7BB7C',1.05),
            'baochai':('#F4E7CD','#9E7754','#E8C68F',1.23)
        }[cid]
        loft(body,[(shoulder_y-.205,shoulder_x*.62,.056),(shoulder_y-.112,shoulder_x*.77,.061),
                   (shoulder_y-.041,shoulder_x*.91,.056),(shoulder_y+.009,shoulder_x*.80,.044),
                   (shoulder_y+.022,shoulder_x*.47,.044)],tint,'inset sleeve lining',segments=40)
        if not winter:garment.update(garment='cloud',robe=tint,band=edge,trim=binding,ease=cut,lining=binding)
    for side,label in [(-1,'left'),(1,'right')]:
        # One connected shoulder-to-wrist surface, with no elbow caps/seam.
        count=43 if high else (26 if male or extra else 19)
        around=56 if high else 24
        length=upper+fore_length-.0115
        levels=[]
        style=garment.get('garment')
        wide=style in ('cloud','imperial','round','matron','court','plain')
        narrow=style in ('short','jacket','coarse')
        stately=style in ('matron','court','imperial') and c['portrait'].get('years',0)>.38
        boy=cid in ('baoyu','zhenbaoyu','qinzhong')
        fall=.038 if stately else .033 if wide else .011 if narrow else .023
        for j in range(count+1):
            t=(j/count)**1.3;distance=-.028+(length+.028)*t
            radius=(.067 if male else .057)*sy*garment.get('ease',1.)*(.88+.14*math.sin(math.pi*t)+.22*t)
            radius*=.20+.80*math.sin(min(1,t/.155)*math.pi/2)**.63
            if distance>length-.14:break
            radius*=1+(.32 if wide else -.1 if narrow else .12)*t*t
            levels.append((shoulder_y-distance,radius,radius*1.05))
        # The turned-back outer sleeve, lining and narrow undersleeve
        # fold into one connected skinned mesh with distinct edges.
        size=(.067 if male else .053)*sy*garment['ease']
        outer=size*(1.37 if style=='court' else 1.51 if wide else .95 if narrow else 1.22)
        # An open bell turns back on itself. The darker tucked-in lining
        # appears behind a gathered wrist binding, not on a flat end cap.
        cuff=min(size*.78,.042*sy)
        for dist,r in [(.135,outer*.93),(.117,outer*.96),(.111,outer*.975),(.086,outer),
                       (.079,outer*1.012),(.068,outer*1.018),(.062,outer*1.02),
                       (.067,outer*.977),(.107,size*.86),(.043,cuff*1.15),(.021,cuff),
                       (.015,cuff*1.01),(.0,cuff*1.012),(.001,cuff*.915),
                       (.004,cuff*.83),(.007,cuff*.67),(.009,cuff*.47)]:
            levels.append((shoulder_y-length+dist,r,r*1.04))
        # Count outwards from the wrist. Three additional rows let the
        # lining turn under the lip before reaching the gathered cuff.
        levels.reverse()
        inset=3 if male or extra else 0
        if inset:
            levels[8:8]=[(shoulder_y-length+d,cuff*r,cuff*r*1.04) for d,r in [(.060,1.28),(.095,1.29)]]
            # Build the flared inner shell in two steps. The near seam
            # reflects light from the turned rim; the inset stays dark.
            levels.insert(11,(shoulder_y-length+.094,outer*.908,outer*.948))
        # The extra lining rows inherit the shading and drape of their
        # neighbours. The imported fittings keep the original ring count.
        def pattern_row(row):
            if not inset or row<8:return row
            return 7 if row<10 else max(8,row-inset)
        obj=loft(body,levels,garment['robe'],cid+'_'+label+'_continuousSleeve',.008,
                 center=(side*shoulder_x,0,anatomy.joints['joint-l-shoulder'].z),segments=around)
        body_group=obj.vertex_groups.new(name=cid+'_clothBody')
        arm_group=obj.vertex_groups.new(name=cid+'_cloth_'+label+'Arm')
        fore_group=obj.vertex_groups.new(name=cid+'_cloth_'+label+'Forearm')
        for v in obj.data.vertices:
            distance=shoulder_y-v.co.y
            w=smooth((distance-upper+.085)/.17)
            # In a raised sleeve the underside falls behind the wrist. Keep
            # the shoulder and the lower edge on the original rig axes.
            row,col=divmod(v.index,around)
            row=pattern_row(row)
            angle=math.tau*col/around
            u=math.cos(angle)*side;z=math.sin(angle)
            hang=smooth((distance-.049)/.133)
            bell=smooth((row-7)/2)*smooth((distance-upper+.025)/.161)
            phase=.62*side+distance*8.6+.53*math.sin(distance*17)
            ripple=.48*math.sin(6*angle+phase)+.35*math.cos(4*angle-.7*phase)+.17*math.sin(9*angle-.85*phase)
            gather=math.exp(-((distance-upper)/.078)**2)
            fold=math.sin(61*(distance-upper)+angle*side+2.4*z)
            wave=(.044*ripple+gather*(.078*fold-.032))*hang
            wave+=(.014*math.cos(4*angle+.7)-.008*math.sin(6*angle))*(1-hang)
            x0=side*shoulder_x
            z0=anatomy.joints['joint-l-shoulder'].z
            v.co.x=x0+(v.co.x-x0)*(1-.084*bell+wave)
            v.co.z=z0+(v.co.z-z0)*(1+.081*bell+wave)-outer*.069*bell*(1-z)
            if row>=8 and inset:
                # The outer fold follows the back of the ulna as the
                # forearm rises. Pull the outer opening diagonally down
                # and away from the thumb. Never move the bound wrist.
                lining=smooth((row-8)/2)
                drop=smooth((distance-upper+.082)/.178)*lining
                weight=(.5-.5*z)**1.32
                trail=weight*drop
                tension=hang*smooth((row-13)/4)*(.55+.45*gather)
                dart=math.sin(39*distance+side*2*angle+3.2*z+1.4*math.sin(3*angle+.34))
                ridge=math.exp(-((dart+.79)/.24)**2)
                crease=tension*(.0038*dart-.006*ridge)
                v.co.x+=side*u*(crease-(.009 if boy else .003)*drop)
                v.co.z+=crease*z-fall*trail
                v.co.y+=drop*fall*(.16*z-.11*weight)
            if male or extra:
                # Carry the diagonal line from the neck over the sleeve
                # head and break the sharp outside point below it.
                cap=smooth((distance+.014)/.045)*smooth((.16-distance)/.103)
                v.co.y-=.011*cap*smooth((u+.04)/.91)
                v.co.x-=side*.006*cap*smooth((u-.13)/.63)
            if row>=8:
                v.co.y+=hang*(.0047*math.sin(3*angle+.48)*bell+.004*ripple-.006*u*gather)
            elif row<=7:
                v.co.x=x0+(v.co.x-x0)*.952
                v.co.z+=.002*sy
            shoulder_blend=1-smooth((distance+.029)/.085)
            v.co.x-=side*(shoulder_blend*.040+.010*math.sin(math.pi*max(0,min(1,distance/upper))))
            v.co.y-=.032*max(0,min(.9,(abs(v.co.x)-.10)/.13))*shoulder_blend
            v.co.z-=.014*(1-w)
            if cid=='baoyu':
                v.co.y-=.009*shoulder_blend
                flare=smooth((distance-upper-.012)/.095)*smooth((length-.051-distance)/.025)
                v.co.z-=.018*flare*max(0,min(1,(.08-v.co.z)/.14))
                v.co.y-=.017*flare*max(0,min(1,(.08-v.co.z)/.14))
            if not extra and not male:
                v.co.y-=.015*shoulder_blend
                v.co.x-=side*.012*smooth((.124-distance)/.10)
                flare=smooth((distance-upper-.008)/.108)*smooth((length-.040-distance)/.022)
                v.co.z-=.022*flare*max(0,min(1,(.08-v.co.z)/.13))
                v.co.y-=.020*flare*max(0,min(1,(.08-v.co.z)/.13))
            # Keep the cap seated under the collar as the arm abducts.
            # The lower sleeve reaches the anatomical hinge at full weight.
            # Round off the outside shoulder point. This deformation ends
            # before the elbow blend, so it never shortens the cuff.
            edge=smooth((abs(v.co.x)-shoulder_x+.018)/.074)
            v.co.y-=(.022 if male else .013)*edge*(1-smooth((distance-.018)/.079))
            cap=1-smooth((distance-.019)/.135)
            shoulder_blend+=cap*(1-shoulder_blend)
            body_group.add([v.index],shoulder_blend,'REPLACE')
            arm_group.add([v.index],(1-w)*(1-shoulder_blend),'REPLACE');fore_group.add([v.index],w*(1-shoulder_blend),'REPLACE')
        if inset:
            fit_sleeve_lining(obj.data,around,side*shoulder_x,shoulder_y-length,
                               anatomy.joints['joint-l-shoulder'].z+.002*sy)
        # A woven cuff belongs to this same surface and skin, not a second arm segment.
        attr=obj.data.color_attributes['Color']
        for loop in obj.data.loops:
            distance=shoulder_y-obj.data.vertices[loop.vertex_index].co.y
            # Woven folds remain visible away from direct lighting.
            v=obj.data.vertices[loop.vertex_index].co
            phi=math.atan2(v.z-.010,v.x-side*shoulder_x)
            light=.91+.155*math.cos(6*phi+distance*5)+.05*math.sin(11*phi-distance*4)
            wave=math.sin(distance*79+1.75*math.sin(phi*4+distance*9))**8
            light*=1-.085*wave
            base=color('#9F2833' if snow else garment['robe'])
            if c.get('period')=='baoyu-formal' and distance<upper*.80:base=color('#305269')
            attr.data[loop.index].color=tuple(min(1,b*light) for b in base[:3])+(1.,)
            if distance>length-.048:
                attr.data[loop.index].color=color(garment['trim'] if distance<length-.041 else garment['lining'])
        palette=[garment['trim'],garment['band'],garment['trim'],garment['trim'],garment['band'],garment['band'],
                 garment['trim'],garment['band'],garment['trim'],garment['band'],garment['trim'],garment['robe']]
        if cid=='baoyu':
            palette=[garment[k] for k in ['lining','trim','lining','band','band','band','trim','band','trim','band','trim','robe']]
        if cid in ('jinchuan','yuchuan'):
            accent='#E5B353' if cid=='jinchuan' else '#67BEA5'
            palette[0:5]=[accent,c['band'],accent,c['trim'],accent]
        if snow:palette=["#831A24"]*12
        for p in obj.data.polygons:
            row=p.index//around
            row=pattern_row(row)
            ring=row-4
            if row<4 or p.index==(len(levels)-1)*around:
                # Only the concealed back of the wrist opening is closed.
                # Grade from deep shadow to a piping highlight at the lip.
                for i in p.loop_indices:
                    r=obj.data.loops[i].vertex_index//around
                    value=(.151,.248,.47,.76,1.02)[r]
                    ink=mix(color(garment['lining']),color(garment['band']),.27 if r<4 else .06)
                    attr.data[i].color=tuple(min(1,v*value) for v in ink[:3])+(1.,)
                continue
            if cid=='fangguan' and ring>=len(palette):
                satin=blocks[(ring//3+(p.index%around)//6)%3]
                for i in p.loop_indices:attr.data[i].color=satin
            if ring>=len(palette):continue
            for i in p.loop_indices:
                ink=color(palette[ring])
                if ring in (3,4,5,6):
                    rid=obj.data.loops[i].vertex_index//around
                    if inset and rid in (8,9,10,11,12):
                        value={8:.79,9:.55,10:.52,11:.68,12:.95}[rid]
                        if rid>=10 and ring in (4,5):
                            # Silk lining, with a darker selvage and the
                            # colour of the jacket reflected under it.
                            ink=mix(color(garment['band']),color(garment['lining']),.34 if wide else .083 if boy else .18)
                            value*=1+.11*math.cos(7.3*(obj.data.loops[i].vertex_index%around)*math.tau/around)
                    else:
                        if rid>=8:rid-=inset
                        value={7:.86,8:.36,9:.70,10:1.08,11:1.}.get(rid,1.)
                    ink=tuple(min(1,v*value) for v in ink[:3])+(1.,)
                if ring==9 and (wide or cid=='baoyu'):
                    ink=mix(ink,color(garment['trim']),.31*((obj.data.loops[i].vertex_index%around)%2))
                attr.data[i].color=ink
        obj.parent=rig
        mod=obj.modifiers.new('Unbroken sleeve elbow deformation','ARMATURE');mod.object=rig
        obj['continuousSleeve']=True
    if snow:snow_cloak(body,shoulder_x,shoulder_y,neck_y,height)
    if winter:winter_coat(cid,body,c,shoulder_x,shoulder_y,anatomy.joints['joint-neck'].y,height)
    elif cid in ('daiyu','wangxifeng','baochai'):
        cloud_collar(body,c,anatomy,high)

    # Correct cervical inclination around the garment attachment, not by
    # sliding the neck across the collar. Facial animation remains on head.
    collar_anchor=Vector((0,anatomy.joints['joint-neck'].y-.050,anatomy.joints['joint-neck'].z-.010))
    neck_mount=empty(cid+'_neckMount',body,collar_anchor)
    neck_mount.rotation_euler.x=math.radians(1)
    neck_mount['fixedCollarAnchor']=list(collar_anchor)
    neck_mount['cervicalUprightCorrectionDegrees']=-1
    # Pivot a nod just above the collar. Using the skull centre for this
    # joint translated the nape out of the garment during reading poses.
    pivot=anatomy.joints['joint-neck']+Vector((0,.004,0))
    nod=empty(cid+'_head',neck_mount,pivot-collar_anchor)
    head=empty(cid+'_cranium',nod,anatomy.head_position-pivot)
    eyes=empty(cid+'_eyes',head)
    if c.get('period') in ('baoyu-formal','baoyu-home','xiangling-early','daiyu-early'):
        s={'daiyu':1.21,'baoyu':1.18,'xiangling':1.085}[cid]
        head.scale=(s,)*3
    elif cid in ('jialan','jiajun','xueyan','jinrong'):
        head.scale=({'jialan':1.24,'jiajun':1.20,'xueyan':1.15,'jinrong':1.10}[cid],)*3
    elif cid in ('baner','jiacong','caiming','fangguan','ouguan','wenguan'):
        head.scale=({'baner':1.31,'jiacong':1.21,'caiming':1.14,'fangguan':1.09,'ouguan':1.075,'wenguan':1.06}[cid],)*3
    elif cid=='qiaojie':head.scale=(1.36,1.38,1.36)
    elif cid in ('qinzhong','jiahui','mingyan','lingguan'):
        head.scale=(1.125 if cid=='qinzhong' else 1.08,)*3
    skin=color(c['skin']);lip=color(c['face']['lip']);rouge=color('#C47872')
    def skin_color(p):
        x,y,z=abs(p.x),p.y,p.z
        front=smooth((z-.035)/.04)
        def cloud(a,b,u,v):return math.exp(-((x-a)/u)**2-((y-b)/v)**2)*front
        eye=anatomy.eye
        m=anatomy.mouth
        base=mix(skin,color('#AE685B'),.24*(1-front))
        years=anatomy.paint.get('years',0)
        base=mix(base,color('#FFF1DB'),.32*cloud(0,.044,.058,.097))
        if years<.8:
            # Cool shadows under the lower lip and temples complement
            # warmer cheeks and the narrow highlight down the nasal bridge.
            base=mix(base,color('#BC7660'),.21*cloud(.06,.028,.011,.052))
            base=mix(base,color('#9E635E'),.22*cloud(0,m.y-.012,.013,.005))
            base=mix(base,color('#FFF0D5'),.42*cloud(0,.021,.004,.024))
            base=mix(base,color('#FADEB5'),.26*cloud(.029,eye.y+.013,.015,.006))
            base=mix(base,color('#B86765'),.21*cloud(.038,eye.y-.009,.012,.004))
        base=mix(base,rouge,(.66 if cid in ('baoyu','zhenbaoyu') else .45)*cloud(.041,eye.y-.027,.022,.014)+.38*cloud(.004,.006,.012,.010))
        base=mix(base,color('#AF5B55'),.63*cloud(eye.x,eye.y+.003,.021,.011))
        base=mix(base,color('#84403D'),.64*cloud(.008,-.003,.004,.003))
        # Upper and lower lip glaze against the moving mouth landmark.
        ly=y-m.y-.003*(x/.021)**2
        opacity=math.exp(-((x/.020)**6)-(ly/.0078)**4)*front
        base=mix(base,lip,opacity*.98)
        base=mix(base,color('#933E44'),.60*cloud(0,m.y,.019,.0018))
        if years:
            base=mix(base,color('#99644E'),years*.27*cloud(.039,.062,.022,.017))
            base=mix(base,color('#85634C'),years*.28*cloud(.019,.004,.006,.016))
            shadow=cloud(.031,eye.y-.011,.022,.004)+.64*cloud(.019-.37*(y+.018),-.018,.005,.026)
            base=mix(base,color('#784A34'),years*shadow*.36)
            if cid=='liulaolao':
                base=mix(base,color('#AA513D'),.30*cloud(.042,.004,.018,.011))
                base=mix(base,color('#D09762'),.37*cloud(.007,.016,.009,.023))
                base=mix(base,color('#663728'),.28*cloud(.045,-.012,.012,.011))
            elif cid=='jiamu':
                base=mix(base,color('#FFE3CF'),.24*cloud(.014,.018,.032,.044))
                base=mix(base,color('#A26950'),.31*cloud(.04,-.035,.023,.009))
        return base
    face=anatomy.head(head,skinmat,skin_color,high);anatomy.eyes(eyes,MATS['eye'])
    if not snow:head_hair(head,c,high,face)
    anatomy.lids(head,MATS['ink'])
    # A tapered brush stroke follows the brow ridge rather than a flat card.
    ridge=BVHTree.FromPolygons([v.co for v in face.data.vertices],[list(f.vertices) for f in face.data.polygons])
    if c.get('period')=='xiangling-early':
        mark=ridge.ray_cast((0,.055,.25),(0,0,-1),.25)[0]
        ellipsoid(head,mark,(.002,.0026,.00065),'#9E3C32','rouge birthmark',10,6,'hair')
    for side in [-1,1]:
        brow=[]
        for j in range(8):
            t=j/7
            x=.011+t*.048
            y=anatomy.eye.y+(.009 if cid=='qiaojie' else .011 if cid in ('jialan','jiajun','xueyan','baner','jiacong','caiming') else .014)+math.sin(t*math.pi)*(.0045+.003*anatomy.paint.get('arch',0))+(x-.03)*anatomy.paint.get('browTilt',-.064)
            z=ridge.ray_cast(Vector((side*x,y,.225)),Vector((0,0,-1)),.2)[0].z
            r=.0001+.0022*math.sin(t**.56*math.pi)**.9*c['face']['browThickness']
            brow.append((side*x,y,z+.00065,r))
        strand(head,brow,c['face']['brow'],high,'ink','willow brow',.46)
    if anatomy.paint.get('years'):
        for side in [-1,1]:
            for k in range(3):
                path=[]
                for i in range(8):
                    t=i/7
                    x=side*(.043+t*.012)
                    y=anatomy.eye.y-.003*k+t*(.002-.005*k)
                    z=ridge.ray_cast(Vector((x,y,.225)),Vector((0,0,-1)),.2)[0].z
                    path.append((x,y,z+.00045,.00038*math.sin(t*math.pi)))
                strand(head,path,'#C09075',False,'ink','temple crease',.5)
    if cid in ('jiamu','liulaolao','wangshanbaojia','jiadairu','daopo','jiajing','youlaoniang'):
        for side in [-1,1]:
            path=[]
            for j in range(10):
                t=j/9
                x=side*(.014+.012*t+.002*math.sin(math.pi*t))
                y=.001-.033*t
                z=ridge.ray_cast(Vector((x,y,.225)),Vector((0,0,-1)),.2)[0].z
                path.append((x,y,z+.00048,.00048*math.sin(math.pi*t)))
            strand(head,path,'#B78870',False,'ink','smile line',.55)
    if cid in ('liulaolao','jiamu'):
        pale=cid=='jiamu'
        for side in [-1,1]:
            for k in range(2):
                path=[]
                for i in range(11):
                    t=i/10
                    x=side*(.012+.002*k+(.036-.006*k)*t)
                    y=anatomy.eye.y-.006-.0033*k-(.005 if pale else .006)*math.sin(t*math.pi)+.0014*k*math.sin(6*t+side*.4)
                    z=ridge.ray_cast(Vector((x,y,.225)),Vector((0,0,-1)),.2)[0].z
                    path.append((x,y,z+.00029,(.00024 if pale else .00030)*math.sin(t*math.pi)))
                strand(head,path,'#B69584' if pale else '#A0765D',False,'ink','smiling eyelids',.34)
        for k in range(2 if pale else 3):
            path=[]
            for i in range(14):
                t=i/13
                x=(.055+k*.011)*(t-.49+k*.02)
                y=.070+.005*k+.0026*math.cos(6*t)+.0008*math.sin(18*t+2*k)
                v=ridge.ray_cast(Vector((x,y,.225)),Vector((0,0,-1)),.2)[0]
                if v is not None:path.append((x,y,v.z+.0003,.00036*math.sin(t*math.pi)))
            strand(head,path,'#B38B77' if pale else '#9E6E53',False,'ink','fine forehead crease',.4)
    if cid=='jinghuan':
        for side in [-1,1]:
            # A flowing stole anchored in the mantle with broad folded edges
            # follows the trunk, independently of the nodding head.
            # Catmull-Rom samples of the draped centre line. A turn
            # through the back gives it a visible, non-planar profile.
            guides=[(.070,-.011,-.045),(.113,-.029,-.079),(.193,-.049,-.124),(.255,-.125,-.144),
                    (.284,-.218,-.159),(.283,-.358,-.123),(.256,-.505,-.101),(.269,-.652,-.045),
                    (.324,-.794,-.011),(.349,-.936,-.026),(.319,-1.006,-.067),(.265,-1.051,-.132),(.269,-1.120,-.136)]
            controls=[Vector((side*x,shoulder_y+y,z)) for x,y,z in guides]
            path=[]
            for j in range(len(controls)-1):
                a,b,d,e=controls[max(0,j-1)],controls[j],controls[j+1],controls[min(j+2,len(controls)-1)]
                for k in range(5):
                    t=k/5
                    path.append((2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(-a+3*b-3*d+e)*t**3)*.5)
            strip=[]
            for i,p in enumerate(path):
                tangent=(path[min(len(path)-1,i+1)]-path[max(0,i-1)]).normalized()
                n=Vector((-tangent.y,tangent.x,0)).normalized()
                u=i/(len(path)-1)
                turn=1.04*math.sin(13*u)
                n=n*math.cos(turn)+tangent.cross(n)*math.sin(turn)
                w=.031*(.89+.11*math.cos(6*u))*(1-.81*smooth((u-.90)/.10))
                for direction in (-1.,-.77,.77,1.):strip.append(p+n*w*direction)
            faces=[(j*4+k,j*4+k+1,j*4+k+5,j*4+k+4) for j in range(len(path)-1) for k in range(3)]
            band=mesh('jade gauze stole',strip,faces,body,'#9ECDBD')
            for p in band.data.polygons:
                if p.index%3==0:
                    for i in p.loop_indices:band.data.color_attributes['Color'].data[i].color=color('#F2E0BA')
            solid=band.modifiers.new('stole edge','SOLIDIFY');solid.thickness=.001
            bpy.context.view_layer.objects.active=band;bpy.ops.object.modifier_apply(modifier=solid.name)
    if cid in ('jiamu','xueyima','wangfuren','qinkeqing','yuanchun','nuni','jinghuan'):
        chain=[]
        chest=robe_bvh
        shoulder=next((o for o in body.children if o.name.startswith('bound shoulder panels')),None)
        if shoulder:
            chest=BVHTree.FromPolygons([v.co for v in shoulder.data.vertices],[list(p.vertices) for p in shoulder.data.polygons])
        for i in range(19):
            t=i/18
            x=.09*(2*t-1)
            y=shoulder_y+.014-.118*math.sin(math.pi*t)
            v=robe_bvh.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)[0]
            if v:
                panel=chest.ray_cast(Vector((x,y,1)),Vector((0,0,-1)),2)[0]
                if panel and panel.z>v.z:v.z=panel.z
                v.z+=.009 if cid in ('jinghuan','nuni') else .014
                chain.append(v)
                pearl='#533527' if cid=='nuni' else '#D4EEE6' if cid=='jinghuan' else '#F9E8CC'
                ellipsoid(body,v,(.006,.006,.006),pearl if i%3 else c['trim'],'pearl chain',10,6,'jade')
        if len(chain)>1:stroke(body,chain,c['trim'],.0014,'necklace thread','gold',5)
    if cid in ['baoyu','baochai'] and not snow and not winter:
        pendant_y=shoulder_y-.111
        # The cord lies on both the bodice and the folded lapel.
        pieces=[];panels=[]
        for item in body.children_recursive:
            if (item.type!='MESH' or item.parent!=body or item.name.startswith(cid+'_left') or item.name.startswith(cid+'_right')
                or 'Sleeve' in item.name or len(item.data.vertices)<16):continue
            first=len(pieces)
            pieces.extend([item.matrix_local@v.co for v in item.data.vertices])
            panels.extend([[i+first for i in p.vertices] for p in item.data.polygons])
        chest_bvh=BVHTree.FromPolygons(pieces,panels)
        def contact(x,y):
            hit=chest_bvh.ray_cast((x,y,.215),(0,0,-1),.214)[0]
            return hit.z if hit is not None else .034
        contact_z=max(contact(0,pendant_y)+.009,.114*sy if cid=='baoyu' else .086*sy)
        if cid=='baoyu':
            pendant=empty('baoyu_pendant',body)
            cord=empty('baoyu_pendantCord',pendant)
            token=empty('baoyu_pendantJade',pendant)
        else:cord=body
        for side in [-1,1]:
            curve=[]
            for k in range(18):
                t=k/17
                x=side*((.047 if cid=='baochai' else .059)*math.sin((1-t)*math.pi*.52))
                y=neck_y-.026+t*(pendant_y-neck_y+.026)
                z=contact(x,y)+.005
                if cid=='baochai':
                    # The chain bridges the projecting trim in a straight
                    # segment before settling onto the front of the jacket.
                    z=max(z,.013+.067*math.sin(t*math.pi*.84))
                    if k==0:z=.008
                else:z=max(z,.034+.084*math.sin(t*math.pi/2))
                curve.append(Vector((x,y,z)))
            curve[-1].z=contact_z
            if cid=='baochai':
                pivot=max(range(2,14),key=lambda i:curve[i].z)
                for i in range(pivot+1,17):
                    curve[i].z=max(curve[i].z,curve[pivot].lerp(curve[-1],(i-pivot)/(17-pivot)).z)
            for _ in range(3):
                curve=[curve[0]]+[curve[i].lerp((curve[i-1]+curve[i+1])*.5,.49) for i in range(1,17)]+[curve[-1]]
            stroke(cord,curve,'#E2B467' if cid=='baochai' else '#E7A363',.0021,'pendant cord','gold',5)
            for i in ([4,7,10,13,16] if cid=='baochai' else [4,9,14]):
                ellipsoid(cord,curve[i],(.0037,.0041,.0037),'#F0D6AD','necklace bead',8,4,'gold')
        if cid=='baoyu':
            ellipsoid(token,(0,pendant_y-.017,contact_z),(.018,.022,.007),'#A0C7AB','personal jade',20,12,'jade')
            ellipsoid(token,(0,pendant_y+.002,contact_z),(.005,.005,.004),'#E6C375','jade toggle',12,6,'jade')
            for radius in [.014,.009]:
                stroke(token,[(radius*math.cos(i*math.tau/24),pendant_y-.017+1.16*radius*math.sin(i*math.tau/24),contact_z+.006) for i in range(25)],'#D6E7C2',.00105,'carved jade','jade',5)
            for side in [-1,1]:
                # Bind each end into a separate red silk tassel. The
                # cord starts at the actual jade, including in formal dress.
                knot=Vector((side*.005,pendant_y-.065,contact_z+.009))
                strand(token,[(0,pendant_y-.036,contact_z,.0022),
                              (side*.004,pendant_y-.057,contact_z+.009,.0026),
                              (*knot,.002)],'#DA9B62',high,'jade','jade tassel cord')
                ellipsoid(token,knot,(.0045,.0046,.004),'#DEBB75','tassel knot',8,5,'jade')
                strand(token,[(*knot,.0025),(side*.007,pendant_y-.086,contact_z+.008,.0039),
                              (side*.011,pendant_y-.105,contact_z+.006,.0042)],
                       '#C45E48',high,'jade','jade tassel')
            # The top loop is the pivot for lifting the jade. Keep the
            # neckline fixed when the token swings away from the chest.
            pivot=Vector((0,pendant_y+.002,contact_z))
            for part in (token,cord):
                for piece in part.children:piece.location-=pivot
            pendant.location=pivot
            bpy.context.view_layer.update()
        else:
            # A lobed gilt lock, enamel centre and three tiny pendants.
            for s in [-1,1]:
                ellipsoid(body,(s*.014,pendant_y-.012,contact_z),(.013,.011,.005),'#D6AB60','lock wing',12,6,'gold')
                stroke(body,[(s*.015,pendant_y-.019,contact_z),(s*.014,pendant_y-.037,contact_z+.001)],'#E9BD69',.0014,'lock chain','gold')
                ellipsoid(body,(s*.014,pendant_y-.039,contact_z+.001),(.004,.005,.004),'#D2A664','lock drop',8,5,'gold')
            ellipsoid(body,(0,pendant_y-.013,contact_z),(.018,.015,.007),'#D5A34E','gold lock',16,8,'gold')
            ellipsoid(body,(0,pendant_y-.013,contact_z+.006),(.006,.007,.003),'#A7CCB2','jade inset',12,5,'gold')
    book_y=shoulder_y-upper*math.cos(.48)-fore_length*math.cos(1.18)-.025
    book_z=anatomy.joints['joint-l-shoulder'].z+upper*math.sin(.48)+fore_length*math.sin(1.18)+.065
    book=empty(cid+'_book',body,(0,book_y,book_z))
    box(book,(0,0,0),(.28,.025,.205),'#DBCFB7','stitched paper block')
    for x in [-.072,.072]:
        box(book,(x,.016,0),(.135,.006,.2),'#EDE1C8','open paper')
        for i in range(5):stroke(book,[(x-.048,.020,-.065+i*.031),(x+.048,.020,-.065+i*.031)],'#948778',.001,'ink columns','ink',4)
    box(book,(0,-.017,0),(.295,.006,.22),c['lining'],'book cover')
    brush=empty(cid+'_brush',bpy.data.objects[cid+'_rightForearm'],(.01,-fore_length-.09,.028));stroke(brush,[(0,0,0),(.025,.135,-.028)],'#735E45',.0032,'bamboo brush handle',sides=8);ellipsoid(brush,(0,-.011,.002),(.003,.015,.003),'#353335','brush tip',10,6)
    root.scale=(c['scale'],)*3
    # Join static surfaces by moving part and material; preserve morph meshes.
    for parent in [o for o in [root,*root.children_recursive] if o.type=='EMPTY']:
        for mat in MATS.values():
            same=[o for o in parent.children if o.type=='MESH' and not o.get('orbitalPivot') and not o.data.shape_keys and not any(m.type=='ARMATURE' for m in o.modifiers) and o.data.materials[0]==mat]
            if not same:continue
            bpy.ops.object.select_all(action='DESELECT')
            for piece in same:piece.select_set(True)
            # bpy.ops.object.join inherits the active object's transform.
            # Joining into a 7 mm silk tassel instead of the main panel
            # gives the shader a 100-unit skirt and loses its damask.
            # Keep cloth vertices in the parent's metre-based rest frame.
            field=mat==MATS['silk'] and parent in (body,skirt)
            active=max(same,key=lambda m:len(m.data.vertices)) if field else same[0]
            bpy.context.view_layer.objects.active=active
            if len(same)>1:bpy.ops.object.join()
            if field and not active.matrix_basis.is_identity:
                active.data.transform(active.matrix_basis)
                active.matrix_basis=Matrix.Identity(4)
                active.data.update()
            if not bpy.context.object.get('bareFoot'):bpy.context.object.name=parent.name+'_'+mat.name.replace(' ','_')
    # Reproject expressive strokes onto the shaped forehead, keeping each
    # tapered end on the skin even when the inner brow rises in distress.
    brows=bpy.data.objects[cid+'_cranium_Ink_and_lashes']
    brows.name=cid+'_brows'
    brows.shape_key_add(name='Basis')
    for mode in anatomy.emotions:
        key=brows.shape_key_add(name=mode)
        for i,v in enumerate(brows.data.vertices):
            x,y,z=v.co
            if y<anatomy.eye.y+.005 or y>.066:continue
            t=clamp((abs(x)-.011)/.048)
            if mode=='sorrow':
                dy=.0062*(1-t)**1.45-.004*t-.0013*math.sin(t*math.pi)
                dx=-.003*(1-t)
            elif mode=='smile':
                dy=.0025*math.sin(t*math.pi)-.001*(1-t)+.0013*t
                dx=.001
            else:
                dy=.004+.003*math.sin(t*math.pi)
                dx=.0007*t
            px=x+math.copysign(1,x)*dx
            a=ridge.ray_cast(Vector((x,y,.225)),Vector((0,0,-1)),.2)[0]
            b=ridge.ray_cast(Vector((px,y+dy,.225)),Vector((0,0,-1)),.2)[0]
            if a is not None and b is not None:
                key.data[i].co=(px,y+dy,z+b.z-a.z+.00018)
    return root


def aim(obj,target):
    forward=(Vector(target)-obj.location).normalized();right=forward.cross(Vector((0,1,0))).normalized();up=right.cross(forward).normalized();obj.rotation_euler=Matrix((right,up,-forward)).transposed().to_quaternion().to_euler()
camera_data=bpy.data.cameras.new('Portrait camera');camera=bpy.data.objects.new('Portrait camera',camera_data);scene.collection.objects.link(camera);camera_data.type='ORTHO';scene.camera=camera
for name,pos,energy,size in [('Large softbox',(-3,4,5),230,4),('Soft reflected fill',(3,2,2),100,3),('Hair edge',(1,3,-3),160,2)]:
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size;obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);obj.location=pos;aim(obj,(0,1.2,0))

def adapt_costume(cid,d):
    c=copy.deepcopy(DESIGN['characters'][d['base']])
    c.update({k:v for k,v in d.items() if k!='height'})
    c['scale']=d['height']/c['anatomy']['height']
    c['lining']=d['trim']
    old=cid in ['jiamu','liulaolao','wangshanbaojia','wangfuren','jiazheng','xueyima']
    c['face']['browThickness']=d['browThickness']
    c['portrait'].update(browTilt=d['tilt'],slant=d['tilt']*.75,width=d['width'],taper=d['taper'],smile=d['smile'])
    c['anatomy']['identity']={'description':d['name']+' · '+d['motif']}
    if old:
        c['portrait']['shorten']=.001
    c['beard']=d.get('beard',cid in ('jiazheng','jiazhen'))
    c['frame']=d['shape']['waist']/d['shape']['shoulder']
    c['portrait'].update(d['shape'])
    c['face'].update(lip=d['lip'],brow=d['brow'])
    c['skin']=d['skin']
    c['hair']={'jiamu':'#ACABAE','wangfuren':'#322832','xueyima':'#564147','liulaolao':'#8B8276',
               'wangshanbaojia':'#534338','qingwen':'#2D2025','xiangling':'#3C2B26','xuepan':'#271819',
               'xiaohong':'#3F2722','zijuan':'#251D32','jialian':'#211B27','xiangyun':'#362224'}.get(cid,c['hair'])
    c['hair']=d.get('hair',c['hair'])
    c['portrait']['years']=d.get('years',1 if cid in ('liulaolao','jiamu') else .54 if old else 0)
    c['portrait']['child']=cid=='qiaojie'
    c['portrait']['drop']=c['portrait'].get('drop',0)+(.012 if old and d['base']!='baoyu' else .002)
    if cid in ('qinzhong','jiahui','mingyan','lingguan'):
        c['portrait'].update(shorten=.008,drop=.01,child=cid in ('qinzhong','jiahui'))
    if cid in ('jialan','jiajun','xueyan','jinrong'):
        c['portrait'].update(child=cid!='jinrong',drop=.006,shorten=.006)
    if d.get('child'):c['portrait'].update(child=True,drop=.006,shorten=.007)
    if cid=='zhenbaoyu':
        # In ch. 115 the two young men are mistaken for one another.
        # Retain Jia's proportions and height with a slightly quieter gaze.
        c['portrait'].update(drop=.014,shorten=.010,slant=.055)
    if cid=='qiaojie':c['portrait'].update(slant=.003,drop=.005,shorten=.007)
    if cid=='jiamu':
        c['face']['brow']='#8A7667'
        c['portrait'].update(smile=.006,cheek=.004,aperture=.8,jawLength=1.08)
    if cid=='liulaolao':
        c['face'].update(brow='#786553',browThickness=.89,lip='#904F39')
        c['portrait'].update(smile=.008,cheek=.006,aperture=.77,jawLength=1.12,slant=-.024,browTilt=-.013)
    return c

def export_character(root,file):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in [root,*root.children_recursive]:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,export_yup=False,export_animations=False,export_extras=True,export_materials='EXPORT',export_all_vertex_colors=True,export_morph=True,export_morph_normal=False,export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=6,export_draco_position_quantization=16,export_draco_normal_quantization=12,export_draco_texcoord_quantization=12,export_draco_color_quantization=10)


def publish_periods():
    """Additional stage costumes retain the player's original bone names.
    The period key selects a file. It does not create another cast member."""
    files=[];geometry=[]
    prefix='public/textures/characters/'
    configuration='config/character-extras.json'
    def digest(path):return hashlib.sha256((ROOT/path).read_bytes()).hexdigest()
    external=[]
    for family in ('makehuman','mpfb','style3d'):
        path=f'assets/characters/{family}/provenance.json'
        source=json.loads((ROOT/path).read_text())
        external.append(dict(assetId=source['assetId'],license=source['license'],provenance=path,sha256=digest(path)))
    group=os.environ.get('GARDEN_CHARACTER_PERIODS')
    suffix='-'+group if group in ('winter','ceremony') else None
    retained={}
    if suffix:
        # Partial runs require up-to-date common generator and cast inputs.
        # Never silently re-stamp an older character with a new hash.
        for key in ('manifest','extras'):
            source=json.loads((ROOT/prefix/(key+'.json')).read_text())
            for field in ('generator','configuration'):
                assert digest(source[field])==source[field+'Sha256'],source[field]
            for dep in source['generatorDependencies']:assert digest(dep['path'])==dep['sha256']
        previous=json.loads((ROOT/prefix/'periods.json').read_text())
        files=[f for f in previous['files'] if not f['variant'].endswith(suffix)]
        geometry=[f for f in previous['geometry'] if not f['variant'].endswith(suffix)]
        for key in ('retainedSource','retainedWinterSource'):
            if key in previous:
                source=previous[key]
                variants=[k for k in source['variants'] if not k.endswith(suffix)]
                if variants:retained[key]=dict(source,variants=variants)
        assert [f['variant'] for f in files]==[k for k in EXTRAS['periodVariants'] if not k.endswith(suffix)]
        for f in files:
            assert all(f[k]==v for k,v in EXTRAS['periodVariants'][f['variant']].items())
            assert digest(f['path'])==f['sha256']
            for item in f['sourceTexts']:assert digest(item['path'])==item['sha256']
    for variant,design in EXTRAS['periodVariants'].items():
        if suffix and not variant.endswith(suffix):continue
        cid=design['agent']
        c=copy.deepcopy(DESIGN['characters'][cid]) if cid in DESIGN['characters'] else adapt_costume(cid,EXTRAS['characters'][cid])
        c.update(period=variant,scale=design['heightM']/c['anatomy']['height'])
        root=build(cid,c,False)
        file=OUT/(variant+'-low.glb')
        export_character(root,file)
        source_text=[]
        for chapter in design['chapters']:
            path=f'data/canon/corpus/chapters/{chapter:03d}.txt'
            source_text.append(dict(chapter=chapter,path=path,sha256=digest(path)))
        for q in design.get('clothingEvidence',[]):
            source=next(item for item in source_text if item['chapter']==q['chapter'])
            paragraphs=(ROOT/source['path']).read_text().split('\n\n')
            assert q['quote'] in paragraphs[q['paragraph']],variant
        rel=file.relative_to(ROOT).as_posix()
        asset_ids=[x['assetId'] for x in external if cid in ('daiyu','baochai') or x['assetId']!='style3d-ming-clothing']
        files.append(dict(**design,variant=variant,detail='low',path=rel,bytes=file.stat().st_size,sha256=digest(rel),
                          sourceTexts=source_text,assetIds=asset_ids))
        meshes=[o for o in root.children_recursive if o.type=='MESH']
        triangles=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes)
        geometry.append(dict(agent=cid,variant=variant,detail='low',triangles=triangles,meshes=len(meshes),bytes=file.stat().st_size))
        for obj in meshes:obj.hide_render='_brush' in obj.name or '_book' in obj.name
        # Same rig and CPU lighting as the cast plates. Scratch renders
        # remain outside the runtime and are composed by report_character_art.
        scene.cycles.samples=4
        out=ROOT/'.local/cast'
        out.mkdir(exist_ok=True,parents=True)
        for view,x,z in [('front',0,2),('side',2,0),('rear',0,-2)]:
            for close in [False,True]:
                h=design['heightM']
                y=h-.174*c['scale'] if close else h*.5
                camera.location=(x,y,z);aim(camera,(0,y,0))
                camera_data.ortho_scale=.575*c['scale'] if close else h*1.11
                scene.render.resolution_x,scene.render.resolution_y=(900,960) if close else (650,1280)
                scene.render.resolution_percentage=55
                name=view+'head' if close else view
                scene.render.filepath=str(out/(variant+'-'+name+'.png'))
                bpy.ops.render.render(write_still=True)
        for obj in [*root.children_recursive,root]:bpy.data.objects.remove(obj,do_unlink=True)
    dependencies=['config/simulation.characters.json','blender/character_anatomy.py','blender/style3d_clothing.py',
                  'blender/prepare_character_bases.py','blender/prepare_style3d_clothing.py']
    generator='blender/build_simulation_characters.py'
    manifest=dict(revision=DESIGN['revision'],configuration=configuration,configurationSha256=digest(configuration),
                  generator=generator,generatorSha256=digest(generator),
                  generatorDependencies=[dict(path=p,sha256=digest(p)) for p in dependencies],
                  basis='分期戏装与身高为舞台改编，分回文本只作设计依据。',files=files,geometry=geometry,externalAssets=external)
    if suffix:
        order={key:i for i,key in enumerate(EXTRAS['periodVariants'])}
        for records in (files,geometry):records.sort(key=lambda item:order[item['variant']])
        manifest.update(retained)
    (ROOT/prefix/'periods.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('PERIOD_GEOMETRY',json.dumps(geometry))


def publish_cast(extra):
    inspect_mobile=bool(os.environ.get('GARDEN_CAST_INSPECTION')) and not PREVIEW
    scene.cycles.samples=4 if PREVIEW or extra else 7
    roots=[];files=[];stats=[]
    cast={cid:adapt_costume(cid,d) for cid,d in EXTRAS['characters'].items()} if extra else DESIGN['characters']
    study=EXTRAS['periodVariants'].get(PREVIEW)
    if study:
        actor=study['agent']
        role=copy.deepcopy(DESIGN['characters'][actor]) if actor in DESIGN['characters'] else cast[actor]
        role.update(period=PREVIEW,scale=study['heightM']/role['anatomy']['height'])
        cast={actor:role}
    for cid,c in cast.items():
        if PREVIEW and PREVIEW!=cid and not study:continue
        for high in ([not os.environ.get('GARDEN_CHARACTER_LOW')] if PREVIEW else ([False] if extra else [True,False])):
            for r in roots:
                for o in [r,*r.children_recursive]:o.hide_render=True
            if not high and not PREVIEW and not extra:
                previous=roots[-1]
                for obj in [previous,*previous.children_recursive]:obj.name+='__high'
            root=build(cid,c,high);roots.append(root)
            # A temporary export avoids changing the production cast during fitting.
            file=(EVIDENCE/f'{PREVIEW}-preview.glb') if PREVIEW else OUT/(cid+('' if high else '-low')+'.glb')
            export_character(root,file)
            raw=file.read_bytes();files.append({'agent':cid,'detail':'high' if high else 'low','path':file.relative_to(ROOT).as_posix(),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()})
            if extra and c.get('referenceChapter'):
                evidence=c.get('appearanceEvidence',[])
                sources=[]
                for chapter in dict.fromkeys([c['referenceChapter'],*[q['chapter'] for q in evidence]]):
                    path=f'data/canon/corpus/chapters/{chapter:03d}.txt'
                    raw_text=(ROOT/path).read_bytes()
                    sources.append(dict(chapter=chapter,path=path,sha256=hashlib.sha256(raw_text).hexdigest()))
                    paragraphs=raw_text.decode('utf-8').replace('\r\n','\n').split('\n\n')
                    for q in evidence:
                        if q['chapter']==chapter:assert q['quote'] in paragraphs[q['paragraph']],cid
                files[-1].update(sourceTexts=sources,basis='本回为角色出场依据。身量、面貌、服饰与纹样均为舞台改编。')
                if evidence:
                    files[-1].update(appearanceEvidence=evidence,
                                     basis='首条章回记录为场次中的人物依据。引文记录身份、相貌或服饰线索，造型与跨回取材均为舞台改编。')
            triangles=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in root.children_recursive if o.type=='MESH')
            stats.append({'agent':cid,'detail':'high' if high else 'low','triangles':triangles,'meshes':sum(o.type=='MESH' for o in root.children_recursive),'bytes':len(raw)})
            for o in [root,*root.children_recursive]:o.hide_render='_book' in o.name or '_brush' in o.name
            if high or PREVIEW or extra or inspect_mobile:
                height=c['anatomy']['height']*c['scale']
                blink_meshes=[o for o in root.children_recursive if o.type=='MESH' and o.data.shape_keys and 'blink' in o.data.shape_keys.key_blocks]
                variations={'sorrow':(.76,0,0,.0,-.06,.055),'smile':(0,.64,0,.0,.08,.003),
                            'laugh':(0,.84,0,.205,.0,-.028),'surprise':(0,0,.78,.145,.0,-.04),
                            'speech':(0,0,0,.15,0,0),'sorrowblink':(.92,0,0,0,0,0),'smileblink':(0,.9,0,0,0,0),'surpriseblink':(0,0,.86,0,0,0),
                            'glance':(0,0,0,0,-.16,.10),'look':(0,0,0,0,.16,-.09)}
                expressions=[(n,(.08,height-.176,.8),(0,height-.167,.015),.44,(780,900)) for n in variations] if PREVIEW else []
                if PREVIEW:
                    # Detail studies are posed after GLB export. They never
                    # change the archive's rest pose or the delivery cameras.
                    variations.update(talk=(0,0,0,.18,0,0),beam=(0,.8,0,.31,0,0))
                    for pose in ('seam','talk','beam','wrist','sleeve','drape'):
                        expressions.append((pose,None,None,.173,(640,650)))
                turns=inspect_mobile and not high and os.environ.get('GARDEN_CAST_TURNS')
                if PREVIEW or turns:
                    scale=c['scale']
                    for name,x,z in [('front',0,2),('side',2,0),('rear',0,-2),('reverse',-2,0)]:
                        expressions.append((name,(x,height*.5,z),(0,height*.5,0),height*1.11,(650,1280)))
                        expressions.append((name+'head',(x,height-.195*scale,z),(0,height-.195*scale,0),.475*scale,(900,960)))
                        expressions.append((name+'bust',(x,height-.315*scale,z),(0,height-.315*scale,0),.71*scale,(900,1050)))
                    for pose in ('readfit','writefit','fitstraight'):
                        expressions.append((pose,(0,height-.19,1.8),(0,height-.302,.0),.67,(690,785)))
                    expressions.append(('hand',(.52,height*.41,1.),(.203*scale,height*.41,.02),.36*scale,(780,890)))
                for suffix,pos,target,width,res in [('portrait',(.72,height-.06,2.5),(0,height-.18*c['scale'],0),.62*c['scale'],(384,448)),('face',(.08,height-.176,.8),(0,height-.167,.015),.44,(780,900)),('full',(.8,height*.8,3),(0,height*.5,0),height*1.12,(900,1200)),('profile',(2,height-.17,0),(0,height-.20,0),.65,(780,900)),('blink',(.08,height-.176,.8),(0,height-.167,.015),.44,(520,600)),('turn',(.72,height-.2,.85),(0,height-.16,0),.53,(780,900)),('tap',(2,height-.41,.72),(0,height-.36,.14),.99,(1024,1024))]+expressions:
                    orthographic=turns and suffix in ('front','side','rear')
                    if not high and not PREVIEW and not orthographic:
                        if not ((suffix=='full' and inspect_mobile) or (suffix=='portrait' and extra)):continue
                    if not orthographic and (PREVIEW or suffix!='portrait') and suffix not in os.environ.get('GARDEN_CHARACTER_VIEWS','portrait,face,full,profile').split(','):continue
                    for obj in blink_meshes:obj.data.shape_keys.key_blocks['blink'].value=1 if suffix.endswith('blink') else 0
                    if suffix=='tap' and not PREVIEW:continue
                    if suffix in ('readfit','writefit','fitstraight'):
                        bpy.data.objects[cid+'_head'].rotation_euler.x=.25 if suffix!='fitstraight' else 0
                        bpy.data.objects[cid+'_body'].rotation_euler.x=.049 if suffix!='fitstraight' else 0
                        for sign,part in [(-1,'left'),(1,'right')]:
                            ang=(.342*sign) if cid=='baoyu' else .296*sign
                            a=(-.001,0,ang) if cid=='baoyu' else (-.108 if sign<0 else -.187,-sign*.023,ang)
                            bpy.data.objects[cid+'_'+part+'Arm'].rotation_euler=a if suffix!='fitstraight' else (0,0,sign*.045)
                            bpy.data.objects[cid+'_'+part+'Forearm'].rotation_euler=(-1.15 if suffix!='fitstraight' else 0,0,-sign*.18)
                    elif suffix in ('wrist','sleeve','drape'):
                        bpy.data.objects[cid+'_head'].rotation_euler.x=.2
                        bpy.data.objects[cid+'_body'].rotation_euler.x=0
                        for sign,part in [(-1,'left'),(1,'right')]:
                            bpy.data.objects[cid+'_'+part+'Arm'].rotation_euler=(-.14,0,sign*.18)
                            bpy.data.objects[cid+'_'+part+'Forearm'].rotation_euler=(-1.34,0,-sign*.21)
                            hand=bpy.data.objects[cid+'_'+part+'Hand']
                            hand.data.shape_keys.key_blocks['grasp'].value=.36
                            hand.rotation_euler.y=sign*math.pi/2
                        bpy.context.view_layer.update()
                        fore=bpy.data.objects[cid+'_rightForearm']
                        wrist=fore.matrix_world @ Vector((0,fore['handAnchorY']+.065,.0))
                        target=wrist
                        pos=wrist+Vector((.29,.19,1.2));width=.33
                        if suffix=='sleeve':
                            pos=wrist+Vector((1.1,.19,.54));width=.58;target=wrist+Vector((0,.05,-.109))
                        if suffix=='drape':
                            pos=Vector((1.07,height-.30,1.43));width=.91;target=Vector((0,height-.493,0))
                    elif suffix=='tap':
                        bpy.data.objects[cid+'_head'].rotation_euler.x=.22
                        for sign,part in [(-1,'left'),(1,'right')]:
                            bpy.data.objects[cid+'_'+part+'Arm'].rotation_euler=(-.27 if sign>0 else -.05,0,sign*.16)
                            bpy.data.objects[cid+'_'+part+'Forearm'].rotation_euler=(-1.89 if sign>0 else -.98,0,-sign*.14)
                            bpy.data.objects[cid+'_'+part+'Hand'].data.shape_keys.key_blocks['grasp'].value=.53
                    elif PREVIEW:
                        bpy.data.objects[cid+'_head'].rotation_euler.x=0
                        bpy.data.objects[cid+'_body'].rotation_euler.x=0
                        for side,part in [(-1,'left'),(1,'right')]:
                            bpy.data.objects[cid+'_'+part+'Arm'].rotation_euler=(0,0,side*.075)
                            bpy.data.objects[cid+'_'+part+'Forearm'].rotation_euler=(0,0,0)
                            bpy.data.objects[cid+'_'+part+'Hand'].data.shape_keys.key_blocks['grasp'].value=0
                    if PREVIEW:
                        values=variations.get(suffix,(0,0,0,0,0,0))
                        for part in ('face','lashes','brows'):
                            keys=bpy.data.objects[cid+'_'+part].data.shape_keys.key_blocks
                            for name,value in zip(['sorrow','smile','surprise','speak'],values):
                                if name in keys:keys[name].value=value
                        for side in ('leftEye','rightEye'):
                            bpy.data.objects[cid+'_'+side].rotation_euler=(values[5],values[4],0)
                    if suffix in ('seam','talk','beam'):
                        bpy.context.view_layer.update()
                        target=bpy.data.objects[cid+'_head'].matrix_world @ Vector((0,.00,.071))
                        pos=target+Vector((.03,.0,.94))
                    camera.location=pos;aim(camera,target);camera_data.ortho_scale=width
                    scene.render.resolution_x,scene.render.resolution_y=res
                    scene.render.resolution_percentage=28 if orthographic else 65 if PREVIEW else 40 if not high and suffix=='full' else 100
                    path=(PORTRAITS/(cid+'.png')) if suffix=='portrait' and not PREVIEW else EVIDENCE/f'{PREVIEW or cid}-{suffix}.png'
                    if (suffix=='full' and not high and inspect_mobile) or orthographic:
                        pose=suffix if orthographic else 'mobile'
                        path=ROOT/'.local/cast'/f'{cid}-{pose}.png'
                        path.parent.mkdir(parents=True,exist_ok=True)
                    scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
                    if suffix=='portrait' and not PREVIEW:
                        raw=path.read_bytes();files.append({'agent':cid,'path':path.relative_to(ROOT).as_posix(),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()})
            if high:
                for obj in blink_meshes:obj.data.shape_keys.key_blocks['blink'].value=0
                for part in ['leftArm','rightArm','leftForearm','rightForearm']:bpy.data.objects[cid+'_'+part].rotation_euler.x=0
                for side,label in [(-1,'left'),(1,'right')]:bpy.data.objects[cid+'_'+label+'Hand'].rotation_euler.y=side*math.pi/2
            # Keep object names stable for the next character/L0 export.
            if not high and not PREVIEW and not extra:
                for o in [root,*root.children_recursive]:o.name+='__low'
                for o in [previous,*previous.children_recursive]:o.name=o.name.removesuffix('__high')
        if extra:
            for obj in [*root.children_recursive,root]:bpy.data.objects.remove(obj,do_unlink=True)
            roots.clear()
        for r in roots:
            if r.name==cid:
                for o in [r,*r.children_recursive]:o.hide_render=True

    if not PREVIEW and not extra:
        for index,root in enumerate(roots):
            root.location.x=(index//2-1.5)*1.1
            for obj in [root,*root.children_recursive]:obj.hide_render='__low' in root.name or '_book' in obj.name or '_brush' in obj.name
        bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender/simulation_characters.blend'),compress=True)
        for obj in [o for root in roots for o in [*root.children_recursive,root]]:
            bpy.data.objects.remove(obj,do_unlink=True)
    if not PREVIEW:
        external=[]
        for family in (['makehuman','mpfb'] if extra else ['makehuman','mpfb','style3d']):
            path=f'assets/characters/{family}/provenance.json';record=json.loads((ROOT/path).read_text())
            external.append({'assetId':record['assetId'],'license':record['license'],'provenance':path,'sha256':hashlib.sha256((ROOT/path).read_bytes()).hexdigest()})
        configuration='config/character-extras.json' if extra else 'config/simulation.characters.json'
        dependencies=['blender/character_anatomy.py','blender/style3d_clothing.py','blender/prepare_character_bases.py','blender/prepare_style3d_clothing.py']
        if extra:dependencies.append('config/simulation.characters.json')
        origin='MPFB/MakeHuman CC0 anatomy, individual painted faces, original Ming-inspired costumes and jewellery'
        if not extra:origin+='; three standing outfits adapted from Style3D CG CC BY 4.0'
        manifest={'revision':DESIGN['revision'],'origin':origin,'basis':(EXTRAS if extra else DESIGN)['basis'],
                  'externalAssets':external,'generator':'blender/build_simulation_characters.py',
                  'generatorSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
                  'generatorDependencies':[{'path':p,'sha256':hashlib.sha256((ROOT/p).read_bytes()).hexdigest()} for p in dependencies],
                  'configuration':configuration,'configurationSha256':hashlib.sha256((ROOT/configuration).read_bytes()).hexdigest(),
                  'files':files,'geometry':stats}
        (PORTRAITS/('extras.json' if extra else 'manifest.json')).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('CHARACTER_GEOMETRY',json.dumps(stats))

if PREVIEW:
    if PREVIEW not in DESIGN['characters'] and PREVIEW not in EXTRAS['characters'] and PREVIEW not in EXTRAS['periodVariants']:
        raise ValueError('Unknown character: '+PREVIEW)
    publish_cast(PREVIEW in EXTRAS['characters'] or PREVIEW in EXTRAS['periodVariants'])
else:
    if not ONLY_EXTRAS:publish_periods()
    if not ONLY_PERIODS:
        if not ONLY_EXTRAS:publish_cast(False)
        publish_cast(True)
    if not os.environ.get('GARDEN_DEFER_CATALOG'):
        from sync_character_manifest import sync
        sync()
