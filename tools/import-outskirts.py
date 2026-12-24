"""
Fetches what lies around the town of chapter one and that tools/import-map.mjs leaves out: the road that leads in from
the crossroads by the town sign, and the west of the town with the Jupiter factory (src/level/outskirts-map.json).

    pip install pyarrow shapely numpy pillow
    python tools/import-outskirts.py

Run it after tools/import-map.mjs, because only what is not in src/level/pripyat-map.json is kept.

The map comes from OpenStreetMap by way of the Overture Maps releases, which can be read piece by piece.
Map data (c) OpenStreetMap contributors, Overture Maps Foundation, available under the Open Database License.
Names are left out on purpose: OpenStreetMap holds the names of people who lived here.
Land heights: Terrain Tiles on AWS (Mapzen), from SRTM data courtesy of the U.S. Geological Survey.
"""
import io
import json
import math
import re
import urllib.request
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely
from PIL import Image
from shapely.geometry import LineString, Point, Polygon

LEVEL = Path(__file__).parent.parent / 'src/level'
TOWN = json.loads((LEVEL / 'pripyat-map.json').read_text(encoding='utf-8'))
# The square of Pripyat. Everything is in metres east and south of it.
LAT, LON = 51.4066, 30.057
EAST, SOUTH = math.cos(math.radians(LAT)) * 111_320, 111_320
BUCKET = 'overturemaps-us-west-2'
WIDTH = {'tertiary': 9, 'residential': 7, 'unclassified': 8, 'living_street': 5, 'service': 4, 'track': 2.8, 'path': 1.6, 'footway': 2.4}

# The two ways that the player walks, and how far from them anything can be made out through the haze and the trees.
ROAD_IN = LineString([(1404, 2073), (1201, 1775), (1130, 1669), (882, 1326), (837, 1258), (632, 956), (480, 721), (270, 451)])
WAY_WEST = LineString([(-380, -190), (-700, 30), (-850, 135), (-1015, 243), (-930, 360)])
SEEN = shapely.union_all([ROAD_IN.buffer(330), WAY_WEST.buffer(300)])
X0, Z0, X1, Z1 = [int(v) for v in SEEN.bounds]
# Grid of the land heights. The town's own heights stay as they are.
FROM, STEP, SIDE = -1280, 40, 89

lon = lambda x: LON + x / EAST
lat = lambda z: LAT - z / SOUTH


def read(url):
    with urllib.request.urlopen(url, timeout=60) as answer:
        return answer.read()


def fetch(release, kind, columns):
    """Everything of one kind around the two ways, with shapes in metres."""
    data = ds.dataset(f'{BUCKET}/{release}{kind}/', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
    side = lambda name: pc.field('bbox', name)
    near = (side('xmin') < lon(X1)) & (side('xmax') > lon(X0)) & (side('ymin') < lat(Z0)) & (side('ymax') > lat(Z1))
    for row in data.to_table(filter=near, columns=['geometry', 'sources', *columns]).to_pylist():
        if row['sources'][0]['dataset'] != 'OpenStreetMap':
            continue
        shape = shapely.transform(shapely.from_wkb(row['geometry']), lambda p: np.column_stack(
            [(p[:, 0] - LON) * EAST, (LAT - p[:, 1]) * SOUTH]))
        if SEEN.intersects(shape):
            yield row, shape


def parts(shape):
    return list(getattr(shape, 'geoms', [shape]))


def points(line):
    return [[round(x, 1), round(z, 1)] for x, z in line.coords]


def lines(shape, known=None):
    """The pieces of a line that can be seen and that the town does not have yet."""
    shape = shape.intersection(SEEN)
    if known is not None:
        shape = shape.difference(known)
    return [points(p) for p in parts(shape) if p.geom_type == 'LineString' and p.length > 3]


listing = read(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').decode()
release = sorted(re.findall(r'<CommonPrefixes><Prefix>(release/[^<]+)</Prefix>', listing))[-1]

standing = shapely.union_all([Polygon(b['p']).buffer(0) for b in TOWN['buildings']])
laid = shapely.union_all([LineString(r['p']) for r in TOWN['roads']]).buffer(2.5)

buildings, roads, rails, details = [], [], [], []
for row, shape in fetch(release, 'theme=buildings/type=building', ['num_floors', 'subtype', 'class']):
    for part in parts(shape):
        # Sheds of a few metres are not worth their triangles so far out.
        if part.area < 14 or not SEEN.intersects(part) or standing.intersection(part).area > part.area * 0.1:
            continue
        # The town sign is a sculpture, and the game builds it itself.
        if part.distance(Point(1389, 2018)) < 3:
            continue
        buildings.append({'levels': row['num_floors'] or 1, 'kind': row['class'] or 'yes', 'p': points(part.exterior)[:-1]})
buildings.sort(key=lambda b: b['p'][0])
# Numbers far from those of the town, so that a building with rooms can say whose place it takes.
buildings = [{'id': 5000 + i, **b} for i, b in enumerate(buildings)]
for row, shape in fetch(release, 'theme=transportation/type=segment', ['subtype', 'class']):
    if row['subtype'] == 'rail':
        rails += lines(shape)
    elif row['class'] in WIDTH:
        roads += [{'kind': row['class'], 'width': WIDTH[row['class']], 'p': p} for p in lines(shape, laid)]
for row, shape in fetch(release, 'theme=base/type=infrastructure', ['class']):
    if row['class'] == 'power_tower' and SEEN.contains(shape):
        details.append({'kind': 'pylon', 'p': [[round(shape.x, 1), round(shape.y, 1)]]})
roads.sort(key=lambda r: r['p'])
rails.sort()
details.sort(key=lambda d: d['p'])


def heights():
    """
    Metres above the square, on a grid. The measurements also see treetops, so they are smoothed until only the land
    is left. Around the town's own heights the two are blended into each other.
    """
    zoom, size, smooth = 14, 256, 60
    n = 2 ** zoom * size
    rad = math.radians(LAT)
    metres = math.cos(rad) * 40_075_017 / n
    cx, cy = (LON + 180) / 360 * n, (1 - math.asinh(math.tan(rad)) / math.pi) / 2 * n
    to, more = FROM + STEP * (SIDE - 1), smooth * 2.5
    x0, y0, x1, y1 = [int(v) // size for v in (cx + (FROM - more) / metres, cy + (FROM - more) / metres, cx + (to + more) / metres, cy + (to + more) / metres)]
    land = np.vstack([np.hstack([np.asarray(Image.open(io.BytesIO(read(
        f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png'))).convert('RGB'), dtype=float)
        for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)]) @ [256, 1, 1 / 256] - 32768
    own = lambda c, r: (x0 * size + c - cx) * metres, lambda c, r: (y0 * size + r - cy) * metres

    def at(x, z):
        reach = int(2.3 * smooth / metres) + 2
        c, r = int(cx + x / metres) - x0 * size, int(cy + z / metres) - y0 * size
        rs, cs = np.mgrid[max(0, r - reach):r + reach, max(0, c - reach):c + reach]
        rs, cs = rs[rs[:, 0] < land.shape[0]], cs[rs[:, 0] < land.shape[0]]
        far = (own[0](cs, rs) - x) ** 2 + (own[1](cs, rs) - z) ** 2
        weight = np.exp(-far / (2 * smooth ** 2)) * (far < (2.3 * smooth) ** 2)
        return float((land[rs, cs] * weight).sum() / weight.sum())

    old, zero, grid, off = TOWN['heights'], at(0, 0), [], []
    end = old['from'] + old['step'] * (old['side'] - 1)
    for r in range(SIDE):
        for c in range(SIDE):
            x, z = FROM + c * STEP, FROM + r * STEP
            new = at(x, z) - zero
            # The nearest place that the town knows, and how much the two disagree there.
            nx, nz = max(old['from'], min(end, x)), max(old['from'], min(end, z))
            known = old['v'][(nz - old['from']) // old['step'] * old['side'] + (nx - old['from']) // old['step']]
            if nx == x and nz == z:
                off.append(abs(known - new))
                grid.append(known)
                continue
            fade = max(0, 1 - math.hypot(nx - x, nz - z) / 240)
            grid.append(round(new + (known - (at(nx, nz) - zero)) * fade, 2))
    print(f'heights differ from the town by {np.mean(off):.2f} m on average, {max(off):.2f} m at most')
    return {'from': FROM, 'step': STEP, 'side': SIDE, 'v': grid}


rows = lambda items: '[\n' + ',\n'.join(json.dumps(i, separators=(',', ':')) for i in items) + '\n]'
text = ',\n'.join([
    '{"source":' + json.dumps('© OpenStreetMap contributors, Overture Maps Foundation, ODbL 1.0', ensure_ascii=False),
    '"buildings":' + rows(buildings), '"roads":' + rows(roads), '"rails":' + rows(rails), '"paving":[]',
    '"details":' + rows(details), '"heights":' + json.dumps(heights(), separators=(',', ':')) + '}\n',
])
(LEVEL / 'outskirts-map.json').write_text(text, encoding='utf-8')
print(f'{release}: {len(buildings)} buildings, {len(roads)} roads and tracks, {len(rails)} railway lines, {len(details)} other things')
