import {Color,Float32BufferAttribute,MathUtils,Mesh,type BufferGeometry,type Object3D} from 'three';

// The underlying dye lots are the colours in character-extras.json. Chapter
// 51's travelling clothes suggest the peach, green and blue of Xiren's stage
// palette. The cuts, motifs and these everyday pairings are interpretations.
const dye=(from:number,to:number)=>{
  const a=new Color(from),b=new Color(to);
  return new Color(b.r/a.r,b.g/a.g,b.b/a.b);
};
const threads={
  xiren:{coat:dye(0x9982a8,0xc67e78),band:dye(0x564861,0x365662),skirt:dye(0x4d6176,0x55795f),pearl:0x91c9bd},
  zijuan:{coat:dye(0x756384,0x695483),band:dye(0x493657,0x3f3056),skirt:dye(0x545068,0x4b4662),pearl:0xc0afd9},
  sheyue:{coat:dye(0xa091b0,0x82a4b5),band:dye(0x473857,0x334960),skirt:dye(0x493b57,0x3d4b60),pearl:0xd5ebed},
  xiaohong:{coat:null,band:null,skirt:null,pearl:0xe9b480},
};
const finished=new WeakSet<BufferGeometry>();
const cloth=['body_Woven_silk','left_continuousSleeve','right_continuousSleeve','skirt_Woven_silk'];

// These three costumes use violet for the cloth and warm ivory for the
// piping, printed stitches and cuff lining. Preserve their original tonal
// variation. The red jacket already stands apart. Never tint the shared
// material: the book, hands and hair have their own finishes.
export function finishMaidSilk(model:Object3D,id:string,outfit:string){
  if(id!==outfit||!Object.hasOwn(threads,id))return;
  const style=threads[id as keyof typeof threads];
  const pearl=dye(0x91c9bd,style.pearl);
  const tint=new Color();
  function fit(name:string,jewel=false){
    const mesh=model.getObjectByName(id+'_'+name);
    if(!(mesh instanceof Mesh)||finished.has(mesh.geometry))return;
    const g=mesh.geometry as BufferGeometry,source=g.attributes.color;
    if(source?.itemSize!==3)return;
    const skirt=name==='skirt_Woven_silk';
    const out=new Float32BufferAttribute(new Float32Array(source.count*3),3);
    for(let i=0;i<source.count;i++){
      const r=source.getX(i),green=source.getY(i),b=source.getZ(i);
      out.setXYZ(i,r,green,b);
      if(jewel){
        // The drops alone are sea green. Leave the gold and seed pearls.
        if(green>r&&green>b)tint.copy(pearl);else continue;
      }else{
        if(b<=r||!style.coat)continue;
        if(skirt){
          tint.copy(green>r||b-r<.21*b?style.skirt:style.band);
        }else{
          // Preserve the edge between the dark border and lighter ground.
          tint.copy(style.band).lerp(style.coat,MathUtils.smoothstep(b,.146,.216));
        }
      }
      out.setXYZ(i,r*tint.r,green*tint.g,b*tint.b);
    }
    g.setAttribute('color',out);
    finished.add(g);
  }
  if(style.coat)for(const part of cloth)fit(part);
  if(style.pearl!==0x91c9bd)fit('cranium_Polished_jade_and_enamel',true);
}
