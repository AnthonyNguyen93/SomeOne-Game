#!/usr/bin/env python3
"""Bundle this checkout into a self-contained HTML playtest; no third-party packages."""
import argparse
import base64
from pathlib import Path
import re


def build(output: Path) -> None:
    root = Path(__file__).resolve().parents[1]
    html = (root / 'index.html').read_text(encoding='utf-8')
    assets = {}

    def stylesheet(match):
        css = (root / match[1]).read_text(encoding='utf-8')
        return '<style>\n' + css + '\n</style>'

    def script(match):
        source = (root / match[1]).read_text(encoding='utf-8')

        def image_literal(asset):
            relative = asset[2]
            if relative not in assets:
                payload = base64.b64encode((root / relative).read_bytes()).decode('ascii')
                mime = 'image/png' if relative.endswith('.png') else 'image/jpeg'
                assets[relative] = 'data:' + mime + ';base64,' + payload
            return asset[1] + assets[relative] + asset[1]

        source = re.sub(r'''(['"])(assets/[^'"]+\.(?:jpg|png))\1''', image_literal, source)
        return '<script>\n' + source.replace('</script', '<\\/script') + '\n</script>'

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)"\s*/>', stylesheet, html)
    html = re.sub(r'<script defer src="([^"]+)"></script>', script, html)
    if re.search(r'<script[^>]+src=|<link[^>]+stylesheet', html):
        raise ValueError('Unbundled external dependency remains')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding='utf-8')
    print(f'{output}: {output.stat().st_size:,} bytes; {len(assets)} embedded images')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    build(parser.parse_args().output)
