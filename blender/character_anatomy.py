"""Adapt the reviewed CC0 MakeHuman data to the garden's Y-up character rig.

Only the head and hands are copied; covered body geometry is never exported.
No MakeHuman application code is imported. All fitting and materials are local.
"""
import json, math, hashlib
from pathlib import Path
from mathutils import Vector, Matrix
import bpy

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/characters/makehuman'
PROVENANCE = json.loads((SOURCE / 'provenance.json').read_text())
for record in PROVENANCE['files']:
    assert hashlib.sha256((ROOT / record['path']).read_bytes()).hexdigest() == record['sha256'], record['path']

def obj_data(path):
    verts, uv, groups = [], [], {}
    group = 'body'
    for line in path.read_text().splitlines():
        a = line.split()
        if not a: continue
        if a[0] == 'v': verts.append(Vector(map(float, a[1:4])))
        elif a[0] == 'vt': uv.append(tuple(map(float, a[1:3])))
        elif a[0] == 'g': group = a[1]
        elif a[0] == 'f':
            groups.setdefault(group, []).append([(int(v.split('/')[0])-1, int(v.split('/')[1])-1) for v in a[1:]])
    return verts, uv, groups

BASE, UV, GROUPS = obj_data(SOURCE / 'base.obj')
EYE_BASE, EYE_UV, EYE_GROUPS = obj_data(SOURCE / 'high-poly-eyes.obj')
TARGETS = {}
def target(name):
    if name not in TARGETS:
        out = {}
        for line in (SOURCE / (name + '.target')).read_text().splitlines():
            a = line.split()
            if a and a[0].isdigit(): out[int(a[0])] = Vector(map(float, a[1:4]))
        TARGETS[name] = out
    return TARGETS[name]

def average_group(vertices, name):
    ids = set(i for face in GROUPS[name] for i, _ in face)
    return sum((vertices[i] for i in ids), Vector()) / len(ids)

def make_mesh(name, coordinates, faces, uvs, material, parent):
    data = bpy.data.meshes.new(name)
    data.from_pydata(coordinates, [], [[i for i, _ in face] for face in faces])
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = parent
    data.materials.append(material)
    layer = data.uv_layers.new(name='UVMap')
    for polygon, face in zip(data.polygons, faces):
        polygon.use_smooth = True
        for li, (_, ui) in zip(polygon.loop_indices, face): layer.data[li].uv = uvs[ui]
    return obj

def subdivide_shape_keys(obj):
    """Evaluate the same subdivision for the basis and every expression."""
    keys = obj.data.shape_keys.key_blocks
    sub = obj.modifiers.new('Near-view surface', 'SUBSURF')
    sub.levels = sub.render_levels = 1
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    evaluated = obj.evaluated_get(graph)
    smooth = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=graph)
    result = bpy.data.objects.new(obj.name + '_smooth', smooth)
    bpy.context.scene.collection.objects.link(result)
    result.parent = obj.parent
    result.shape_key_add(name='Basis')
    for key in list(keys)[1:]:
        key.value = 1
        bpy.context.view_layer.update()
        eval_mesh = obj.evaluated_get(graph).to_mesh()
        new_key = result.shape_key_add(name=key.name)
        assert len(eval_mesh.vertices) == len(new_key.data)
        for point, vertex in zip(new_key.data, eval_mesh.vertices): point.co = vertex.co
        obj.evaluated_get(graph).to_mesh_clear()
        key.value = 0
    old_name = obj.name
    bpy.data.objects.remove(obj, do_unlink=True)
    result.name = old_name
    return result

class Anatomy:
    def __init__(self, identity, design):
        self.identity, self.design = identity, design
        source = json.loads((ROOT/'assets/characters/mpfb/generated'/(design.get('base',identity)+'.json')).read_text())
        self.scale = source['sourceScale']
        self.width = 1
        self.vertices = [Vector(v)/self.scale for v in source['vertices']]
        self.rest_vertices = [Vector(v) for v in source['vertices']]
        self.joints = {name:Vector(p) for name,p in source['joints'].items()}
        # Compress only the cervical transition. The jaw, face, hair and eyes
        # translate together; the collar and shoulder anchors stay in place.
        neck=self.joints['joint-neck']
        for vertex in self.vertices:
            t=max(0,min(1,(vertex.y*self.scale-neck.y+.085)/.085))
            weight=t*t*(3-2*t)
            vertex.y-=(design['anatomy'].get('neckDrop',.025)+design.get('portrait',{}).get('drop',0))*weight/self.scale
            vertex.z-=.026*weight/self.scale
        self.anchor = average_group(self.vertices, 'joint-head')
        self.head_position = self.anchor*self.scale
        # Sculpt everything from the same landmark space, including lash and eye
        # attachment points. Coordinates are measured on HM08, in metres.
        self.base = design.get('base',identity)
        self.eye = self.local(average_group(self.vertices,'joint-l-eye'))
        self.mouth = self.local(self.vertices[493])
        self.jaw = self.local(self.vertices[791])
        self.paint = design.get('portrait',{})
        self.eye_positions = []
        shape=design.get('shape')
        if shape:
            self.joints['joint-l-shoulder'].x*=shape['shoulder']
        self.fore_length=(self.joints['joint-l-elbow']-self.joints['joint-l-hand']).length

    def local(self, vertex):
        return (vertex-self.anchor)*self.scale

    def sculpt(self, p):
        # The brow, cheek, nose bridge, lips and chin have overlapping smooth
        # fields. No hard seams at the jaw or clothing line.
        x,y,z=p
        w=abs(x)
        def ramp(a,b,x):
            t=max(0,min(1,(x-a)/(b-a)))
            return t*t*(3-2*t)
        def spot(u,v,s,t):return math.exp(-((w-u)/s)**2-((y-v)/t)**2)
        a=self.paint
        front=ramp(.003,.060,z)
        mouth=self.mouth.y
        eye=self.eye.y
        jaw=ramp(eye+.006,mouth-.030,y)*ramp(self.jaw.y-.025,self.jaw.y+.020,y)
        head=ramp(self.jaw.y-.025,self.jaw.y+.016,y)
        xx=x*(1+head*(a.get('width',0)-jaw*a.get('taper',.16)))
        xx-=x*front*(.112*spot(0,.006,.026,.018)+.104*spot(0,mouth,.035,.020))
        xx+=math.copysign(1,x)*(w-self.eye.x)*.115*spot(self.eye.x,eye,.031,.017)*front
        yy=y+front*jaw*a.get('shorten',.012)
        yy+=front*.012*ramp(mouth-.006,mouth-.055,y)*ramp(self.jaw.y-.018,self.jaw.y+.023,y)
        yy+=front*spot(self.eye.x,eye,.033,.018)*((w-self.eye.x)*a.get('slant',.047)-.12*(y-eye))
        yy+=front*spot(.019,mouth,.008,.007)*a.get('smile',.0013)
        zz=z-front*(.005*spot(0,.016,.018,.032)+.006*spot(0,mouth,.033,.018)+.0015*spot(0,mouth-.03,.030,.019))
        zz+=front*spot(.036,.008,.022,.018)*.003
        zz+=front*spot(.031,eye+.015,.032,.013)*(-.002)
        if 'eyeWidth' in a:
            # Each secondary role has its own proportions in measured facial
            # space. Eye surfaces, rim strokes and closed lids use this map too.
            socket=front*spot(self.eye.x,eye,.027,.021)
            xx+=math.tanh(x/.009)*socket*((w-self.eye.x)*(a['eyeWidth']-1)+a['spacing'])
            yy+=socket*(a['aperture']-1)*(y-eye)
            yy+=front*(1-a['jawLength'])*.042*ramp(eye,mouth-.032,y)*ramp(self.jaw.y-.022,self.jaw.y+.014,y)
            xx+=x*front*(a['lipWidth']-1)*spot(0,mouth,.034,.016)
            zz+=front*a['cheek']*spot(.04,.009,.023,.024)
            zz+=front*a['nose']*spot(.001,.007,.011,.025)
            xx+=x*front*a['nose']*28*spot(.004,.004,.017,.012)
        if self.identity in ('baoyu','zhenbaoyu'):
            # Arc from brow to cheek, with slightly fuller cheeks and a
            # tapered lower jaw. The orbital attachments use the same map.
            xx-=x*.063*front*spot(.052,-.032,.021,.025)
            yy+=front*.0017*spot(.014,mouth-.036,.045,.027)
            zz+=front*(.0024*spot(.039,eye-.025,.022,.023)-.0028*spot(.001,.006,.012,.021))
            zz+=front*.0011*spot(.004,mouth,.017,.010)
        years=a.get('years',0)
        if years:
            if self.identity=='jiamu':
                yy+=front*.0041*spot(.024,mouth,.015,.023)
                zz+=front*.002*spot(.025,eye-.013,.019,.006)
            if self.identity=='liulaolao':
                yy+=front*(.0057*spot(.024,mouth,.013,.020)-.003*spot(.006,.004,.013,.017))
                xx-=x*.079*spot(.051,-.020,.013,.034)*front
                zz+=front*(.004*spot(.006,.002,.011,.011)+.0028*spot(.035,eye-.013,.016,.009))
                zz-=front*.0046*spot(.032,-.013,.013,.015)
            yy-=years*front*(.007*spot(.04,-.027,.02,.032)+.0025*spot(.02,mouth,.009,.007))
            zz+=years*front*(.005*spot(.009,.005,.017,.017)-.004*spot(.031,.007,.020,.016))
            xx*=1+years*.058*jaw
        if a.get('child'):
            yy-=front*.006*spot(.028,eye,.055,.039)
            zz-=front*.0015*spot(0,.005,.015,.019)
            xx*=1+front*.045*spot(.035,.003,.035,.021)
        return Vector((xx,yy,zz))

    emotions=('sorrow','smile','surprise')

    def expression_delta(self,p,mode):
        """Compact, overlapping facial movements in the shaped head space.
        Zero deltas remain sparse in glTF. Lashes sample the same field as
        the eyelids to avoid separation on the low-resolution mesh."""
        x,y,z=p
        if z<.067:return Vector()
        sign=-1 if x<0 else 1
        x=abs(x)
        if x>.064:return Vector()
        def mask(a,b,r,h):
            t=max(0,1-((x-a)/r)**2-((y-b)/h)**2)
            return t*t*(3-2*t)
        ex,ey,_=self.eye
        # The upper and lower margins have opposite aperture movement.
        lid=mask(ex,ey,.021,.013)
        tail=mask(ex+.012,ey,.021,.012)
        cheek=mask(.039,ey-.013,.022,.018)
        lip=self.lip_level
        corner=mask(.024,lip,.023,.019)
        middle=mask(0,lip,.021,.014)
        if mode=='smile':
            dx=.0033*corner
            dy=.0049*corner+.0011*tail+.0016*cheek-.17*(y-ey)*lid
            dz=.0011*cheek-.0014*corner
        elif mode=='sorrow':
            dx=-.0014*corner
            dy=-.0048*corner+.00031*middle-.0028*tail-.0007*lid-.10*(y-ey)*lid
            dz=.0011*middle
        else:
            dx=-.003*corner
            dy=.0024*lid+.24*(y-ey)*lid+.13*(y-lip)*middle
            dz=.0021*middle
        depth=(z-self.lip_depth+.018)/.013 if y<.019 else (z-.067)/.012
        depth=max(0,min(1,depth))
        return Vector((sign*dx,dy,dz))*(depth*depth*(3-2*depth))

    def add_emotions(self,obj,extra=None):
        for mode in self.emotions:
            key=obj.shape_key_add(name=mode)
            for i,v in enumerate(obj.data.vertices):
                delta=self.expression_delta(v.co,mode)
                if extra is not None:delta+=extra(mode,i)
                if delta.length_squared>1.6e-8:key.data[i].co=v.co+delta

    def delta(self, delta):
        return Vector((delta.x * self.width, delta.y, delta.z)) * self.scale

    def head(self, parent, material, color_fn, high):
        neck_y=self.joints['joint-neck'].y
        # Retain the continuous anatomical neck down inside the garment, rather
        # than hiding a short cut edge behind a separate cloth-colored cylinder.
        source_faces = [f for f in GROUPS['body'] if all(self.rest_vertices[i].y > neck_y-.065 for i, _ in f)]
        ids = sorted(set(i for f in source_faces for i, _ in f))
        index = {old: new for new, old in enumerate(ids)}
        coordinates = [self.local(self.vertices[i]) for i in ids]
        # Keep the lower boundary inside the collar. Cutting by X discarded
        # whole faces and left visible saw-tooth edges beside the neck.
        protected_face=[]
        # HM08 vertex 791 is the central inferior chin landmark, retained by
        # MPFB. Fit only below this moving anatomical boundary, never the jaw.
        chin_y=self.vertices[791].y*self.scale
        for old,p in zip(ids,coordinates):
            world=p+self.head_position
            rest=self.rest_vertices[old]
            if world.y>=chin_y and rest.z>self.joints['joint-neck'].z+.083:
                protected_face.append((p,p.copy()))
            weight=max(0,min(1,(chin_y-world.y)/.004))
            if weight:
                base=max(0,min(1,(neck_y-.010-world.y)/.040))
                rx,rz=(.047-.014*base,.043-.016*base) if self.design['anatomy']['gender']>=.5 else (.039-.012*base,.035-.012*base)
                center_z=self.joints['joint-neck'].z-.010*base
                radial=((world.x/rx)**2+((world.z-center_z)/rz)**2)**.5
                if radial>1:
                    factor=1-weight*(1-1/radial)
                    p.x*=factor
                    p.z=(world.z-center_z)*factor+center_z-self.head_position.z
        # Relax the neck surface after fitting; retain the face and jaw exactly.
        # This removes a visible rim where the anatomical nape meets the taper.
        neighbors=[set() for _ in coordinates]
        for face in source_faces:
            ring=[index[i] for i,_ in face]
            for a,b in zip(ring,ring[1:]+ring[:1]):
                neighbors[a].add(b);neighbors[b].add(a)
        protected_ids={id(p) for p,_ in protected_face}
        neck_ids=[i for i,p in enumerate(coordinates) if id(p) not in protected_ids and (p+self.head_position).y<chin_y+.018 and ((p+self.head_position).y<chin_y or (p+self.head_position).z<self.joints['joint-neck'].z+.020)]
        for _ in range(6):
            relaxed={i:coordinates[i].lerp(sum((coordinates[j] for j in neighbors[i]),Vector())/len(neighbors[i]),.35) for i in neck_ids if neighbors[i]}
            for i,p in relaxed.items():coordinates[i][:]=p
        # Taper the lower nape to a continuous neck. The original cap fitted
        # only below the chin point, leaving an abrupt bulb at the throat.
        for i,p in enumerate(coordinates):
            if id(p) in protected_ids:continue
            q=p+self.head_position
            t=max(0,min(1,(chin_y+.060-q.y)/.049))
            if q.y>=chin_y:
                t*=max(0,min(1,(.083+self.joints['joint-neck'].z-self.rest_vertices[ids[i]].z)/.020))
            t=t*t*(3-2*t)
            f=.040 if self.design['anatomy']['gender']>=.5 else .034
            center=self.joints['joint-neck'].z-.005
            radius=math.hypot(q.x,(q.z-center)*1.10)
            if radius>f*.5:
                k=1-t*(1-f/radius)
                p.x*=k;p.z=(q.z-center)*k+center-self.head_position.z
        # Smooth the continuous under-chin transition after fitting.
        for _ in range(12):
            relaxed={i:coordinates[i].lerp(sum((coordinates[j] for j in neighbors[i]),Vector())/len(neighbors[i]),.38)
                     for i,p in enumerate(coordinates) if id(p) not in protected_ids and p.y<self.jaw.y+.026 and neighbors[i]}
            for i,p in relaxed.items():coordinates[i][:]=p
        assert protected_face, 'Facial region must be present'
        assert all((p-original).length<1e-8 for p,original in protected_face), 'Collar fitting must not retract the jaw or deform the face'
        faces = [[(index[i], uv) for i, uv in face] for face in source_faces]
        obj = make_mesh(self.identity + '_face', [self.sculpt(p) for p in coordinates], faces, UV, material, parent)
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
        color = obj.data.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='CORNER')
        for loop in obj.data.loops: color.data[loop.index].color = color_fn(coordinates[loop.vertex_index])
        obj.shape_key_add(name='Basis')
        for name, targets in [('blink', ['eye-left-closure', 'eye-right-closure']), ('speak', ['mouth-open'])]:
            key = obj.shape_key_add(name=name)
            for t in targets:
                for old, delta in target(t).items():
                    if old in index: key.data[index[old]].co = self.sculpt(coordinates[index[old]]+self.delta(delta))
        if high: obj = subdivide_shape_keys(obj)
        self.lip_level=self.sculpt(self.mouth).y
        self.lip_depth=self.sculpt(self.mouth).z
        self.add_emotions(obj)
        obj['anatomySource'] = PROVENANCE['assetId']
        obj['collarProtectedFaceVertices']=len(protected_face)
        return obj

    def eyes(self, parent, material):
        scales, mapping = {}, []
        for line in (SOURCE / 'high-poly.mhclo').read_text().splitlines():
            a = line.split()
            if not a: continue
            if a[0] in ['x_scale', 'y_scale', 'z_scale']:
                axis = 'xyz'.index(a[0][0])
                scales[axis] = abs(self.vertices[int(a[1])][axis] - self.vertices[int(a[2])][axis]) / float(a[3])
            elif a[0].isdigit() and len(a) == 9: mapping.append(a)
        fitted = []
        assert len(mapping) == len(EYE_BASE)
        for row in mapping:
            p = sum((self.vertices[int(row[i])] * float(row[i+3]) for i in range(3)), Vector())
            p += Vector(float(row[i+6]) * scales[i] for i in range(3))
            point=self.local(p);point.z+=.0005
            fitted.append(self.sculpt(point))
        faces=[face for face in sum(EYE_GROUPS.values(), []) if not all(EYE_UV[uv][0]>.82 and EYE_UV[uv][1]<.18 for _,uv in face)]
        uv=[(cx+(u-cx)*.88,cy+(v-cy)*.84-.004) for u,v in EYE_UV for cx,cy in [((.28,.29) if u<.5 else (.71,.70))]]
        for side,label in [(-1,'leftEye'),(1,'rightEye')]:
            # A common head pivot cannot converge both pupils on a book.
            # The optical axis is local +Z, with each socket centred on its
            # measured MPFB eye joint. A runtime look target can drive both.
            center=self.sculpt(Vector((side*self.eye.x,self.eye.y,self.eye.z)))
            selected=[face for face in faces if fitted[face[0][0]].x*side>0]
            ids=sorted({index for face in selected for index,_ in face})
            mapping={index:i for i,index in enumerate(ids)}
            local_faces=[[(mapping[i],u) for i,u in face] for face in selected]
            obj=make_mesh(self.identity+'_'+label,[fitted[i]-center for i in ids],local_faces,uv,material,parent)
            obj.location=center
            obj['orbitalPivot']=True
            self.eye_positions.append(center)

    def foot(self,parent,side,material,rgba):
        """A continuous ankle and bare foot for the snow scene. Retain
        the HM08 toe and heel outlines and place the sole on the floor."""
        anchor=self.joints['joint-'+('l' if side>0 else 'r')+'-ankle']
        faces=[f for f in GROUPS['body'] if all(self.rest_vertices[i].y<.159 and self.rest_vertices[i].x*side>.04 for i,_ in f)]
        ids=sorted({i for f in faces for i,_ in f})
        index={v:i for i,v in enumerate(ids)}
        offset=min(self.rest_vertices[i].y for i in ids)
        coords=[]
        for i in ids:
            x,y,z=self.rest_vertices[i]
            coords.append(((x-anchor.x)*.95,y-offset+.0015-parent.location.y,(z-anchor.z)*.91))
        name=self.identity+('_leftFoot' if side<0 else '_rightFoot')
        obj=make_mesh(name,coords,[[(index[i],uv) for i,uv in f] for f in faces],UV,material,parent)
        attr=obj.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
        for item in attr.data:item.color=rgba
        dec=obj.modifiers.new('Anatomical foot detail','DECIMATE')
        dec.ratio=.62
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.modifier_apply(modifier=dec.name)
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
        obj['bareFoot']=True
        return obj

    def hand(self, parent, side, material, rgba, high):
        name = 'l' if side > 0 else 'r'
        wrist = average_group(self.vertices, 'joint-' + name + '-hand')
        tip = average_group(self.vertices, 'joint-' + name + '-finger-3-4')
        index_tip = average_group(self.vertices, 'joint-' + name + '-finger-2-1')
        pinky = average_group(self.vertices, 'joint-' + name + '-finger-5-1')
        length = (tip - wrist).normalized()
        across = index_tip - pinky
        across = (across - length * across.dot(length)).normalized()
        normal = across.cross(length).normalized()
        source = Matrix((across, length, normal)).transposed()
        to_long = Vector((0, -1, 0))
        to_across = Vector((-side, 0, 0))
        to_normal = to_across.cross(to_long).normalized()
        rotation = Matrix((to_across, to_long, to_normal)).transposed() @ source.transposed()
        neutral_wrist = average_group(BASE, 'joint-' + name + '-hand')
        neutral_tip = average_group(BASE, 'joint-' + name + '-finger-3-4')
        neutral_axis = (neutral_tip-neutral_wrist).normalized()
        fs = [f for f in GROUPS['body'] if all(BASE[i].x * side > 3.75 and (BASE[i]-neutral_wrist).dot(neutral_axis)>-.20 for i, _ in f)]
        ids = sorted(set(i for f in fs for i, _ in f)); index = {v:i for i,v in enumerate(ids)}
        coords = [rotation @ (self.vertices[i]-wrist) * self.scale + Vector((0,-self.fore_length,.004)) for i in ids]
        obj = make_mesh(self.identity + ('_leftHand' if side<0 else '_rightHand'), coords, [[(index[i],uv) for i,uv in f] for f in fs], UV, material, parent)
        attr = obj.data.color_attributes.new(name='Color', type='FLOAT_COLOR', domain='CORNER')
        for item in attr.data: item.color = rgba
        if not high:
            # Recompute the analytical finger curl after simplification, so a
            # mobile hand retains its grasp target without morph remapping.
            dec=obj.modifiers.new('Finger detail','DECIMATE')
            dec.ratio=.47
            bpy.context.view_layer.objects.active=obj
            bpy.ops.object.modifier_apply(modifier=dec.name)
            coords=[v.co.copy() for v in obj.data.vertices]
        obj.data.uv_layers.remove(obj.data.uv_layers[0])
        # Local -Z is the palm side for BOTH hands. Use the source knuckles
        # and interphalangeal pivots, so a grip wraps toward the thumb and
        # the neutral hand does not retain the open construction pose.
        joints=[]
        for i in range(1,6):
            chain=[]
            for j in range(1,5):
                joint=average_group(self.vertices,f'joint-{name}-finger-{i}-{j}')
                chain.append(rotation@(joint-wrist)*self.scale+Vector((0,-self.fore_length,.004)))
            joints.append(chain)
        def smooth(t):
            t=max(0,min(1,t));return t*t*(3-2*t)
        def distance(a,b,x):
            t=max(0,min(1,(x-a).dot(b-a)/(b-a).length_squared))
            return (a+(b-a)*t-x).length_squared
        def finger_index(x):
            distances=[min(distance(a,b,x) for a,b in zip(chain,chain[1:])) for chain in joints]
            return distances.index(min(distances))
        def bent(co,index,closed):
            p=co.copy()
            chain=joints[index]
            if index==0:
                # Thumb opposition begins at the basal joint. The blend
                # across the thenar surface avoids a crease in the palm.
                w=smooth((-side*p.x-.022)/.025)*smooth((-p.y-self.fore_length-.022)/.034)
                angle=.36+.42*closed
                p=chain[0]+Matrix.Rotation(side*angle*w,3,'Z')@(p-chain[0])
                p.z-=(.003+.009*closed)*w
                return p
            # Draw the fanned fingers together without scaling their widths.
            w=smooth((chain[0].y-co.y+.008)/(chain[0].y-chain[-1].y+.004))
            p.x-=(chain[-1].x-chain[0].x)*w*(.87+.11*closed)
            correction=Vector((chain[-1].x-chain[0].x,0,0))*(.87+.11*closed)
            for j,angle in [(2,.42),(1,.77),(0,.61)]:
                pivot=chain[j]
                w=smooth((pivot.y-co.y+.011)/.022)
                pivot=pivot-correction*smooth((chain[0].y-pivot.y+.008)/(chain[0].y-chain[-1].y+.004))
                flex=(.032+.050*index)+closed*(.83+.034*index)
                p=pivot+Matrix.Rotation(w*angle*flex,3,'X')@(p-pivot)
            return p
        initial=[]
        for co in coords:
            index=finger_index(co)
            initial.append((bent(co,index,0),bent(co,index,1)))
        for vertex,(open_pose,_) in zip(obj.data.vertices,initial):vertex.co=open_pose
        obj.shape_key_add(name='Basis')
        grasp=obj.shape_key_add(name='grasp')
        for point,(_,closed_pose) in zip(grasp.data,initial):point.co=closed_pose
        return obj

    def lids(self, parent, ink):
        """The ink follows the actual HM08 lid margin on both blend shapes."""
        outer=[63,60,57,54,1,0,6,9,12,15,18,21]
        coords=[];closed=[];faces=[]
        for side,start,morph in [(-1,0,'eye-right-closure'),(1,6784,'eye-left-closure')]:
            row=target(morph)
            for j,index in enumerate(outer):
                i=start+index
                p=self.local(self.vertices[i])
                delta=self.delta(row.get(i,Vector()))
                t=j/(len(outer)-1)
                r=.00023+.00125*math.sin(math.pi*t)**.76
                flare=max(0,(t-.73)/.27)**1.7*(.33 if self.design['anatomy']['gender']>.5 else 1.)
                for u in [-.12,1.]:
                    offset=Vector((side*.005*flare,.004*flare+u*r,.0008+.0012*math.sin(math.pi*t)))
                    coords.append(self.sculpt(p)+offset)
                    closed.append(self.sculpt(p+delta)+offset)
                if j:
                    k=len(coords)
                    ring=(k-4,k-2,k-1,k-3)
                    faces.append(ring if side>0 else tuple(reversed(ring)))
        first_lower=len(coords)
        lower=[72,53,50,47,44,41,36,33,30,27,24]
        tint=[]
        for side,start,morph in [(-1,0,'eye-right-closure'),(1,6784,'eye-left-closure')]:
            row=target(morph)
            for j,index in enumerate(lower):
                i=start+index
                p=self.local(self.vertices[i])
                t=j/(len(lower)-1)
                for sign in [-1,1]:
                    offset=Vector((0,-.00025+sign*.000028,.00085))
                    coords.append(self.sculpt(p)+offset)
                    closed.append(self.sculpt(p+self.delta(row.get(i,Vector())))+offset)
                    tint.append(Vector((0,-.0004+sign*.00076*math.sin(math.pi*t),.00018)))
                if j:
                    k=len(coords)
                    ring=(k-4,k-2,k-1,k-3)
                    faces.append(ring if side>0 else tuple(reversed(ring)))
        # Return the lining into the cheeks to keep the mouth backed at
        # oblique angles. The warm incisor edge is tucked under the upper
        # lip with a dark gradient behind the resting seam.
        tooth=len(coords)
        mouth_colors=[]
        def oral_arc(width,rows,backing=False):
            for j in range(17):
                t=j/8-1
                for row,(dy,depth,shade) in enumerate(rows):
                    recess=.011*t*t+.012*t**4 if backing else .008*t*t
                    p=Vector((t*width,self.lip_level+dy+.0014*t*t,self.lip_depth-depth-recess))
                    coords.append(p);closed.append(p.copy())
                    # Keep the incisors bright at the centre in speech.
                    # The receding sides are in cheek shadow even when
                    # the resting lip curls up at the corner.
                    light=1-.73*t*t
                    if not backing:light*=1-.52*min(1,max(0,(abs(t)-.31)/.27))
                    mouth_colors.append(tuple(v*light for v in shade)+(1.,))
                    if j and row:
                        k=len(coords);n=len(rows)
                        faces.append((k-2-n,k-2,k-1,k-1-n))
        # The sides curl inside the cheeks and the lower lining recedes
        # behind the chin even during the combined speech and laugh pose.
        oral_arc(.026,[(-.023,.028,(.046,.010,.013)),(-.010,.019,(.134,.031,.034)),
                        (-.005,.014,(.092,.019,.021)),(.001,.016,(.044,.009,.008)),
                        (.011,.026,(.061,.012,.013))],backing=True)
        oral_arc(.014,[(-.00210,.009,(.126,.052,.048)),(-.00135,.008,(.315,.210,.166)),
                       (.0004,.008,(.087,.034,.025)),(.004,.010,(.070,.018,.016))])
        obj=make_mesh(self.identity+'_lashes',coords,[[(i,0) for i in f] for f in faces],[(0.,0.)],ink,parent)
        attr=obj.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
        for loop in obj.data.loops:
            attr.data[loop.index].color=(.032,.017,.017,1.) if loop.vertex_index<first_lower else (.55,.20,.18,1.) if loop.vertex_index<tooth else mouth_colors[loop.vertex_index-tooth]
        obj.shape_key_add(name='Basis')
        key=obj.shape_key_add(name='blink')
        for point,v in zip(key.data,closed):point.co=v
        def lining(mode,i):
            if i>=tooth:
                # Keep the jaw line stable when the lips spread around it.
                return -self.expression_delta(coords[i],mode)
            if mode=='sorrow' and i>=first_lower:return tint[i-first_lower]
            return Vector()
        self.add_emotions(obj,lining)
        return obj
