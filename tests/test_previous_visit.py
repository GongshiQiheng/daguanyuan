"""The overlap window is one release and only covers published, named files."""
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts.previous_visit import retain_visit


class PriorVisitTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.old = Path(temp.name, 'old')
        self.current = Path(temp.name, 'current')
        self.public = self.old / 'dist'
        for root in (self.current, self.public):
            (root / 'assets').mkdir(parents=True)
            (root / 'data').mkdir()
            (root / 'index.html').write_bytes(b'html')
            (root / 'asset-index.json').write_bytes(b'{}')
            (root / 'assets' / 'same-12345678.js').write_bytes(b'same')
            (root / 'data' / 'repertory.json').write_bytes(b'now')
        self.old_repertory = self.public / 'data' / 'repertory.json'
        self.old_repertory.write_bytes(b'old')
        self.digest = hashlib.sha256(b'old').hexdigest()
        entries = {'data/repertory.json': {'bytes': 3, 'sha256': self.digest}}
        (self.public / 'asset-index.json').write_text(json.dumps({'revision': 'before', 'entries': entries}))

    def test_single_previous_release(self):
        (self.public / 'assets' / 'stage.esm-x93_Ae-6.css').write_bytes(b'css')
        (self.public / 'assets' / 'misc.js').write_bytes(b'misc')
        (self.public / '.previous' / 'assets').mkdir(parents=True)
        (self.public / '.previous' / 'assets' / 'stage-abcdefgh.js').write_bytes(b'older')
        (self.old / 'server').mkdir()
        (self.old / 'server' / 'private-01234567.js').write_bytes(b'private')
        result = retain_visit(self.old, self.current)
        files = [f for f in (self.current / '.previous').rglob('*') if f.is_file()]
        self.assertEqual(result['assets'], 1)
        self.assertEqual(result['versions']['data/repertory.json'], self.digest)
        self.assertCountEqual([f.name for f in files], ['stage.esm-x93_Ae-6.css', 'asset-index.json', 'repertory.json'])
        self.assertEqual((self.current / 'data/repertory.json').read_bytes(), b'now')
        self.assertEqual((self.current / '.previous' / self.digest / 'data/repertory.json').read_bytes(), b'old')

    def test_previous_geometry_only_retained_for_old_scripts(self):
        import brotli
        name = 'garden-shape-8ee69151673b1fc54b80.bin'
        (self.public / 'assets' / (name + '.br')).write_bytes(brotli.compress(b'previous geometry'))
        (self.public / 'assets' / 'private.bin').write_bytes(b'unpublished')
        retain_visit(self.old, self.current)
        previous = self.current / '.previous' / 'assets'
        self.assertEqual((previous / name).read_bytes(), b'previous geometry')
        self.assertFalse((previous / 'private.bin').exists())

    def test_previous_repertory_must_match_its_index(self):
        self.old_repertory.write_bytes(b'bad')
        with self.assertRaisesRegex(ValueError, 'repertory'):
            retain_visit(self.old, self.current)

    def test_identical_catalogues_need_no_second_copy(self):
        for name in ['data/repertory.json', 'asset-index.json']:
            (self.current / name).write_bytes((self.public / name).read_bytes())
        self.assertEqual(retain_visit(self.old, self.current)['versions'], {})
        self.assertFalse((self.current / '.previous').exists())
