"""Prepare a reproducible NASA FIRMS fixture without a third-party Python package."""
import csv
import hashlib
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://firms.modaps.eosdis.nasa.gov/data/country/viirs-snpp/2018/viirs-snpp_2018_United_States.csv'
CACHE = ROOT / '.cache' / 'viirs-snpp_2018_United_States.csv'
CACHE.parent.mkdir(exist_ok=True)
if not CACHE.exists():
    from shutil import copyfile
    existing = Path('/tmp/ow_firms_snpp_2018.csv')
    if existing.exists():
        copyfile(existing, CACHE)
    else:
        urllib.request.urlretrieve(SOURCE, CACHE)
expected_sha256 = '38963a7315959b2d6db42246c88ba06735e280507e47a70b16ead0620f967b79'
source_sha256 = hashlib.sha256(CACHE.read_bytes()).hexdigest()
if source_sha256 != expected_sha256:
    raise ValueError('The source CSV has changed. Review its provenance and counts before replacing the frozen fixture.')
points = []
with CACHE.open() as handle:
    for row in csv.DictReader(handle):
        if (row['acq_date'] == '2018-11-08' and row['acq_time'].zfill(4) == '1950'
            and row['satellite'] == 'N' and row['instrument'] == 'VIIRS'
            and 39.65 <= float(row['latitude']) <= 39.90
            and -121.75 <= float(row['longitude']) <= -121.40):
            points.append({
                'id': len(points) + 1, 'latitude': float(row['latitude']),
                'longitude': float(row['longitude']), 'confidence': row['confidence'],
                'frp': float(row['frp']), 'scan': float(row['scan']),
                'track': float(row['track']), 'brightness': float(row['bright_ti4']),
            })
assert len(points) == 350
assert sum(point['confidence'] in ('n', 'h') for point in points) == 303
data = {
    'source': SOURCE,
    'sha256': source_sha256,
    'date': '2018-11-08T19:50:00Z',
    'satellite': 'Suomi NPP', 'instrument': 'VIIRS', 'version': '2',
    'bounds': {'west': -121.75, 'east': -121.40, 'south': 39.65, 'north': 39.90},
    'points': points,
}
(ROOT / 'public/data/camp-fire.json').write_text(json.dumps(data, separators=(',', ':')))
print(f'Prepared {len(points)} hotspot pixels, 303 nominal/high confidence.')
