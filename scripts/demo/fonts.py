"""Optional offline font subset step. Run under the project Conda environment."""
from pathlib import Path
import hashlib
import json
import io
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root=Path(__file__).resolve().parents[2]
src=root/'.local/demo-fonts'
dest=root/'assets/demo/fonts'
fonts=[
    ('mashanzheng','MaShanZheng-Regular.ttf','6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb','brush',None),
    ('notoserifsc','NotoSerifSC%5Bwght%5D.ttf','050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9','song',500)
]
files=[p for p in sorted((root/'src/demo').rglob('*')) if p.suffix in {'.ts','.css','.tsx','.html'}]
files+=[root/f'data/canon/corpus/chapters/0{i}.txt' for i in (26,27,28)]
files+=sorted((root/'data/canon').glob('demo*.json'))
files+=[root/'data/canon/repertory-variations.json']
text=''.join(p.read_text(encoding='utf8') for p in files)
text+='大观园入梦门里没听清林黛玉贾宝玉晴雯薛宝钗小红坠儿春夜怡红院芒种滴翠亭花冢余音原著另拟推演试玩版二十六七八回'
chars={ord(c) for c in text}|set(range(32,127))|set(range(0x3000,0x3030))
out=[]
for family,name,checksum,short,w in fonts:
    original=(src/(family+'-'+name)).read_bytes()
    assert hashlib.sha256(original).hexdigest()==checksum
    font=TTFont(io.BytesIO(original),recalcTimestamp=False)
    if w:
        instantiateVariableFont(font,{'wght':w},inplace=True,optimize=True)
    conf=subset.Options()
    conf.name_IDs=[0,1,2,3,4,5,6,13,14]
    conf.hinting=False
    sub=subset.Subsetter(options=conf)
    sub.populate(unicodes=chars)
    sub.subset(font)
    font.flavor='woff2'
    target=dest/(short+'.woff2')
    font.save(target)
    url='https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/'+family+'/'
    out.append(dict(font=family,original=url+name,sha256=checksum,license=url+'OFL.txt',
        licenseSHA256=hashlib.sha256((src/(family+'-OFL.txt')).read_bytes()).hexdigest(),
        subset=target.name,weight=w,subsetSHA256=hashlib.sha256(target.read_bytes()).hexdigest()))
    print(short,target.stat().st_size,len(font.getBestCmap()))

# The regional Noto Serif SC does not include two Extension B ideographs
# in chapter 28. Add only those glyphs, under an original subset name.
chosen={0x23B20,0x23B36}
base=set(TTFont(dest/'song.woff2').getBestCmap())
chapters=''.join((root/f'data/canon/corpus/chapters/0{i}.txt').read_text(encoding='utf8') for i in (26,27,28))
assert {ord(c) for c in chapters if not c.isspace()}-base==chosen
origin='https://raw.githubusercontent.com/googlefonts/chinese/358a6fc9d17e8920f71f2b300f89e50cd90c9b22/fonts/HanaMin/'
source_sha='829543436cdf7b4c6730e2af5806fa406f8ddf0d4b656e0cd49c58d4db1c8d3c'
license_sha='3983a1b74d18bc5e9fe733224838af1045df28a68d677432462a5a85da1b689e'
original=(src/'hanaminb-HanaMinB.ttf').read_bytes()
license_bytes=(src/'hanaminb-LICENSE.txt').read_bytes()
assert hashlib.sha256(original).hexdigest()==source_sha
assert hashlib.sha256(license_bytes).hexdigest()==license_sha
font=TTFont(io.BytesIO(original),recalcTimestamp=False)
sub=subset.Subsetter(options=conf)
sub.populate(unicodes=chosen)
sub.subset(font)
names={1:'Rumeng Ext B',2:'Regular',3:'Rumeng Ext B 1.0',4:'Rumeng Ext B Regular',6:'RumengExtB-Regular'}
table=font['name']
table.names=[n for n in table.names if n.nameID not in names]
for code,name in names.items():
    table.setName(name,code,3,1,0x409)
font.flavor='woff2'
target=dest/'extra.woff2'
font.save(target)
(dest/'hanaminb-OFL.txt').write_bytes(license_bytes)
extra=TTFont(target)
assert set(extra.getBestCmap())==chosen
assert all(extra['glyf'][extra.getBestCmap()[c]].numberOfContours!=0 for c in chosen)
out.append(dict(font='hanaminb',original=origin+'HanaMinB.ttf',sha256=source_sha,license=origin+'LICENSE.txt',
    licenseSHA256=license_sha,subset=target.name,weight=400,renamed='Rumeng Ext B',codePoints=sorted(chosen),
    subsetSHA256=hashlib.sha256(target.read_bytes()).hexdigest()))
print('extra',target.stat().st_size,len(extra.getBestCmap()))
(dest/'source.json').write_text(json.dumps(out,indent=2)+'\n')
