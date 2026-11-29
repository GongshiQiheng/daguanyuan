"""Read-only verification of the current Volcengine deployment (run in Conda)."""
import argparse
import hashlib
import json
import shlex
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

R = Path(__file__).resolve().parents[1]
TARGET = json.loads((R / 'deploy/volcengine/target.json').read_text())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ssh-target', required=True, help='Configured SSH alias or user@host')
    parser.add_argument('--ssh-config', type=Path, help='Optional OpenSSH configuration file')
    args = parser.parse_args()
    ssh = ['ssh', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes', '-o', 'ConnectTimeout=10']
    if args.ssh_config:
        ssh += ['-F', str(args.ssh_config.expanduser())]
    ssh += ['--', args.ssh_target]

    hostname = urlsplit(TARGET['url']).hostname
    curl = ['curl', '--silent', '--show-error', '--compressed', '--max-time', '60',
            '--noproxy', '*', '--resolve', f'{hostname}:443:{TARGET["ip"]}']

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
    for path in sorted(files):
        assert hashlib.sha256(get('/' + path)).digest() == hashlib.sha256((R / 'dist' / path).read_bytes()).digest(), path
    for path in ['/migrate.html', '/migration.js', '/.env', '/server/private-corpus/guiyou108/manifest.json']:
        code = subprocess.check_output([*curl, '-o', '/dev/null', '-w', '%{http_code}', TARGET['url'] + path], text=True)
        assert code == '404', (path, code)
    print(f'Volcengine container healthy; {len(files)} HTTPS files match; obsolete/private paths return 404.')


if __name__ == '__main__':
    main()
