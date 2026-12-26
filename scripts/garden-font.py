"""Build the website's small display face from a verified local source.
Use the project Conda environment with fonttools and brotli. No network.
"""
from pathlib import Path
import hashlib
import json
import shutil

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
src = root / '.local/demo-fonts'
dst = root / 'public/credits/garden'
dst.mkdir(parents=True, exist_ok=True)
base = json.loads((root / 'assets/demo/fonts/source.json').read_text())[0]
source = src / 'mashanzheng-MaShanZheng-Regular.ttf'
license_file = src / 'mashanzheng-OFL.txt'
sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
assert sha(source) == base['sha256']
assert sha(license_file) == base['licenseSHA256']

volumes = json.loads((root / 'data/canon/garden-volumes.json').read_text())['volumes']
# Only the wordmark, page titles and first screen require the brush face.
# Seal legends and place names use the same local Kai face as the rest of the book.
text = '大观园入梦一园山水已读合卷行笺' + ''.join(v['title'] for v in volumes)
chars = {ord(c) for c in text}
font = TTFont(source, recalcTimestamp=False)
assert chars <= font.getBestCmap().keys(), ''.join(chr(i) for i in chars - font.getBestCmap().keys())
options = subset.Options()
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
options.hinting = False
small = subset.Subsetter(options=options)
small.populate(unicodes=chars)
small.subset(font)
font.flavor = 'woff2'
out = root / 'src/assets/garden-titles.woff2'
font.save(out)
shutil.copyfile(license_file, dst / 'mashanzheng-OFL.txt')
meta = {**base, 'subset': str(out.relative_to(root)), 'subsetSHA256': sha(out), 'codepoints': len(chars)}
(dst / 'source.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2) + '\n')
print(out.name, len(chars), out.stat().st_size)
