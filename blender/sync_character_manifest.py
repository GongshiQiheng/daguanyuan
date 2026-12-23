"""Verify all character exports, then refresh only their catalogue entries."""
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]


def digest(name):
    return hashlib.sha256((ROOT/name).read_bytes()).hexdigest()


def sync():
    descriptions={
        'makehuman-hm08-anatomy':'Adapted CC0 heads, hands, iris map and expressions. Sculpted face contours, painted skin, eyelid movement, speech and grasp morphs. No MakeHuman application code imported.',
        'mpfb-asian-character-bases':'Four measured CC0 anatomical bases from the pinned MPFB tool. The additional cast uses individually shaped variants of these bases.',
        'style3d-ming-clothing':'Extracted standing costume, fitted it to Daiyu, Baochai and Wang Xifeng, replaced the six hanging sleeve panels with a continuous articulated pattern, simplified panels, merged identical materials and tinted silk textures.'
    }
    exports=[]
    for name in ['manifest','extras','periods']:
        m=json.loads((ROOT/'public/textures/characters'/f'{name}.json').read_text())
        for item in [*m['files'],*m['generatorDependencies']]:
            assert digest(item['path'])==item['sha256'],item['path']
        for key in ['configuration','generator']:
            assert digest(m[key])==m[key+'Sha256'],m[key]
        for f in m['files']:
            for text in f.get('sourceTexts',[]):assert digest(text['path'])==text['sha256'],text['path']
        exports.append(m)
    catalogue=ROOT/'assets/manifest.json'
    records=json.loads(catalogue.read_text())
    touched=set()
    for record in records:
        key=record['assetId']
        if key not in descriptions:continue
        assert key not in touched and record['status']=='approved'
        touched.add(key)
        source=record['sourceFile']
        provenance=json.loads((ROOT/source).read_text())
        assert provenance['assetId']==key and (ROOT/provenance['licenseEvidencePath']).is_file()
        for item in provenance['files']:
            assert digest(item['path'])==item['sha256'],item['path']
        derivatives=[]
        for m in exports:
            matches=[a for a in m['externalAssets'] if a['assetId']==key]
            if not matches:continue
            assert matches[0]['provenance']==source and matches[0]['sha256']==digest(source)
            assert matches[0]['license']==provenance['license']
            derivatives.extend(f for f in m['files'] if key!='style3d-ming-clothing' or f['agent'] in ('daiyu','baochai','wangxifeng'))
        assert derivatives
        record.update(sourceSha256=digest(source),derivativeFiles=[f['path'] for f in derivatives],
                      derivativeSha256=[f['sha256'] for f in derivatives],modifications=descriptions[key],
                      usage='Local three-dimensional actors and portraits. Costumes and identities are fictional interpretations.')
    assert touched==set(descriptions)
    catalogue.write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n')


if __name__=='__main__':
    sync()
