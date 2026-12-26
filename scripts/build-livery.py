"""Textures for public/models/aircraft.glb. Run after build-aircraft.mjs, by hand.

The source wears a real rescue service's yellow livery, logos and registration. None of
that ships. Yellow becomes a mask, everything printed on it is filled in, and what is left
is a panel-and-rivet shading map that `scene/aircraft.ts` paints in our own colours.

  *_c.webp  colour. Where there is paint, how shaded it is; elsewhere the source colour.
  *_m.webp  red: painted or not. green: roughness. blue: metalness.
  *_n.webp  normals.
"""
import os
import numpy as np
from PIL import Image, ImageFilter

SRC = 'assets-src/ec135/x/textures/EC135_'
OUT = 'public/models/aircraft/'
os.makedirs(OUT, exist_ok=True)

# Lettering, crests and flags to paint over: x0, y0, x1, y1 in 800ths of the texture.
LOGOS = {
    'Body_Outer': [
        (446, 46, 546, 152), (498, 84, 592, 192), (558, 112, 642, 224), (616, 150, 710, 264),
        (443, 584, 530, 684), (504, 558, 606, 658), (554, 526, 642, 626), (614, 481, 722, 580),
        (186, 84, 272, 152), (186, 588, 274, 656), (332, 110, 375, 160), (308, 95, 394, 112),
        (332, 582, 377, 626), (308, 626, 394, 643), (410, 258, 490, 276), (410, 463, 490, 480),
        (426, 320, 512, 346), (426, 396, 514, 419), (272, 0, 348, 76), (272, 664, 348, 800),
        (574, 508, 616, 528), (514, 547, 541, 561), (638, 577, 674, 600), (638, 142, 654, 154), (494, 158, 501, 174),
    ],
    'Body_Back': [
        (57, 100, 92, 136), (556, 453, 591, 488), (560, 155, 610, 236), (308, 272, 356, 352),
        (0, 248, 268, 384), (378, 602, 660, 738),
    ],
}
# Colour, mask and normal map, in px. Uncompressed on the graphics card, so 1024 is 5.6MB there.
SIZE = {
    'Body_Outer': (2048, 1024, 1024), 'Body_Back': (1024, 512, 512), 'Body_Inner': (1024, 512, 512),
    'CockpitButtons': (1024, 512, 1024), 'PilotSeat': (512, 512, 512),
}


def load(name, kind, size):
    im = Image.open(f'{SRC}{name}_Mat_{kind}.png').convert('RGB')
    return np.asarray(im.resize((size, size), Image.LANCZOS), dtype=np.float32) / 255


for name, (size, mask_size, bump_size) in SIZE.items():
    c = load(name, 'baseColor', size)
    m = load(name, 'metallicRoughness', mask_size)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    paint = np.zeros((size, size), np.float32)
    if name in LOGOS:
        top = c.max(-1)
        warm = np.clip((r - b) / np.maximum(top, 1e-3) * 1.6 - 0.35, 0, 1) * np.clip(top * 12, 0, 1)  # yellow, or the red band
        paint = warm
        shade = np.clip(top / 0.91, 0, 1)
        k = size / 800
        for x0, y0, x1, y1 in LOGOS[name]:
            box = np.s_[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]
            blue = (b[box] > r[box] * 1.3) & (b[box] > 0.2)
            near = np.asarray(Image.fromarray((warm[box] * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) / 255
            # Only what is printed on paint: the empty texture outside a panel stays empty.
            inside = (near > 0) | ((top[box] > 0.02) & (x1 - x0 < 100)) | blue
            solid = name == 'Body_Outer'
            fill = np.ones_like(near) if solid else inside.astype(np.float32)
            printed = (warm[box] < 0.9) | blue | (r[box] > 0.93)
            shade[box] = np.where((fill > 0) & printed, 1.0, shade[box])
            paint[box] = np.maximum(paint[box], fill)
        c = c * (1 - paint[..., None]) + shade[..., None] * paint[..., None]
    if name == 'CockpitButtons':
        # The screens are ours to draw on. Dark glass until they are.
        glass = np.clip((b - r) * 12 - 0.3, 0, 1)[..., None]
        c = c * (1 - glass) + np.array([0.012, 0.018, 0.02]) * glass
    if name == 'PilotSeat':
        # Blue hospital cloth to near-black leather, keeping the weave.
        lum = c.mean(-1, keepdims=True)
        blue = np.clip((c[..., 2:3] - c[..., 0:1]) * 6, 0, 1)
        c = c * (1 - blue) + (lum * 0.30 * np.array([1.0, 0.93, 0.86])) * blue
    mask = np.asarray(Image.fromarray((paint * 255).astype(np.uint8)).resize((mask_size, mask_size), Image.LANCZOS), np.float32) / 255
    out = np.stack([mask, m[..., 1], m[..., 2]], -1)
    key = name.replace('Body_', '').replace('CockpitButtons', 'controls').replace('PilotSeat', 'seats').lower()
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}{key}_c.webp', quality=88)
    Image.fromarray((out * 255).astype(np.uint8)).save(f'{OUT}{key}_m.webp', quality=92)
    n = load(name, 'normal', bump_size)
    Image.fromarray((n * 255).astype(np.uint8)).save(f'{OUT}{key}_n.webp', quality=92)
# The pilot: five textures on one sheet, where `CREW` in build-aircraft.mjs says. The source is a
# rescue service again, red and white with its name and the emblem on the back. Ours is a flight
# suit in grey-green, with the bands on it that shine back.
def crew(name, kind, size):
    im = Image.open(f'assets-src/ec135/x/textures/{name}_{kind}.png').convert('RGB')
    return np.asarray(im.resize((size, size), Image.LANCZOS), dtype=np.float32) / 255


SUIT, YOKE, BAND = np.array([0.235, 0.245, 0.205]), np.array([0.105, 0.112, 0.120]), np.array([0.60, 0.60, 0.57])
SHEET = 1024
for kind, key in (('baseColor', 'c'), ('metallicRoughness', 'm'), ('normal', 'n')):
    sheet = np.zeros((SHEET, SHEET, 3), np.float32)
    half = SHEET // 2
    for name, x, y, size in (
        ('ResucePilot_Top_Mat', 0, 0, half), ('ResucePilot_Bottoms_Mat', half, 0, half), ('Body6', 0, half, half),
        ('ResucePilot_Helmet_Mat', half, half, half // 2), ('Shoes6', half + half // 2, half, half // 2),
    ):
        c = crew(name, kind, size)
        if kind == 'baseColor' and ('Top' in name or 'Bottoms' in name):
            r, g, b = c[..., 0], c[..., 1], c[..., 2]
            if 'Top' in name:
                # The emblem and the lettering on the back.
                k = size / 400
                for x0, y0, x1, y1, into in ((54, 266, 100, 312, (1, 0, 0)), (24, 342, 124, 366, (0.17, 0.23, 0.42))):
                    c[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)] = into
            red = np.clip((r - b) * 1.6, 0, 1)[..., None]
            white = np.clip((np.minimum(np.minimum(r, g), b) - 0.45) * 3, 0, 1)[..., None]
            shade = c.max(-1, keepdims=True)
            c = (YOKE * (shade / 0.42) * (1 - red) + SUIT * shade * red) * (1 - white) + BAND * white * shade
        elif kind == 'baseColor' and 'Helmet' in name:
            c = c * np.array([0.56, 0.56, 0.54])
        if kind == 'metallicRoughness':
            c = np.stack([np.zeros_like(c[..., 1]), np.clip(c[..., 1], 0.28 if 'Helmet' in name else 0.62, 1), np.zeros_like(c[..., 1])], -1)
        sheet[y:y + size, x:x + size] = c
    size = SHEET if key == 'c' else SHEET // 2
    out = Image.fromarray((np.clip(sheet, 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    out.save(f'{OUT}pilot_{key}.webp', quality=88 if key == 'c' else 92)

print(sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) / 1e6, 'MB')
