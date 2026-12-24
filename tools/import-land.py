"""
Fetches the land of the later chapters: the road to the power plant (src/level/road-map.json), the radar with its
closed town (src/level/duga-map.json), the way from Reactor Five to Block Four (src/level/walk-map.json), or the
plant itself (src/level/plant-map.json). `rails` adds the land west of the road, along the railway from Yaniv station
(src/level/rails-map.json), which is laid beside the map of the road.

    pip install pyarrow shapely numpy pillow
    python tools/import-land.py road
    python tools/import-land.py duga
    python tools/import-land.py walk
    python tools/import-land.py plant
    python tools/import-land.py rails

The map comes from OpenStreetMap by way of the Overture Maps releases, which can be read piece by piece.
Map data (c) OpenStreetMap contributors, Overture Maps Foundation, available under the Open Database License.
Names are left out on purpose: OpenStreetMap holds the names of people who lived here.
Land heights: Terrain Tiles on AWS (Mapzen), from SRTM data courtesy of the U.S. Geological Survey.
"""
import io
import json
import math
import re
import sys
import urllib.request
from pathlib import Path

import numpy as np
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely
from PIL import Image
from shapely.geometry import LineString, box

AREA_NAME = sys.argv[1] if len(sys.argv) > 1 else ''
# The middle of each chapter in metres east and south of the square of Pripyat, and how far its land reaches.
AREAS = {'road': ((1060, 1360), 640), 'duga': ((940, 11200), 760), 'walk': ((3700, 2320), 840), 'plant': ((2930, 1890), 640), 'rails': ((1060, 1360), 1280)}
if AREA_NAME not in AREAS:
    sys.exit('Say which land to fetch: ' + ', '.join(AREAS))
PLANT, RADAR = AREA_NAME in ('plant', 'walk'), AREA_NAME == 'duga'
# The square of Pripyat. For the plant the middle is reactor four.
LAT, LON, (MIDDLE, REACH) = 51.4066, 30.057, AREAS[AREA_NAME]
# The walk from Reactor Five to Block Four, in metres from the middle. Only what stands near it is kept.
WALK = LineString([(560, 520), (500, 250), (430, 8), (10, 10), (5, -90), (143, -130), (145, -530), (-140, -532)]) if AREA_NAME == 'walk' else None
# The ends of the two antennas, which the height measurements saw as a hill.
WALLS = [LineString([(-457, 161), (-55, -144)]), LineString([(-484, 180), (-688, 335)])] if RADAR else []
near = lambda shape: WALK is None or shapely.distance(shape, WALK) < 380
EAST, SOUTH = math.cos(math.radians(LAT)) * 111_320, 111_320
BUCKET = 'overturemaps-us-west-2'
WIDTH = {'tertiary': 9, 'residential': 7, 'unclassified': 8, 'living_street': 5, 'service': 4, 'track': 2.8, 'path': 1.6, 'footway': 2.4}

AREA = box(-REACH, -440, -640, 440) if AREA_NAME == 'rails' else box(-REACH, -REACH, REACH, REACH)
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
    return [points(p) for p in parts(shape.intersection(AREA)) if p.geom_type == 'LineString' and not p.is_empty]


listing = read(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').decode()
release = sorted(re.findall(r'<CommonPrefixes><Prefix>(release/[^<]+)</Prefix>', listing))[-1]

buildings, roads, rails, pylons = [], [], [], []
# Everything that stood high when the land was measured from space, and hides the ground there.
tall = list(WALLS)


def kind_of(name):
    """
    What a building of the plant is, by its name on the map. The names themselves are not kept.
    None is for the steel arch that has covered reactor four since 2016, and for the ruin inside the shelter.
    """
    for pattern, kind in [('Укриття-2|IV енергоблок|Steel Structure', None), ('Укриття', 'shelter'), ('III енергоблок', 'block3'),
                          ('Машинна зала', 'hall'), ('енергоблок|Блок', 'block'), ('Насосна станція', 'pump')]:
        if re.search(pattern, name):
            # The turbine hall carries the numbers of all four reactors.
            return 'hall' if 'Машинна зала' in name else kind
    return 'yes'


for row, shape in fetch(release, 'theme=buildings/type=building', ['num_floors', 'names', 'height']):
    name = (row['names'] or {}).get('primary') or ''
    # The antennas are drawn by code, from the places of their masts.
    if RADAR and re.search('Антенне поле|Кабель канал', name):
        continue
    kind = kind_of(name) if PLANT else 'yes'
    # The far blocks are part of the picture of the dome.
    if WALK is not None and (kind in ('shelter', 'block3', 'hall') or (kind == 'block' and shape.centroid.x < 0)):
        kind = None
    if PLANT and shape.area > 2500:
        tall.append(shape)
    if kind is None:
        continue
    for part in parts(shape):
        if AREA.intersects(part) and near(part):
            levels = row['num_floors'] or (max(1, round(row['height'] / 4)) if PLANT and row['height'] else 1)
            buildings.append({'id': 0, 'levels': levels, 'kind': kind, 'p': points(part.exterior)[:-1]})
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
    if PLANT and row['class'] == 'storage_tank' and shape.geom_type == 'Polygon' and AREA.contains(shape):
        pylons.append({'kind': 'tank', 'p': points(shape.exterior)[:-1]})
    if PLANT and row['class'] == 'pipeline':
        pylons += [{'kind': 'pipe', 'p': p} for p in lines(shape)]
if PLANT:
    # The channel that brought cooling water to the pumps.
    for row, shape in fetch(release, 'theme=base/type=water', ['class']):
        if row['class'] == 'reservoir' or (AREA_NAME == 'walk' and row['class'] == 'canal'):
            pylons += [{'kind': 'channel', 'p': points(p.exterior)[:-1]} for p in parts(shape.intersection(AREA)) if p.geom_type == 'Polygon']
roads.sort(key=lambda r: r['p'])
rails.sort()
pylons.sort(key=lambda d: (d['kind'], d['p']) if PLANT else d['p'])
if WALK is not None:
    at = lambda p: shapely.MultiPoint(p)
    roads, rails = [r for r in roads if near(at(r['p']))], [p for p in rails if near(at(p))]
    # The game only knows one channel, so the one to Block Four comes first.
    pylons = [d for d in pylons if len(d['p']) and near(at(d['p']))]
    pylons.sort(key=lambda d: (d['kind'], -len(d['p'])))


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
    # The big buildings of the plant were measured as hills, so the ground around them is used in their place.
    bare = ~shapely.contains_xy(shapely.union_all(tall).buffer(90), (xs + x0 * size - cx) * metres, (ys + y0 * size - cy) * metres) if tall else 1

    def at(x, z):
        far = ((xs + x0 * size - cx) * metres - x) ** 2 + ((ys + y0 * size - cy) * metres - z) ** 2
        weight = np.exp(-far / (2 * smooth ** 2)) * (far < (2.3 * smooth) ** 2) * bare
        if weight.sum() < 1:
            weight = np.exp(-far / (2 * (3 * smooth) ** 2)) * bare
        return float((land * weight).sum() / weight.sum())

    zero, side = at(0, 0), REACH * 2 // step + 1
    # Close to the plant even the ground was measured too high, and the real yard is level.
    level = lambda x, z: 1 if RADAR else 0.2 + 0.8 * min(1, shapely.distance(shapely.union_all(tall), shapely.Point(x, z)) / 250) if tall else 1
    grid = [round((at(x, z) - zero) * level(x, z), 2) for z in range(-REACH, REACH + 1, step) for x in range(-REACH, REACH + 1, step)]
    return {'from': -REACH, 'step': step, 'side': side, 'v': grid}


rows = lambda items: '[\n' + ',\n'.join(json.dumps(i, separators=(',', ':')) for i in items) + '\n]'
text = ',\n'.join([
    '{"source":' + json.dumps('© OpenStreetMap contributors, Overture Maps Foundation, ODbL 1.0', ensure_ascii=False),
    '"buildings":' + rows(buildings), '"roads":' + rows(roads), '"rails":' + rows(rails), '"paving":[]',
    '"details":' + rows(pylons), '"heights":' + json.dumps(heights(), separators=(',', ':')) + '}\n',
])
Path(__file__).parent.parent.joinpath(f'src/level/{AREA_NAME}-map.json').write_text(text, encoding='utf-8')
print(f'{release}: {len(buildings)} buildings, {len(roads)} roads and tracks, {len(rails)} railway lines, {len(pylons)} other things')
