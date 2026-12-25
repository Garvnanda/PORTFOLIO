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
print(sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) / 1e6, 'MB')
