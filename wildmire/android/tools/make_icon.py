"""Draws the 32x32 pixel-art launcher icon and writes it at 192x192 (nearest neighbour)."""
from PIL import Image, ImageDraw
N = 32
im = Image.new("RGB", (N, N))
d = ImageDraw.Draw(im)
# dusk sky bands (dark teal -> murky green)
bands = [(10, 20, 26), (13, 28, 32), (18, 40, 38), (26, 54, 42), (38, 70, 44)]
for y in range(N):
    d.line([(0, y), (N, y)], fill=bands[min(y * len(bands) // 22, len(bands) - 1)])
# moon + stars
d.ellipse([3, 3, 10, 10], fill=(216, 232, 106)); d.ellipse([5, 2, 12, 9], fill=(13, 28, 32))
for p in [(15, 3), (20, 6), (27, 2), (30, 9), (13, 8)]: d.point(p, fill=(236, 227, 204))
# distant trees
for x, h in [(0, 5), (3, 8), (7, 6), (24, 7), (28, 9), (31, 6)]:
    d.rectangle([x, 22 - h, x + 1, 22], fill=(14, 30, 24)); d.rectangle([x - 1, 20 - h, x + 2, 22 - h], fill=(14, 30, 24))
# swamp ground + water
d.rectangle([0, 23, N, N], fill=(32, 56, 30))
d.rectangle([0, 27, N, N], fill=(20, 40, 36))
for x in range(1, N, 5): d.line([(x, 28), (x + 2, 28)], fill=(60, 110, 100))
for x in range(2, N, 7): d.line([(x, 30), (x + 3, 30)], fill=(44, 84, 80))
# reeds
for x, h in [(2, 6), (4, 4), (28, 6), (30, 4)]:
    d.line([(x, 26), (x, 26 - h)], fill=(110, 140, 50)); d.point((x, 25 - h), fill=(120, 80, 40))
# mutant creature: hunched body, two heads-ish horns, spine spikes, long tail
body = (88, 104, 60); dark = (52, 66, 38); acc = (216, 232, 106)
d.ellipse([8, 13, 22, 25], fill=dark); d.ellipse([17, 10, 27, 20], fill=dark)
d.ellipse([9, 14, 21, 24], fill=body)            # torso
d.ellipse([18, 11, 26, 19], fill=(112, 130, 70))  # head
d.polygon([(20, 12), (19, 7), (22, 11)], fill=(236, 227, 204))  # horn 1
d.polygon([(24, 12), (26, 7), (26, 12)], fill=(236, 227, 204))  # horn 2
d.polygon([(25, 16), (30, 17), (25, 18)], fill=dark)            # snout
d.rectangle([22, 14, 24, 15], fill=(255, 122, 90))   # glowing eye
d.point((22, 15), fill=acc)
for x, y in [(10, 12), (13, 11), (16, 11)]: d.polygon([(x, y + 2), (x + 1, y - 2), (x + 3, y + 2)], fill=acc)  # spine spikes
d.line([(9, 19), (6, 20), (4, 18), (4, 15)], fill=body, width=2)  # tail
d.point((4, 14), fill=acc); d.point((3, 14), fill=acc)
d.rectangle([11, 24, 13, 26], fill=dark); d.rectangle([18, 24, 20, 26], fill=dark)  # legs
d.line([(12, 22), (20, 22)], fill=dark)            # belly shade
d.point((15, 17), fill=acc); d.point((17, 19), fill=acc); d.point((13, 19), fill=acc)  # mutation glow spots
im.resize((192, 192), Image.NEAREST).save("res/mipmap-xxxhdpi/ic_launcher.png")
im.resize((384, 384), Image.NEAREST).save("/tmp/claude-0/-home-user-Claude-HTML-games/bbcc1637-20dd-53f8-89c3-9d0cf35eabe2/scratchpad/icon_preview.png")
