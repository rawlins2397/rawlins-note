"""生成 Rawlins 便签的应用图标（PNG / ICO）。

用法：python scripts/make-icons.py
依赖：Pillow
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RESOURCES = ROOT / "resources"
BUILD = ROOT / "build"

SIZE = 1024
TOP = (255, 255, 255, 0)
WHITE = (255, 255, 255, 255)


def gradient(size: int, start: tuple[int, int, int], end: tuple[int, int, int]) -> Image.Image:
    """对角线性渐变（左上 -> 右下）"""
    base = Image.new("RGB", (size, size))
    pixels = base.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            pixels[x, y] = (
                round(start[0] + (end[0] - start[0]) * t),
                round(start[1] + (end[1] - start[1]) * t),
                round(start[2] + (end[2] - start[2]) * t),
            )
    return base


def rounded_mask(size: int, radius: int, box: tuple[int, int, int, int] | None = None) -> Image.Image:
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle(box or (0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def build_icon(scale: int) -> Image.Image:
    """按比例绘制主图标，返回 RGBA 图像"""
    size = SIZE * scale // 4
    radius = int(size * 0.225)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    # 底板渐变
    body = gradient(size, (91, 124, 250), (150, 106, 240)).convert("RGBA")
    img.paste(body, (0, 0), rounded_mask(size, radius))

    # 顶部柔光
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gdraw = ImageDraw.Draw(glow)
    gdraw.ellipse(
        (int(-size * 0.2), int(-size * 0.45), int(size * 1.05), int(size * 0.5)),
        fill=(255, 255, 255, 46),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(int(size * 0.05)))
    img = Image.alpha_composite(img, Image.composite(glow, Image.new("RGBA", (size, size)), rounded_mask(size, radius)))

    draw = ImageDraw.Draw(img)

    # 纸张
    card_box = (
        int(size * 0.235),
        int(size * 0.225),
        int(size * 0.765),
        int(size * 0.775),
    )
    draw.rounded_rectangle(card_box, radius=int(size * 0.062), fill=WHITE)

    # 文本线条
    line_color = (110, 126, 232, 255)
    line_x = int(size * 0.325)
    line_h = int(size * 0.052)
    widths = [0.34, 0.28, 0.21]
    for index, width in enumerate(widths):
        top = int(size * (0.345 + index * 0.1))
        draw.rounded_rectangle(
            (line_x, top, line_x + int(size * width), top + line_h),
            radius=line_h // 2,
            fill=line_color,
        )

    # 右下角圆点
    dot_r = int(size * 0.052)
    dot_center = (int(size * 0.7), int(size * 0.705))
    draw.ellipse(
        (
            dot_center[0] - dot_r,
            dot_center[1] - dot_r,
            dot_center[0] + dot_r,
            dot_center[1] + dot_r,
        ),
        fill=(118, 132, 246, 255),
    )

    return img


def build_tray(scale: int) -> Image.Image:
    """托盘图标：小尺寸下更粗的线条，无纸张底板"""
    size = 32 * scale
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    radius = int(size * 0.24)
    body = gradient(size, (91, 124, 250), (150, 106, 240)).convert("RGBA")
    img.paste(body, (0, 0), rounded_mask(size, radius))

    draw = ImageDraw.Draw(img)
    line_h = max(2, int(size * 0.085))
    left = int(size * 0.26)
    for index, width in enumerate([0.48, 0.4, 0.3]):
        top = int(size * (0.29 + index * 0.19))
        draw.rounded_rectangle(
            (left, top, left + int(size * width), top + line_h),
            radius=line_h // 2,
            fill=(255, 255, 255, 255),
        )
    return img


def main() -> None:
    RESOURCES.mkdir(parents=True, exist_ok=True)
    BUILD.mkdir(parents=True, exist_ok=True)

    icon = build_icon(4)
    icon.resize((256, 256), Image.LANCZOS).save(RESOURCES / "icon.png")
    icon.save(
        BUILD / "icon.ico",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )

    build_tray(1).save(RESOURCES / "tray.png")


    print("icons written to", RESOURCES, BUILD)


if __name__ == "__main__":
    main()