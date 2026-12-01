# Draws the launcher icon: an angry rooster's head in profile, in the game's flat style and palette.
# Usage: python3 tools/make-icon.py res/drawable-xxxhdpi/icon.png   (needs Pillow)
import sys
from PIL import Image, ImageDraw

SIZE = 192
S = 4                      # drawn 4x larger, then scaled down for smooth edges
N = SIZE * S


def p(*pts):
    """Points given on a 0..192 grid, scaled to the canvas."""
    return [(x * S, y * S) for x, y in pts]


def box(x0, y0, x1, y1):
    return [x0 * S, y0 * S, x1 * S, y1 * S]


INK = (35, 49, 74, 255)          # pal.ink
PLUM = (78, 52, 92, 255)         # a darker pal.plum for the disc
GOLD = (233, 180, 76, 255)       # pal.mustard
CREAM = (246, 234, 210, 255)     # pal.cream
WHITE = (255, 250, 240, 255)     # pal.paper
RED = (214, 58, 44, 255)         # comb and wattle
RED_DARK = (160, 36, 30, 255)
BEAK = (240, 170, 40, 255)
BEAK_DARK = (196, 120, 24, 255)
MOUTH = (110, 24, 28, 255)
HACKLE = (217, 106, 42, 255)     # neck feathers
HACKLE_DARK = (170, 70, 30, 255)
IRIS = (245, 196, 60, 255)

im = Image.new('RGBA', (N, N), (0, 0, 0, 0))
d = ImageDraw.Draw(im)

# disc and gold ring, as in the old icon
d.ellipse(box(8, 8, 184, 184), fill=PLUM)

# everything inside the ring is drawn on a layer clipped to the disc
art = Image.new('RGBA', (N, N), (0, 0, 0, 0))
a = ImageDraw.Draw(art)

# neck: bristling hackle feathers, pointed tips fanning down and back
a.polygon(p((52, 112), (112, 104), (128, 150), (136, 196), (40, 196), (44, 150)), fill=HACKLE_DARK)
tips = [(34, 176), (48, 192), (64, 186), (80, 196), (96, 188), (112, 196), (128, 186), (142, 192)]
for i, (tx, ty) in enumerate(tips):
    bx = 40 + i * 13
    a.polygon(p((bx - 8, 128), (bx + 10, 128), (tx, ty)), fill=HACKLE if i % 2 else HACKLE_DARK)
for i in range(6):                      # a few raised feathers on the nape
    bx = 46 + i * 10
    a.polygon(p((bx, 112), (bx + 12, 116), (bx - 10 + i * 2, 148)), fill=HACKLE)

# comb: four rounded lobes, leaning back
for cx, cy, r in [(58, 60, 15), (76, 46, 17), (97, 42, 16), (115, 50, 13)]:
    a.ellipse(box(cx - r, cy - r, cx + r, cy + r), fill=RED)
a.polygon(p((46, 74), (128, 60), (124, 80), (50, 86)), fill=RED)

# head
a.ellipse(box(40, 58, 134, 142), fill=WHITE)
a.ellipse(box(48, 96, 120, 140), fill=CREAM)   # a little shade on the cheek

# open, shouting beak (pointing right)
a.polygon(p((124, 82), (154, 90), (168, 99), (128, 104)), fill=BEAK)            # upper
a.polygon(p((126, 98), (168, 99), (154, 104), (128, 104)), fill=BEAK_DARK)      # its underside
a.polygon(p((128, 104), (152, 106), (158, 113), (128, 112)), fill=MOUTH)        # mouth
a.polygon(p((126, 112), (158, 113), (146, 123), (128, 124)), fill=BEAK)         # lower
a.polygon(p((132, 108), (144, 106), (139, 112)), fill=RED)                      # tongue

# wattle under the beak
a.ellipse(box(108, 118, 136, 160), fill=RED)
a.ellipse(box(102, 128, 122, 152), fill=RED_DARK)

# glaring eye, drawn on its own layer and clipped to the red bare skin around it
SKIN = box(84, 68, 128, 108)
eye = Image.new('RGBA', (N, N), (0, 0, 0, 0))
e = ImageDraw.Draw(eye)
e.ellipse(SKIN, fill=RED)
e.ellipse(box(94, 78, 120, 104), fill=IRIS)
e.ellipse(box(106, 90, 116, 100), fill=INK)                   # small, mean pupil, low and forward
e.ellipse(box(108, 92, 111, 95), fill=WHITE)
e.polygon(p((70, 40), (150, 40), (150, 102), (134, 99), (84, 83)), fill=RED_DARK)   # heavy lid, slanting down to the beak
emask = Image.new('L', (N, N), 0)
ImageDraw.Draw(emask).ellipse(SKIN, fill=255)
art.paste(eye, (0, 0), emask)
a = ImageDraw.Draw(art)

# the scowl: a wedge, thin at the back, thick over the beak
a.polygon(p((76, 60), (142, 78), (140, 93), (80, 72)), fill=INK)

# a popping vein, top right: anger
vx, vy, r = 140, 58, 7
for dx, dy, a0, a1 in [(-1, -1, 0, 90), (1, -1, 90, 180), (-1, 1, 270, 360), (1, 1, 180, 270)]:
    ox, oy = vx + dx * r, vy + dy * r
    a.arc(box(ox - r, oy - r, ox + r, oy + r), start=a0, end=a1, fill=RED, width=4 * S)

mask = Image.new('L', (N, N), 0)
ImageDraw.Draw(mask).ellipse(box(8, 8, 184, 184), fill=255)
im.paste(art, (0, 0), Image.composite(art, Image.new('RGBA', (N, N)), mask).split()[3])

# gold ring on top
d = ImageDraw.Draw(im)
d.ellipse(box(14, 14, 178, 178), outline=GOLD, width=9 * S)

im = im.resize((SIZE, SIZE), Image.LANCZOS)
im.save(sys.argv[1])
