"""Illustration de l'accueil aux couleurs du Sénégal, à partir de celle de Docs.

Violets et bleus changés en verts de même clarté ; peau plus sombre.
Usage : python3 dssn/outils/illustration_accueil.py  (Pillow, NumPy)
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

APP = Path(__file__).resolve().parents[2] / "src/frontend/apps/impress/src/features"
ORIGINE = APP / "home/assets/banner.jpg"
SORTIE = APP / "dssn/theme/images/accueil.jpg"

TAILLE = (932, 705)

# Zones de peau claire (x1, y1, x2, y2) et teinte voulue. La tablette, presque
# de la même couleur, reste en dehors.
BRUN = (118, 78, 60)
BRUN_CLAIR = (146, 98, 74)
PEAUX = [
    ((488, 374, 546, 424), BRUN),  # visage et cou
    ((516, 487, 538, 505), BRUN),  # main
    ((383, 594, 402, 611), BRUN),  # chevilles
    ((443, 650, 463, 661), BRUN),
    ((560, 68, 582, 92), BRUN_CLAIR),  # portraits
    ((594, 68, 618, 92), BRUN),
]

M1 = np.array(
    [
        [0.4122214708, 0.5363325363, 0.0514459929],
        [0.2119034982, 0.6806995451, 0.1073969566],
        [0.0883024619, 0.2817188376, 0.6299787005],
    ]
)
M2 = np.array(
    [
        [0.2104542553, 0.793617785, -0.0040720468],
        [1.9779984951, -2.428592205, 0.4505937099],
        [0.0259040371, 0.7827717662, -0.808675766],
    ]
)


def oklab(rvb):
    lin = np.where(rvb <= 0.04045, rvb / 12.92, ((rvb + 0.055) / 1.055) ** 2.4)
    return np.cbrt(lin @ M1.T) @ M2.T


def rvb(lab):
    lin = np.clip((lab @ np.linalg.inv(M2).T) ** 3 @ np.linalg.inv(M1).T, 0, 1)
    return np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * lin ** (1 / 2.4) - 0.055)


def rampe(x, bas, haut):
    return np.clip((x - bas) / (haut - bas), 0, 1)


def assombrir_peaux(image):
    lab = oklab(image)
    chroma = np.hypot(lab[..., 1], lab[..., 2])
    teinte = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    # Part de peau dans chaque pixel : tons clairs et chauds, ni rouges (pull)
    # ni jaunes (cercle d'un portrait).
    part = (
        rampe(lab[..., 2], 0.008, 0.026)
        * rampe(lab[..., 0], 0.40, 0.62)
        * (1 - rampe(chroma, 0.10, 0.14))
        * rampe(teinte, 30, 38)
        * (1 - rampe(teinte, 78, 88))
    )
    part = Image.fromarray((part * 255).astype("uint8")).filter(
        ImageFilter.MedianFilter(3)
    )
    part = np.asarray(part) / 255
    sortie = image.copy()
    for (x1, y1, x2, y2), brun in PEAUX:
        zone = np.s_[y1:y2, x1:x2]
        p = part[zone][..., None]
        peau = image[zone][p[..., 0] > 0.95]
        if len(peau) < 10:
            raise SystemExit(f"Pas de peau claire en {x1, y1, x2, y2} : revoir PEAUX.")
        claire = np.median(peau, axis=0)
        sortie[zone] += p * (np.array(brun) / 255 - claire)
    return np.clip(sortie, 0, 1)


def verdir(image):
    lab = oklab(image)
    clarte = lab[..., 0]
    chroma = np.hypot(lab[..., 1], lab[..., 2])
    teinte = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    # Violets et bleus, sauf les tons sombres (pantalon, cheveux, chaussures).
    k = (
        rampe(teinte, 245, 258)
        * (1 - rampe(teinte, 303, 312))
        * rampe(clarte, 0.42, 0.52)
    )
    vert = np.radians(153)
    a = lab[..., 1] * (1 - k) + 0.8 * chroma * np.cos(vert) * k
    b = lab[..., 2] * (1 - k) + 0.8 * chroma * np.sin(vert) * k
    clarte = clarte - 0.03 * rampe(chroma, 0.05, 0.15) * k
    return rvb(np.stack([clarte, a, b], -1))


if __name__ == "__main__":
    image = Image.open(ORIGINE).convert("RGB")
    if image.size != TAILLE:
        raise SystemExit("Docs a changé son illustration : revoir PEAUX et TAILLE.")
    origine = np.asarray(image) / 255
    resultat = verdir(assombrir_peaux(origine))
    Image.fromarray((resultat * 255).round().astype("uint8")).save(
        SORTIE, quality=95, subsampling=0
    )
