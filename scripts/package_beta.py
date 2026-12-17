"""Embed the Vite production build and its glTF assets into a portable HTML file."""
from pathlib import Path
import base64
import json
import re
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
html = (dist / "index.html").read_text(encoding="utf8")
models = {p.stem: "data:model/gltf-binary;base64," + base64.b64encode(p.read_bytes()).decode()
          for p in (dist / "assets/models").glob("*.glb")}
def javascript(match):
    source = (dist / match[1]).read_text(encoding="utf8")
    return "<script>window.PRUVA_MODELS=" + json.dumps(models) + "</script><script type=module>" + source.replace("</script", "<\\/script") + "</script>"
html = re.sub(r'<script type="module"[^>]*src="([^"]+)"[^>]*></script>', javascript, html)
html = re.sub(r'<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>',
              lambda m: "<style>" + (dist / m[1]).read_text(encoding="utf8") + "</style>", html)
release = root / "release"
release.mkdir(exist_ok=True)
game = release / "Pruva-Beta.html"
notice = (root / "LICENSE").read_text(encoding="utf8") + "\n" + (root / "node_modules/three/LICENSE").read_text(encoding="utf8")
html = html.replace("</head>", "<!--\n" + notice + "\n-->\n</head>")
game.write_text(html, encoding="utf8")
with ZipFile(release / "Pruva-Beta.zip", "w", ZIP_DEFLATED) as bundle:
    bundle.write(game, game.name)
    bundle.write(root / "LICENSE", "LICENSE.txt")
    license_file = root / "node_modules/three/LICENSE"
    bundle.write(license_file, "Three-LICENSE.txt")
    bundle.writestr("Beni-oku.txt","Pruva Beta. ZIP içeriğini çıkarıp Pruva-Beta.html dosyasını güncel Chrome, Edge veya Firefox ile açın. WebGL 2 gereklidir. Kayıt tarayıcıda tutulur.")
