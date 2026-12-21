"""Bundle the Sona interface into one response for high-latency static previews."""
from base64 import b64encode
from pathlib import Path
import re

web = Path(__file__).resolve().parents[1] / 'web'
design = web / 'design'
studio = web / 'studio'


def data_url(path, mime):
    return f'data:{mime};base64,' + b64encode(path.read_bytes()).decode()


def inline(match):
    path = (design / match[1].split('?')[0]).resolve()
    path.relative_to(web)
    source = path.read_text(encoding='utf-8')
    if path.suffix == '.css':
        if path.name == 'studio.css':
            source = source.replace('Manrope.ttf', data_url(studio / 'Manrope.ttf', 'font/ttf'))
            source += '\n/*' + (studio / 'Manrope-OFL.txt').read_text(encoding='utf-8') + '*/'
        if '</style' in source.lower():
            raise ValueError(path)
        return f'<style>\n{source}\n</style>'
    if path.name == 'deep.js':
        # Preserve the audio base URL when document.currentScript is inline.
        ref = 'globalThis.document?.currentScript?.src||globalThis.document?.baseURI'
        if ref not in source:
            raise ValueError('Check the audio base for inline playback')
        source = source.replace(ref, "new URL('../studio/',document.baseURI)")
    if '</script' in source.lower():
        raise ValueError(path)
    return f'<script>\n{source}\n</script>'


html = (design / 'index.html').read_text(encoding='utf-8')
html = html.replace('href="sona.svg"', 'href="' + data_url(design / 'sona.svg', 'image/svg+xml') + '"')
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline, html)
html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
if '<script src=' in html or '<link rel="stylesheet"' in html:
    raise ValueError('Unbundled player dependency')
target = design / 'start.html'
target.write_text(html, encoding='utf-8')
print(f'{target.name}: {target.stat().st_size:,} bytes')
