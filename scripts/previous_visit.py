"""Carry forward one verified website's lazy imports, never its HTML or server."""
from hashlib import sha256
import json
from pathlib import Path
import re

HASHED = re.compile(r'[\w.-]+-[\w-]{8,}\.(?:js|css|json|svg|woff2|webp|png|jpg|wasm|bin)', re.ASCII)


def retain_visit(previous: Path, output: Path) -> dict:
    """Input is a trusted, previously published deployment package, not a user upload."""
    source = previous / 'dist'
    if not (source / 'index.html').is_file() or not (source / 'assets').is_dir():
        raise ValueError('Previous release must contain a published dist/')
    target = output / '.previous'
    # Work only from this release's own public assets. In particular do not
    # recurse into its .previous, .vite or any private server directory.
    copied = 0
    for path in sorted((source / 'assets').iterdir()):
        packed = path.suffix == '.br'
        name = path.stem if packed else path.name
        if not HASHED.fullmatch(name) or (output / 'assets' / name).is_file():
            continue
        if path.is_symlink() or not path.is_file():
            raise ValueError(f'Unexpected previous asset: {name}')
        if packed and path.with_suffix('').exists():
            continue
        raw = path.read_bytes()
        if packed:
            import brotli
            raw = brotli.decompress(raw)
        (target / 'assets').mkdir(parents=True, exist_ok=True)
        (target / 'assets' / name).write_bytes(raw)
        copied += 1

    index = json.loads((source / 'asset-index.json').read_bytes())
    versions = {}
    for name in ('asset-index.json', 'data/repertory.json'):
        path = source / name
        if path.is_symlink():
            raise ValueError(f'Unexpected previous catalogue: {name}')
        raw = path.read_bytes()
        digest = sha256(raw).hexdigest()
        if name != 'asset-index.json':
            entry = index['entries'][name]
            if digest != entry['sha256'] or len(raw) != entry['bytes']:
                raise ValueError('Previous repertory does not match the published index')
        if (output / name).read_bytes() == raw:
            continue
        file = target / digest / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(raw)
        versions[name] = digest
    return {'revision': index['revision'], 'assets': copied, 'versions': versions}
