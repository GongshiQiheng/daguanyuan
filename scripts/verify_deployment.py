"""Read-only verification of the current Volcengine deployment (run in Conda)."""
import argparse
import hashlib
import json
import shlex
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

R = Path(__file__).resolve().parents[1]
TARGET = json.loads((R / 'deploy/volcengine/target.json').read_text())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ssh-target', required=True, help='Configured SSH alias or user@host')
    parser.add_argument('--ssh-config', type=Path, help='Optional OpenSSH configuration file')
    parser.add_argument('--proxy', help='Test through a local HTTP proxy instead of the direct route')
    args = parser.parse_args()
    ssh = ['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10']
    if args.ssh_config:
        ssh += ['-F', str(args.ssh_config.expanduser())]
    ssh += ['--', args.ssh_target]

    hostname = urlsplit(TARGET['url']).hostname
    curl = ['curl', '-q', '--silent', '--show-error', '--compressed', '--max-time', '90',
            '--connect-timeout', '15', '--retry', '1']
    if args.proxy:
        proxy = urlsplit(args.proxy)
        if (proxy.scheme != 'http' or proxy.hostname not in ('localhost', '127.0.0.1', '::1')
                or proxy.username or proxy.password or not proxy.port or proxy.path not in ('', '/')
                or proxy.query or proxy.fragment):
            parser.error('Pass a local proxy such as http://127.0.0.1:7897')
        curl += ['--noproxy', '', '--proxy', args.proxy]
    else:
        curl += ['--noproxy', '*', '--resolve', f'{hostname}:443:{TARGET["ip"]}']

    def get(path):
        return subprocess.check_output([*curl, '--fail', TARGET['url'] + path])

    assert json.loads(get('/healthz'))['status'] == 'ok'
    host = subprocess.check_output([*ssh, 'hostname'], text=True).strip()
    assert host == TARGET['host'], f'Unexpected SSH host: {host}'
    inspect = shlex.join(['docker', '-H', TARGET['dockerHost'], 'inspect', '--format',
                           '{{.State.Health.Status}}', 'daguanyuan'])
    assert subprocess.check_output([*ssh, inspect], text=True).strip() == 'healthy'

    manifest = json.loads((R / 'dist/.vite/manifest.json').read_text())
    files = {'index.html', 'reading.html', 'scene-manifest.json', 'asset-index.json'}
    for item in manifest.values():
        files.add(item['file'])
        files.update(item.get('css', []))
        files.update(item.get('assets', []))
    # The two layers and the moving door are loaded by URL outside Vite.
    # Check the same revisioned requests as the courtyard visitor.
    catalog = json.loads((R / 'dist/asset-index.json').read_text())['entries']
    story = {'models/playhouses/court/gate.glb'}
    story.update(f'models/{tier}/fast/yihongyuan{part}.glb'
                 for tier in ('places', 'places-low') for part in ('', '-finish'))
    files.update(story)
    # Keep TLS connections across the Vite chunks and limit simultaneous
    # transfers. Use numbered temporary files, never a server-supplied name.
    with TemporaryDirectory() as folder:
        command = [*curl, '--fail', '--fail-early', '--parallel', '--parallel-max', '4']
        snapshots = []
        for pos, path in enumerate(sorted(files)):
            temp = Path(folder, str(pos))
            suffix = '?v=' + catalog[path]['sha256'][:20] if path in story else ''
            command += ['--output', str(temp), TARGET['url'] + '/' + path + suffix]
            snapshots.append((temp, path))
        subprocess.run(command, check=True)
        for temp, path in snapshots:
            assert hashlib.sha256(temp.read_bytes()).digest() == hashlib.sha256((R / 'dist' / path).read_bytes()).digest(), path
    for path in ['/migrate.html', '/migration.js', '/.env', '/server/private-corpus/guiyou108/manifest.json']:
        code = subprocess.check_output([*curl, '-o', '/dev/null', '-w', '%{http_code}', TARGET['url'] + path], text=True)
        assert code == '404', (path, code)
    route = 'local proxy' if args.proxy else 'direct'
    print(f'Volcengine container healthy; {len(files)} HTTPS files match ({route}); obsolete/private paths return 404.')


if __name__ == '__main__':
    main()
