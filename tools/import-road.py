"""
Fetches the land between Pripyat and the power plant and writes src/level/road-map.json, for chapter two.

    pip install pyarrow shapely numpy pillow
    python tools/import-road.py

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
from shapely.geometry import box

# The square of Pripyat, and the middle of this chapter in metres east and south of it.
LAT, LON, MIDDLE, REACH = 51.4066, 30.057, (1060, 1360), 640
EAST, SOUTH = math.cos(math.radians(LAT)) * 111_320, 111_320
BUCKET = 'overturemaps-us-west-2'
WIDTH = {'tertiary': 9, 'residential': 7, 'unclassified': 8, 'living_street': 5, 'service': 4, 'track': 2.8, 'path': 1.6, 'footway': 2.4}

AREA = box(-REACH, -REACH, REACH, REACH)
lon = lambda x: LON + (x + MIDDLE[0]) / EAST
lat = lambda z: LAT - (z + MIDDLE[1]) / SOUTH


def read(url):
    with urllib.request.urlopen(url, timeout=60) as answer:
        return answer.read()


def fetch(release, kind, columns):
    """Everything of one kind around the chapter, with shapes in metres from its middle."""
    data = ds.dataset(f'{BUCKET}/{release}{kind}/', filesystem=fs.S3FileSystem(anonymous=True, region='us-west-2'), format='parquet')
    side = lambda name: pc.field('bbox', name)
    near = (side('xmin') < lon(REACH)) & (side('xmax') > lon(-REACH)) & (side('ymin') < lat(-REACH)) & (side('ymax') > lat(REACH))
    for row in data.to_table(filter=near, columns=['geometry', 'sources', *columns]).to_pylist():
        if row['sources'][0]['dataset'] != 'OpenStreetMap':
            continue
        shape = shapely.transform(shapely.from_wkb(row['geometry']), lambda p: np.column_stack(
            [(p[:, 0] - LON) * EAST - MIDDLE[0], (LAT - p[:, 1]) * SOUTH - MIDDLE[1]]))
        yield row, shape


def parts(shape):
    return list(getattr(shape, 'geoms', [shape]))


def points(line):
    return [[round(x, 1), round(z, 1)] for x, z in line.coords]


def lines(shape):
    """The pieces of a line that lie inside the area."""
    return [points(p) for p in parts(shape.intersection(AREA)) if p.geom_type == 'LineString']


listing = read(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').decode()
release = sorted(re.findall(r'<CommonPrefixes><Prefix>(release/[^<]+)</Prefix>', listing))[-1]

buildings, roads, rails, pylons = [], [], [], []
for row, shape in fetch(release, 'theme=buildings/type=building', ['num_floors']):
    for part in parts(shape):
        if AREA.intersects(part):
            buildings.append({'id': 0, 'levels': row['num_floors'] or 1, 'kind': 'yes', 'p': points(part.exterior)[:-1]})
buildings.sort(key=lambda b: b['p'][0])
for i, b in enumerate(buildings):
    b['id'] = i
for row, shape in fetch(release, 'theme=transportation/type=segment', ['subtype', 'class']):
    for p in lines(shape):
        if row['subtype'] == 'rail':
            rails.append(p)
        elif row['class'] in WIDTH:
            roads.append({'kind': row['class'], 'width': WIDTH[row['class']], 'p': p})
for row, shape in fetch(release, 'theme=base/type=infrastructure', ['class']):
    if row['class'] == 'power_tower' and AREA.contains(shape):
        pylons.append({'kind': 'pylon', 'p': [[round(shape.x, 1), round(shape.y, 1)]]})
roads.sort(key=lambda r: r['p'])
rails.sort()
pylons.sort(key=lambda d: d['p'])


def heights():
    """
    Metres above the middle, on a grid. The measurements also see treetops,
    so they are smoothed until only the land is left.
    """
    zoom, size, step, smooth = 14, 256, 40, 60
    n = 2 ** zoom * size
    rad = math.radians(lat(0))
    metres = math.cos(rad) * 40_075_017 / n
    cx, cy = (lon(0) + 180) / 360 * n, (1 - math.asinh(math.tan(rad)) / math.pi) / 2 * n
    reach = math.ceil((REACH + smooth * 2.5) / metres)
    x0, y0, x1, y1 = [int(v) // size for v in (cx - reach, cy - reach, cx + reach, cy + reach)]
    land = np.vstack([np.hstack([np.asarray(Image.open(io.BytesIO(read(
        f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{x}/{y}.png'))).convert('RGB'), dtype=float)
        for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)]) @ [256, 1, 1 / 256] - 32768
    ys, xs = np.mgrid[:land.shape[0], :land.shape[1]]

    def at(x, z):
        far = ((xs + x0 * size - cx) * metres - x) ** 2 + ((ys + y0 * size - cy) * metres - z) ** 2
        weight = np.exp(-far / (2 * smooth ** 2)) * (far < (2.3 * smooth) ** 2)
        return float((land * weight).sum() / weight.sum())

    zero, side = at(0, 0), REACH * 2 // step + 1
    grid = [round(at(i * step - REACH, k * step - REACH) - zero, 2) for k in range(side) for i in range(side)]
    return {'from': -REACH, 'step': step, 'side': side, 'v': grid}


rows = lambda items: '[\n' + ',\n'.join(json.dumps(i, separators=(',', ':')) for i in items) + '\n]'
text = ',\n'.join([
    '{"source":' + json.dumps('© OpenStreetMap contributors, Overture Maps Foundation, ODbL 1.0', ensure_ascii=False),
    '"buildings":' + rows(buildings), '"roads":' + rows(roads), '"rails":' + rows(rails), '"paving":[]',
    '"details":' + rows(pylons), '"heights":' + json.dumps(heights(), separators=(',', ':')) + '}\n',
])
Path(__file__).parent.parent.joinpath('src/level/road-map.json').write_text(text, encoding='utf-8')
print(f'{release}: {len(buildings)} buildings, {len(roads)} roads and tracks, {len(rails)} railway lines, {len(pylons)} pylons')
