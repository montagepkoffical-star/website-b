"""Make transparent storefront marks from the supplied MONTAGEPK artwork."""

from pathlib import Path
from PIL import Image


SOURCE = Path(__file__).resolve().parents[1] / "brand-source" / "montagepk-original.png"
DESTINATION = Path(__file__).resolve().parents[1] / "public" / "brand"


def make_mark(source: Image.Image, box: tuple[int, int, int, int], name: str, without_tagline: bool = False) -> None:
    mark = source.crop(box).convert("RGBA")
    pixels = mark.load()
    for y in range(mark.height):
        for x in range(mark.width):
            red, green, blue, _ = pixels[x, y]
            difference = max(abs(red - 254), abs(green - 250), abs(blue - 238))
            alpha = min(255, max(0, (difference - 42) * 5))
            if without_tagline and x > 370 and y > 238:
                alpha = 0
            pixels[x, y] = (red, green, blue, alpha)
    mark.save(DESTINATION / name, "WEBP", lossless=True)


if __name__ == "__main__":
    DESTINATION.mkdir(parents=True, exist_ok=True)
    artwork = Image.open(SOURCE)
    make_mark(artwork, (149, 325, 1410, 615), "montagepk-full.webp")
    make_mark(artwork, (149, 325, 1410, 608), "montagepk-header.webp", without_tagline=True)
    make_mark(artwork, (149, 325, 443, 608), "montagepk-icon.webp")
