"""Offline fixtures for the public preflight. Never import the package builder."""
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.check_delivery_snapshot import SnapshotError, check_delivery_snapshot


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()


class DeliverySnapshotTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.files = {
            'models/playhouses/pavilion.glb': b'glTF-v1',
            'textures/shared/leaf.webp': b'leaf',
            'data/repertory.json': compact({'scenes': ['滴翠亭'], 'fiction': {'variations': []}}),
            'scene-manifest.json': b'{}',
        }
        for directory in ('public', 'dist'):
            for name, body in self.files.items():
                self.write(directory + '/' + name, body)
        self.entries = {name: {'bytes': len(body), 'sha256': hashlib.sha256(body).hexdigest()}
                        for name, body in self.files.items()}
        self.indexes = ('public/asset-index.json', 'dist/asset-index.json', 'config/runtime-delivery.json')
        self.write_indexes()
        self.manifest = {
            'index.html': {'file': 'assets/site-a.js', 'css': ['assets/site-a.css'],
                           'assets': ['assets/icon-a.svg'], 'dynamicImports': ['src/stage.tsx']},
            'src/stage.tsx': {'file': 'assets/stage-b.js'},
        }
        self.write('dist/.vite/manifest.json', compact(self.manifest))
        self.write('dist/index.html', b'<script type="module" src="./assets/site-a.js"></script>')
        self.write('dist/reading.html', b'<article>Reading</article>')
        for name in ['site-a.js', 'site-a.css', 'icon-a.svg', 'stage-b.js']:
            self.write('dist/assets/' + name, b'fixture')

    def write(self, path, body):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)

    def write_indexes(self, revision=None):
        revision = revision or hashlib.sha256(compact(self.entries)).hexdigest()[:20]
        for name in self.indexes:
            self.write(name, compact({'revision': revision, 'entries': self.entries}) + b'\n')

    def rejected(self):
        with self.assertRaisesRegex(SnapshotError, 'npm run build'):
            check_delivery_snapshot(self.root)

    def test_accepts_clean_snapshot_with_unreferenced_historical_files(self):
        self.write('dist/assets/site-old.js', b'old')
        self.write('dist/models/archived.glb', b'old')
        self.assertEqual(check_delivery_snapshot(self.root), self.manifest)
        self.assertFalse((self.root / '.deploy').exists())

    def test_each_index_must_agree(self):
        for name in self.indexes:
            with self.subTest(name=name):
                self.write(name, b'{}')
                self.rejected()
                self.write_indexes()

    def test_rejects_wrong_revision_even_with_three_identical_copies(self):
        self.write_indexes('0' * 20)
        self.rejected()

    def test_rejects_unindexed_or_stale_repertory(self):
        self.write('dist/data/repertory.json', b'{}')
        self.rejected()
        self.write('public/data/repertory.json', b'{}')
        self.rejected()
        del self.entries['data/repertory.json']
        self.write_indexes()
        self.rejected()

    def test_same_length_changes_on_either_side_cannot_pass(self):
        name = 'models/playhouses/pavilion.glb'
        for directory in ('public', 'dist'):
            with self.subTest(directory=directory):
                path = directory + '/' + name
                self.write(path, b'glTF-v2')
                self.rejected()
                self.write(path, self.files[name])

    def test_stale_size_and_missing_texture_fail(self):
        name = 'textures/shared/leaf.webp'
        self.entries[name]['bytes'] += 1
        self.write_indexes()
        self.rejected()
        self.entries[name]['bytes'] -= 1
        self.write_indexes()
        (self.root / 'public' / name).unlink()
        self.rejected()

    def test_missing_build_output_and_stale_html_fail(self):
        for path in ('dist/.vite/manifest.json', 'dist/assets/stage-b.js', 'dist/reading.html'):
            with self.subTest(path=path):
                body = (self.root / path).read_bytes()
                (self.root / path).unlink()
                self.rejected()
                self.write(path, body)
        self.write('dist/index.html', b'<script src="./assets/site-old.js"></script>')
        self.rejected()


if __name__ == '__main__':
    unittest.main()
