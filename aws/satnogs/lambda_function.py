"""Read-only public SatNOGS observation records; no station control or tasking."""
import json
import math
import time
from datetime import datetime, timezone
from urllib.request import Request, build_opener, HTTPRedirectHandler

BASE = 'https://network.satnogs.org/api/observations/'
QUERIES = {43013: 'norad_cat_id=43013&format=json', 25544: 'norad_cat_id=25544&status=good&format=json'}
MAX_BYTES = 2_000_000
MAX_RECORDS = 25
TTL = 300
_cache = {}

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

def utc_now():
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')

def date(value):
    if not isinstance(value, str) or not value.endswith('Z'):
        raise ValueError('Invalid UTC timestamp')
    return datetime.fromisoformat(value.replace('Z', '+00:00'))

def positive_id(value):
    if type(value) is not int or value <= 0:
        raise ValueError('Invalid ID')
    return value

def number(value, low, high):
    if type(value) not in (int, float) or not math.isfinite(value) or not low <= value <= high:
        raise ValueError('Invalid numeric field')
    return value

def normalize(raw, satellite):
    rows = json.loads(raw)
    if not isinstance(rows, list):
        raise ValueError('Expected observation list')
    observations = []
    seen = set()
    rejected = 0
    for row in rows[:MAX_RECORDS]:
        try:
            oid = positive_id(row['id'])
            if oid in seen or row['norad_cat_id'] != satellite:
                raise ValueError('Unexpected observation identity')
            start, end = date(row['start']), date(row['end'])
            if end <= start:
                raise ValueError('Invalid observation window')
            status = row['status']
            if status not in ('good','bad','failed','future','unknown','non-vetted') or (satellite == 25544 and status != 'good'):
                raise ValueError('Unexpected status')
            name = row['station_name']
            if not isinstance(name, str) or not name.strip() or len(name) > 250:
                raise ValueError('Invalid station name')
            elevation = row.get('max_altitude')
            if elevation is not None:
                elevation = number(elevation, -90, 90)
            observations.append({'id': oid, 'noradId': satellite, 'stationId': positive_id(row['ground_station']),
                'stationName': name, 'latitude': number(row['station_lat'], -90, 90),
                'longitude': number(row['station_lng'], -180, 180), 'start': row['start'], 'end': row['end'],
                'status': status, 'maxElevationDeg': elevation, 'hasWaterfall': bool(row.get('waterfall')),
                'hasDecodedData': bool(row.get('demoddata'))})
            seen.add(oid)
        except (KeyError, TypeError, ValueError, OverflowError):
            rejected += 1
    if rows and not observations:
        raise ValueError('No valid observation records')
    observations.sort(key=lambda item: date(item['start']), reverse=True)
    return {'noradId': satellite, 'filter': 'good' if satellite == 25544 else 'all',
        'fetchedAt': utc_now(), 'returnedObservations': len(observations), 'rejectedRows': rejected,
        'observations': observations}

def fetch(satellite):
    cached = _cache.get(satellite)
    if cached and time.monotonic() - cached[0] < TTL:
        return cached[1]
    request = Request(BASE + '?' + QUERIES[satellite], headers={'Accept': 'application/json', 'User-Agent': 'OrbitWatch/1.0 (educational observation viewer)'})
    with build_opener(NoRedirect()).open(request, timeout=8) as response:
        raw = response.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise ValueError('Response too large')
    result = normalize(raw, satellite)
    _cache[satellite] = (time.monotonic(), result)
    return result

def reply(code, body):
    return {'statusCode': code, 'headers': {'Content-Type':'application/json','Cache-Control':'no-store'}, 'body':json.dumps(body, allow_nan=False)}

def lambda_handler(event, context):
    datasets = []
    unavailable = []
    for satellite in QUERIES:
        try:
            datasets.append(fetch(satellite))
        except Exception:
            unavailable.append(satellite)
    if not datasets:
        return reply(502, {'error':'SatNOGS observations unavailable'})
    return reply(200, {'schemaVersion':1,'source':'SatNOGS Network','groundStation':'not-connected',
        'scope':'public community observation records','datasets':datasets,'unavailableNoradIds':unavailable})
