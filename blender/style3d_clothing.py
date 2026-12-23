"""Fit the reviewed CC BY standing Ming garment to the MPFB body rig."""
import bpy,math,numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
ROOT=Path(__file__).resolve().parents[1]
def smooth(x):
    x=max(0,min(1,x));return x*x*(3-2*x)
def create_cloth_rig(cid,anatomy,body):
    shoulder=anatomy.joints['joint-l-shoulder'];upper=(shoulder-anatomy.joints['joint-l-elbow']).length
    ad=bpy.data.armatures.new(cid+'_clothSkeleton');rig=bpy.data.objects.new(cid+'_clothRig',ad);bpy.context.scene.collection.objects.link(rig);rig.parent=body
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    anchor=ad.edit_bones.new(cid+'_clothBody');anchor.head=(0,0,0);anchor.tail=(0,.1,0)
    for side,label in [(-1,'left'),(1,'right')]:
        arm=ad.edit_bones.new(cid+'_cloth_'+label+'Arm');arm.head=(side*shoulder.x,shoulder.y,shoulder.z);arm.tail=arm.head+Vector((0,.1,0));arm.parent=anchor
        fore=ad.edit_bones.new(cid+'_cloth_'+label+'Forearm');fore.head=arm.head+Vector((0,-upper,0));fore.tail=fore.head+Vector((0,.1,0));fore.parent=arm
    bpy.ops.object.mode_set(mode='OBJECT')
    for part in ['leftArm','rightArm','leftForearm','rightForearm']:
        bone=rig.pose.bones[cid+'_cloth_'+part];bone.rotation_mode='XYZ'
        con=bone.constraints.new('COPY_ROTATION');con.target=bpy.data.objects[cid+'_'+part];con.target_space='LOCAL';con.owner_space='LOCAL'
    return rig

def install(cid,anatomy,body,high):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/characters/style3d/ming-standing-clothing.glb'))
    imported=list(set(bpy.data.objects)-before)
    clothes=[o for o in imported if o.type=='MESH']
    # The standing asset's hanging sleeve panels span both the wrist and
    # waist. Replace these six panels with our shoulder-to-wrist pattern
    # while retaining the source jacket, buttons, collar, sash and skirt.
    for obj in clothes[:]:
        if obj.get('sourceMaterial') in {'12_front'+str(i) for i in [3,4,5,8,12,13]}:
            clothes.remove(obj);imported.remove(obj)
            bpy.data.objects.remove(obj,do_unlink=True)
    palette={'daiyu':((.76,.90,.85),(.25,.43,.41)),'baochai':((1.,.93,.76),(.47,.35,.24)),'wangxifeng':((.68,.25,.24),(.32,.12,.17))}[cid]
    images={}
    materials={m for o in clothes for m in o.data.materials}
    for mat in materials:
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        if not bsdf:continue
        links=bsdf.inputs['Base Color'].links
        node=links[0].from_node if links else None
        if node and node.type=='TEX_IMAGE':
            original=node.image
            if original not in images:
                img=original.copy();img.name=cid+' embroidered silk'
                size=1536 if high else 512
                if max(img.size)>size:img.scale(size,size)
                pixels=np.empty(len(img.pixels),dtype=np.float32);img.pixels.foreach_get(pixels);rgba=pixels.reshape(-1,4);rgb=rgba[:,:3]
                blue=(rgb[:,2]>rgb[:,0]*1.13)&(rgb[:,2]>.06)
                luminance=rgb.max(axis=1)
                rgb[blue]=luminance[blue,None]*np.array(palette[1])[None,:]/max(palette[1])
                pale=(rgb.min(axis=1)>.45)&~blue
                rgb[pale]*=np.array(palette[0])[None,:]
                rgba[:,3]=1;img.pixels.foreach_set(pixels)
                cache=ROOT/'.local/characters-ming-20260927'/f'{cid}-cloth-{len(images)}-{high}.jpg'
                cache.parent.mkdir(parents=True,exist_ok=True)
                img.filepath_raw=str(cache);img.file_format='JPEG';img.save()
                img=bpy.data.images.load(str(cache),check_existing=False);img.pack();images[original]=img
            node.image=images[original]
        for node in mat.node_tree.nodes:
            if node.type=='TEX_IMAGE' and node.image and not high and max(node.image.size)>512:node.image.scale(512,512)
    shoulder=anatomy.joints['joint-l-shoulder']
    height=anatomy.design['anatomy']['height'];scale=shoulder.x/.185
    rig=create_cloth_rig(cid,anatomy,body)
    for obj in clothes:
        # Prepared asset deliberately exports Y-up coordinates without conversion.
        matname=obj.get('sourceMaterial','');world=obj.matrix_world.copy()
        obj.parent=body;obj.matrix_world=Matrix.Identity(4)
        obj.name=cid+'_ming_'+matname
        for mat in obj.data.materials:
            mat.use_backface_culling=True
            bsdf=mat.node_tree.nodes.get('Principled BSDF')
            for socket in ['Alpha','Emission Color']:
                if bsdf:
                    for link in list(bsdf.inputs[socket].links):mat.node_tree.links.remove(link)
            if bsdf:
                bsdf.inputs['Alpha'].default_value=1
                bsdf.inputs['Emission Color'].default_value=(0,0,0,1)
                bsdf.inputs['Roughness'].default_value=.75
                # Fine weave is below the resolution of the distant view.
                if not high:
                    for link in list(bsdf.inputs['Normal'].links):mat.node_tree.links.remove(link)
        for v in obj.data.vertices:
            p=world@v.co
            # Importer rotates a glTF Y-up mesh into Blender Z-up.
            src=Vector((p.x,p.z,-p.y));side=1 if src.x>0 else -1
            # Preserve jacket length and the high skirt waistband, while locating
            # the standing collar at the actual body neck rather than head height.
            knots=[(0,.055),(.96,height*.50),(1.10,height*.585),(1.425,shoulder.y),(1.548,anatomy.joints['joint-neck'].y-.020)]
            y=src.y
            for (a,b),(c,d) in zip(knots,knots[1:]):
                if src.y<=c:y=b+(src.y-a)/(c-a)*(d-b);break
            else:y=knots[-1][1]+(src.y-knots[-1][0])*scale
            torso=Vector((src.x*scale,y,src.z*scale))
            v.co=torso
            height_fraction=y/height
            if matname.startswith('12_front'):
                v.co.y+=.010*smooth((.15-abs(v.co.x))/.09)*smooth((y-shoulder.y+.07)/.07)
                # The standing cut extends into the arm. Tuck the remnant
                # into the inset lining instead of weighting it to the wrist.
                seam=smooth((abs(src.x)-.112)/.086)*smooth((src.y-1.13)/.08)
                inset=Vector((side*(shoulder.x-.020),shoulder.y-.061+(src.y-1.26)*.45,.008+.39*src.z))
                v.co=v.co.lerp(inset,seam)
                if v.co.z<-.069:
                    v.co.z+=(-.069-v.co.z)*.82*smooth((src.y-.94)/.255)
            if height_fraction<.56:
                w=smooth((.56-height_fraction)/.45)
                v.co.x*=1+w*{'daiyu':.15,'baochai':.25,'wangxifeng':.08}[cid]
                v.co.z*=1+.08*w
        obj.data.normals_split_custom_set([(0,0,0)]*len(obj.data.loops))
        obj.data.update()
        bpy.context.view_layer.objects.active=obj
        pleated=matname in ('1_front6','1_front7','1_front9','1_front11')
        if not high:
            # Reallocate some of the button budget to the four overlapping
            # skirt panels. The former cut gave each 8 mm button nearly
            # 300 triangles, yet left angular breaks in the long pleats.
            dec=obj.modifiers.new('Mobile garment detail','DECIMATE')
            # Xifeng's tighter skirt needs a few more faces where the
            # layers close at the knee. Keep each actor below 55k total.
            panel_ratio=.267 if cid=='wangxifeng' else .242
            dec.ratio=.095 if matname.startswith('material') else panel_ratio if pleated else .22
            bpy.ops.object.modifier_apply(modifier=dec.name)
        for p in obj.data.polygons:p.use_smooth=True
        if not high and pleated:
            # Separate the normals of opposing faces after simplification.
            # Smoothing through the inner fold darkens the outward panel.
            obj.data.set_sharp_from_angle(angle=math.radians(44))
    for obj in imported:
        if obj.type!='MESH':bpy.data.objects.remove(obj,do_unlink=True)
    # Join the separate panels of the same silk by map identities. The
    # imported stand-alone garment otherwise submits 40 identical materials.
    groups={}
    for obj in clothes:
        mat=obj.data.materials[0]
        nodes=mat.node_tree.nodes
        bsdf=nodes.get('Principled BSDF')
        base=bsdf.inputs['Base Color']
        key=(tuple(base.default_value),tuple(sorted(n.image.name for n in nodes if n.type=='TEX_IMAGE' and n.image)))
        groups.setdefault(key,[]).append(obj)
    panels=[]
    for items in groups.values():
        items.sort(key=lambda o:o.name)
        bpy.ops.object.select_all(action='DESELECT')
        for obj in items:
            obj.data.materials[0]=items[0].data.materials[0]
            obj.select_set(True)
        bpy.context.view_layer.objects.active=items[0]
        if len(items)>1:bpy.ops.object.join()
        panels.append(items[0])
    return rig,panels
