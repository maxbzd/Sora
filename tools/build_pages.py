"""Build the public Sona player from the tracked web distribution only."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'


def build(out):
    if out.exists() and any(out.iterdir()):
        raise SystemExit('Choose a new or empty output directory')
    subprocess.run([sys.executable, ROOT / 'tools/pack-player.py'], check=True)
    bundle = (WEB / 'design/start.html').read_text(encoding='utf-8')
    (out / 'design').mkdir(parents=True, exist_ok=True)
    (out / '.nojekyll').touch()
    (out / 'design/index.html').write_text(bundle, encoding='utf-8')
    # Resolve audio and icon URLs under the repository prefix on both routes.
    root = bundle.replace('../studio/', './studio/').replace('../design/', './design/')
    (out / 'index.html').write_text(root, encoding='utf-8')
    tracked = subprocess.check_output(
        ['git', 'ls-files', '-z', 'web/studio', 'web/design/sona.svg'], cwd=ROOT)
    for name in tracked.decode().rstrip('\0').split('\0'):
        source = ROOT / name
        relative = source.relative_to(WEB)
        public = source.suffix in {
            '.mp3', '.opus', '.bin', '.js', '.mjs', '.css', '.json', '.woff2', '.svg'
        } or source.name == 'Manrope-OFL.txt'
        if not public or 'scenario-bank' in relative.parts:
            continue
        if source.is_symlink() or not source.is_file():
            raise RuntimeError(f'Invalid public asset: {name}')
        with source.open('rb') as stream:
            if stream.read(64).startswith(b'version https://git-lfs'):
                raise RuntimeError(f'Unresolved LFS pointer: {name}')
        dest = out / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, dest)
    for path in ['design/sona.svg', 'studio/intro.mp3', 'studio/long/data/focus.bin',
                 'studio/audio/Focus-Timer-01.mp3', 'studio/Manrope-OFL.txt']:
        if not (out / path).stat().st_size:
            raise RuntimeError(f'Empty asset: {path}')
    size = sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    if size >= 1024**3:
        raise RuntimeError('Pages site exceeds 1 GiB')
    print(f'Sona: {size / 1024**2:.1f} MiB in {out}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path)
    build(parser.parse_args().output.resolve())
