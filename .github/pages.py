"""Build the Pages artifact from tracked static files. Never run preview code."""
import os
import re
import shutil
import subprocess
from html import escape
from pathlib import Path
from urllib.parse import quote

SITE = Path('_site')
REDESIGN = 'redesign/cartoon-studio'
ROOT = 'https://cutqxx.github.io/maestro/'


def git(*args):
    return subprocess.check_output(['git', *args])


def export(sha, folder, branch=None):
    # Read blobs directly, without checking out branch workflows, symlinks or filters.
    tree = git('ls-tree', '-rz', sha, '--', 'index.html', 'css', 'js', 'fonts')
    files = {}
    for item in tree.split(b'\0'):
        if not item:
            continue
        meta, name = item.split(b'\t', 1)
        mode, kind, oid = meta.split()
        if kind != b'blob' or mode not in (b'100644', b'100755'):
            raise ValueError('Only ordinary files can be published')
        files[name.decode()] = oid.decode()
    if not {'index.html', 'js/main.js', 'js/storage.js', 'css/base.css'} <= files.keys():
        raise ValueError('Incomplete site')

    html = git('cat-file', 'blob', files.pop('index.html')).decode()
    storage = git('cat-file', 'blob', files['js/storage.js']).decode()
    if branch and branch != REDESIGN:
        key = 'maestro-preview:' + quote(branch, safe='')
        storage, count = re.subn(r"""\bkey:\s*['"][^'"]+['"]""", f"key: '{key}'", storage, count=1)
        if not count:
            raise ValueError('Missing storage key')
    if branch == REDESIGN and 'maestro-cartoon-v1' not in storage:
        raise ValueError('Missing redesign storage key')

    assets = folder
    if branch:
        # Relative imports (including dynamic modules and fonts) all use the same revision.
        assets = folder / sha
        html = html.replace('<head>', f'<head>\n<base href="./{sha}/">', 1)
        html = html.replace('<title>', f'<title>[{escape(branch)}] ', 1)
    for name, oid in files.items():
        dest = assets / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        data = git('cat-file', 'blob', oid)
        if name == 'js/storage.js':
            data = storage.encode()
        if branch and name == 'js/originals.js':
            data = data.replace(b"'maestro-scores'", f"'maestro-scores:{quote(branch, safe='')}'".encode())
        if name.startswith('js/') and name.endswith('.js'):
            subprocess.run(['node', '--input-type=module', '--check'], input=data, check=True)
        dest.write_bytes(data)
    (folder / 'index.html').write_text(html)


def build():
    if SITE.exists():
        shutil.rmtree(SITE)
    export('HEAD', SITE)
    directory = SITE / 'preview'
    directory.mkdir()
    links = []
    refs = git('for-each-ref', '--format=%(objectname) %(refname:strip=3)', 'refs/remotes/origin/')
    for ref in refs.decode().splitlines():
        sha, branch = ref.split(' ', 1)
        if branch in ('HEAD', 'main', 'gh-pages') or branch.startswith('dependabot/'):
            continue
        route = 'redesign' if branch == REDESIGN else 'preview/' + branch
        folder = SITE / route
        try:
            export(sha, folder, branch)
        except (ValueError, subprocess.CalledProcessError) as error:
            print(f'Skipping {branch}: {error}')
            shutil.rmtree(folder, ignore_errors=True)
            continue
        url = ROOT + quote(route) + '/?v=' + sha[:8]
        links.append(f'<li><a href="{url}">{escape(branch)}</a> <code>{sha[:8]}</code></li>')
        print(url)
    (directory / 'index.html').write_text('''<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Maestro · Тестовые версии</title>
<style>body{font:18px system-ui;background:#fff5dd;color:#40212b;max-width:40rem;margin:8vh auto;padding:1rem}
a{color:#19584a;overflow-wrap:anywhere}li{margin:1.5em 0}code{color:#75505a}</style>
<a href="../">← Основная версия</a><h1>Maestro · Тестовые версии</h1>
<p>У каждой ветки свои песни, настройки и прогресс.</p><ul>''' + ''.join(links) + '</ul></html>')
    if 'GITHUB_STEP_SUMMARY' in os.environ:
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as summary:
            print(f'[Список тестовых версий]({ROOT}preview/)', file=summary)


if __name__ == '__main__':
    build()
