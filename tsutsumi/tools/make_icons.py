# つつみかた のアプリアイコン（紅地に白い祝儀袋と水引）を生成する
# 使い方: python3 tsutsumi/tools/make_icons.py tsutsumi/icons （Pillow が必要）
import sys
from PIL import Image, ImageDraw
out = sys.argv[1]
S = 1024
img = Image.new("RGB", (S, S), "#a3243b")
d = ImageDraw.Draw(img)
# 袋（安全領域＝中央80%の内側に収める）
x0, y0, x1, y1 = 352, 196, 672, 828
d.rounded_rectangle((x0, y0, x1, y1), radius=18, fill="#fffdf9")
# 水引（紅白の帯）
by = 540
for i in range(5):
    d.rectangle((x0, by + i * 14, x1, by + i * 14 + 13), fill="#c8102e" if i % 2 == 0 else "#f6e3e5")
# 結び目と垂れ
cx = (x0 + x1) // 2
d.ellipse((cx - 46, by - 12, cx + 46, by + 80), outline="#c8102e", width=14)
d.line((cx - 24, by + 70, cx - 84, by + 210), fill="#c8102e", width=14)
d.line((cx + 24, by + 70, cx + 84, by + 210), fill="#c8102e", width=14)
# のし
d.polygon([(x1 - 64, y0 + 34), (x1 - 18, y0 + 58), (x1 - 46, y0 + 150)], fill="#e7c85a", outline="#b08a2a")
master = img
for name, size in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180), ("favicon-32.png", 32)]:
    master.resize((size, size), Image.LANCZOS).save(f"{out}/{name}", optimize=True)
print("ok")
