"""Package the animation study as a single offline HTML; no image processing."""
import base64
from pathlib import Path

root = Path(__file__).resolve().parent
html = (root / 'index.html').read_text()
script = (root / 'preview.js').read_text()
for name in ['scene', 'minh', 'ba-tam']:
    payload = base64.b64encode((root / 'assets' / f'{name}.png').read_bytes()).decode()
    script = script.replace(f'assets/{name}.png', 'data:image/png;base64,' + payload)
html = html.replace('<script src="preview.js"></script>', '<script>\n' + script + '\n</script>')
output = Path('/workspace/playtest/VoDanh-NgoTro-Animation.html')
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html)
print(f'{output}: {output.stat().st_size:,} bytes')
