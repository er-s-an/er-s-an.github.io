"""Generate monochrome QR codes offline using ReportLab and Pillow."""
import re
import xml.etree.ElementTree as ET
from html import unescape
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image
from reportlab.graphics.barcode.qrencoder import QRCode, QRErrorCorrectLevel

ROOT = Path(__file__).resolve().parent
DEST = ROOT / "assets/qr"


def render(slug, link):
    code = QRCode(None, QRErrorCorrectLevel.Q)
    code.addData(link)
    code.version = max(5, code.calculate_version())  # Uniform size for current URLs
    code.make()
    border, scale = 4, 8
    side = code.moduleCount + 2 * border
    img = Image.new("1", (side, side), 1)
    for y, row in enumerate(code.modules, border):
        for x, dark in enumerate(row, border):
            if dark:
                img.putpixel((x, y), 0)
    path = DEST / f"{slug}.png"
    img = img.resize((side * scale,) * 2, Image.Resampling.NEAREST)
    img.save(path, optimize=True)
    print(path.name, img.size, path.stat().st_size, link)


if __name__ == "__main__":
    DEST.mkdir(exist_ok=True, parents=True)
    # Use the machine-readable RSS links and the permanent fragment IDs.
    articles = re.findall(r'<article class="writing-copy"[^>]*id="([a-z0-9-]+)">(.*?)</article>',
                          (ROOT / "index.html").read_text(), re.S)
    items = [item for item in ET.parse(ROOT / "writing.xml").findall("channel/item")
             if urlsplit(item.findtext("link")).hostname != "er-s-an.github.io"]
    if not articles or len(articles) != len(items):
        raise ValueError("Run python3 build-locales.py before preparing QR codes")
    for (slug, article), item in zip(articles, items):
        link = item.findtext("link")
        if link != unescape(re.search(r'href="([^"]+)"', article)[1]):
            raise ValueError(f"Stale feed for {slug}")
        render(slug, link)
