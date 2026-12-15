"""Bakes the real-world map for the planet into site/earth.js.

Sources (both public / open data, see tools/mapdata/SOURCES.md):
  terrarium3.png        elevation + sea depth, AWS Terrain Tiles (zoom 3, Web Mercator)
  earth_atmos_2048.jpg  NASA Blue Marble colour (equirectangular), used to tell desert / forest / ice apart
Output: W x H equirectangular grid (lon -180..180 left to right, lat 90..-90 top to bottom), one
biome id and one height level (voxel cells above sea level; negative = sea floor) per cell.
Run:  python tools/bake-earth.py
"""
import base64, json, math, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 720, 360
BIOMES = ['deep', 'ocean', 'shelf', 'reef', 'kelp', 'ice', 'tundra', 'taiga', 'woodland', 'grassland', 'desert', 'savanna',
          'rainforest', 'mountain', 'snow', 'eucalypt', 'swamp', 'lake', 'creek']
B = {n: i for i, n in enumerate(BIOMES)}

# ---- elevation: Mercator tiles -> equirectangular
t = np.asarray(Image.open(os.path.join(HERE, 'mapdata/terrarium3.png')).convert('RGB')).astype(np.float64)
elev_m = t[:, :, 0] * 256 + t[:, :, 1] + t[:, :, 2] / 256 - 32768
FW, FH = 2048, 1024
lon = (np.arange(FW) + 0.5) / FW * 360 - 180
lat = 90 - (np.arange(FH) + 0.5) / FH * 180
LON, LAT = np.meshgrid(lon, lat)
latc = np.clip(LAT, -85.0, 85.0)
my = (1 - np.log(np.tan(np.pi / 4 + np.radians(latc) / 2)) / np.pi) / 2 * elev_m.shape[0]
mx = (LON + 180) / 360 * elev_m.shape[1]
elev = elev_m[np.clip(my.astype(int), 0, elev_m.shape[0] - 1), np.clip(mx.astype(int), 0, elev_m.shape[1] - 1)]
elev[LAT < -85] = 2800            # Antarctic ice sheet
elev[LAT > 85] = -3000            # Arctic Ocean
col = np.asarray(Image.open(os.path.join(HERE, 'mapdata/earth_atmos_2048.jpg')).convert('RGB').resize((FW, FH), Image.BOX)).astype(np.float64)

# ---- down to W x H (box average)
def down(a):
    k = FW // W if FW % W == 0 else None
    return np.asarray(Image.fromarray(a.astype(np.float32), mode='F').resize((W, H), Image.BOX))
E = down(elev)
C = np.stack([down(col[:, :, i]) for i in range(3)], -1)
lon = (np.arange(W) + 0.5) / W * 360 - 180
lat = 90 - (np.arange(H) + 0.5) / H * 180
LON, LAT = np.meshgrid(lon, lat); AL0 = np.abs(LAT)
# latitude with a gentle wobble, so biome borders that follow latitude don't come out as straight lines
AL = AL0 + 3.0 * np.sin(np.radians(LON) * 7.3) * np.cos(np.radians(LAT) * 5.1) + 2.2 * np.sin(np.radians(LON) * 17.0 + np.radians(LAT) * 9.0)

r, g, b = C[..., 0], C[..., 1], C[..., 2]
v = (r + g + b) / 3; mx_ = np.maximum(np.maximum(r, g), b); mn_ = np.minimum(np.minimum(r, g), b); sat = (mx_ - mn_) / np.maximum(mx_, 1)

bio = np.zeros((H, W), np.uint8); lvl = np.zeros((H, W), np.int8)
sea = E < 0
# ---- sea: depth bands; warm shallows are reef, cold shallows kelp
bio[sea] = B['ocean']
bio[sea & (E > -1500)] = B['shelf']
bio[sea & (E < -4500)] = B['deep']
bio[sea & (E > -220) & (AL < 28)] = B['reef']
bio[sea & (E > -220) & (AL >= 33) & (AL < 62)] = B['kelp']
bio[sea & (AL > 78)] = B['ice']                      # pack ice
d = -E[sea]
lvl[sea] = -np.clip(np.round(2 + np.sqrt(np.clip(d, 0, None) / 11000) * 11), 2, 12)
lvl[sea & ((bio == B['reef']) | (bio == B['kelp']))] = -4
# ---- land: colour + latitude + height. In this Blue Marble map plants read as dark (bluish), dry land as bright,
# so brightness says how green a place is and latitude says which kind of green
land = ~sea
white = (v > 175) & (sat < 0.18)
red = (r - b) > 40
L = lambda m: land & m
bio[L(np.ones_like(land, bool))] = B['grassland']
semi = (v >= 60) & (v < 150)
bio[L(semi & (AL < 33))] = B['savanna']
bio[L(semi & (AL >= 33))] = B['grassland']
mid = (v >= 44) & (v < 60)
bio[L(mid & (AL < 25))] = B['savanna']
bio[L(mid & (AL >= 25) & (AL < 50))] = B['woodland']
bio[L(mid & (AL >= 50))] = B['taiga']
lush = v < 44
bio[L(lush & (AL < 23))] = B['rainforest']
bio[L(lush & (AL >= 23) & (AL < 50))] = B['woodland']
bio[L(lush & (AL >= 50))] = B['taiga']
bio[L((v >= 150) | (red & (v >= 100)))] = B['desert']
bio[L(((AL >= 60) & (v >= 60)) | ((AL >= 67) & (v >= 44)))] = B['tundra']
bio[L(white | ((AL > 66) & (v > 150)))] = B['ice']
bio[L(E > 2300)] = B['mountain']
bio[L((E > 4000) | ((E > 2600) & (AL > 40)))] = B['snow']
# smoothed land height (3x3 box), and a flatter curve for lowlands so plains are calm and mountains still stand out
Es = E.copy(); Es[~land] = 0; wts = land.astype(float)
box = lambda a: sum(np.roll(np.roll(a, dy, 0), dx, 1) for dy in (-1, 0, 1) for dx in (-1, 0, 1))
Es = box(Es) / np.maximum(box(wts), 1)
lvl[land] = np.clip(np.floor((np.clip(Es[land] - 100, 0, None) / 6000) ** 0.65 * 12 + 0.3), 0, 13)
lvl[L(bio == B['ice'])] = np.maximum(lvl[L(bio == B['ice'])], 1)

# ---- Australia: eucalypt woodland in the south east, savanna north, desert inside, rainforest on the wet tropics coast
aus = land & (LAT < -10) & (LAT > -44) & (LON > 112) & (LON < 155)
bio[aus & (bio != B['desert']) & (LAT < -24)] = B['eucalypt']
bio[aus & (LON > 142) & (LAT < -28) & (bio == B['desert'])] = B['eucalypt']

# ---- small famous places, drawn a little larger than life so they show up
def disc(la, lo, rad):
    dl = (LON - lo + 540) % 360 - 180
    return ((LAT - la) ** 2 + (dl * np.cos(np.radians(la))) ** 2) < rad ** 2
lake = disc(19.3, -99.1, 2.2)                                          # Xochimilco, Mexico City
lk = max(1, int(np.median(lvl[lake])))   # one flat water level for the whole canal maze
bio[lake] = B['lake']; lvl[lake] = lk
ring = disc(19.3, -99.1, 3.0) & ~lake & (lvl >= 0); lvl[ring] = np.maximum(lvl[ring], lk)   # banks at least as high as the water
for la, lo, rad in [(7.5, 30.8, 4.2), (-11.1, 29.9, 2.6), (1.0, 33.0, 2.2), (-1.5, 31.6, 1.6)]:   # Sudd, Bangweulu, Lake Kyoga / Victoria shores
    m = disc(la, lo, rad) & land; bio[m] = B['swamp']
for la, lo, rad in [(-17.0, 145.6, 2.6), (-5.5, 142.0, 6.5), (-3.5, 136.0, 4.0)]:               # Wet Tropics QLD, New Guinea
    m = disc(la, lo, rad) & land & (bio != B['snow']) & (bio != B['mountain']); bio[m] = B['rainforest']
for la, lo, rad in [(-30.5, 151.3, 4.5), (-34.5, 149.5, 3.0), (-37.0, 146.5, 2.4), (-42.0, 146.6, 1.6)]:  # east coast creeks, Tasmania
    m = disc(la, lo, rad) & land & (bio != B['snow']); bio[m] = B['creek']

out = os.path.join(HERE, '../site/earth.js')
data = {'w': W, 'h': H, 'biomes': BIOMES,
        'bio': base64.b64encode(bio.tobytes()).decode(), 'lvl': base64.b64encode(lvl.astype(np.int8).tobytes()).decode()}
with open(out, 'w') as f:
    f.write('// Real-world map for the planet, baked by tools/bake-earth.py. Elevation: AWS Terrain Tiles (open data); land cover from NASA Blue Marble.\n')
    f.write('window.EARTH = ' + json.dumps(data) + ';\n')
counts = {n: int((bio == i).sum()) for i, n in enumerate(BIOMES)}
print('wrote', out, os.path.getsize(out), counts)
prev = np.zeros((H, W, 3), np.uint8)
pal = {'deep': (10, 30, 70), 'ocean': (20, 60, 120), 'shelf': (40, 100, 160), 'reef': (60, 190, 210), 'kelp': (40, 110, 140), 'ice': (240, 245, 250), 'tundra': (150, 150, 120),
       'taiga': (40, 80, 50), 'woodland': (90, 150, 70), 'grassland': (150, 170, 90), 'desert': (225, 200, 130), 'savanna': (200, 180, 90), 'rainforest': (30, 110, 40),
       'mountain': (130, 115, 100), 'snow': (255, 255, 255), 'eucalypt': (160, 160, 100), 'swamp': (90, 130, 70), 'lake': (255, 0, 255), 'creek': (255, 120, 0)}
for n, c in pal.items(): prev[bio == B[n]] = c
Image.fromarray(prev).resize((W * 2, H * 2), Image.NEAREST).save(os.path.join(HERE, 'mapdata/biomes-preview.png'))
