#!/usr/bin/env python3
"""Bundle this checkout into a self-contained HTML playtest; no third-party packages."""
import argparse
import base64
import os
from pathlib import Path
import re


def build(output: Path) -> None:
    root = Path(__file__).resolve().parents[1]
    html = (root / 'index.html').read_text(encoding='utf-8')
    production_host = os.getenv('VERCEL_PROJECT_PRODUCTION_URL', '')
    if re.fullmatch(r'[a-zA-Z0-9.-]+\.[a-zA-Z0-9-]+', production_host):
        html = re.sub(
            r'(<link rel="canonical" href=")[^"]+',
            lambda match: f'{match[1]}https://{production_host}/',
            html,
            count=1,
        )
    assets = {}

    def inline_assets(source):
        def asset_literal(asset):
            relative = asset[2]
            if relative not in assets:
                payload = base64.b64encode((root / relative).read_bytes()).decode('ascii')
                extension = Path(relative).suffix.lower()
                mime = {'.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.txt': 'text/plain;charset=utf-8'}[extension]
                assets[relative] = 'data:' + mime + ';base64,' + payload
            return asset[1] + assets[relative] + asset[1]
        return re.sub(r'''(['"])(assets/[^'"]+\.(?:jpg|png|webp|woff|mp3|txt))\1''', asset_literal, source)

    def stylesheet(match):
        css = (root / match[1]).read_text(encoding='utf-8')
        return '<style>\n' + inline_assets(css) + '\n</style>'

    def script(match):
        source = (root / match[1]).read_text(encoding='utf-8')

        source = inline_assets(source)
        return '<script>\n' + source.replace('</script', '<\\/script') + '\n</script>'

    html = re.sub(r'<link rel="stylesheet" href="([^"]+)"\s*/>', stylesheet, html)
    html = re.sub(r'<script defer src="([^"]+)"></script>', script, html)
    if re.search(r'<script[^>]+src=|<link[^>]+stylesheet', html):
        raise ValueError('Unbundled external dependency remains')
    html = inline_assets(html)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding='utf-8', newline='\n')
    print(f'{output}: {output.stat().st_size:,} bytes; {len(assets)} embedded assets')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    build(parser.parse_args().output)
