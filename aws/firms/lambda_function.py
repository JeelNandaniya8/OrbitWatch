import csv
import io
import json
import math
import os
import re
import time
from datetime import datetime, timezone
from urllib.request import Request, build_opener, HTTPRedirectHandler

SOURCE = 'VIIRS_NOAA20_NRT'
BOUNDS = (68, 7, 98, 37)
MAX_BYTES = 2_000_000
MAX_RECORDS = 200
TTL = 300
_cache = None

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def utc_now():
    return datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')


def parse_csv(raw):
    reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig'), newline=''))
    required = {'latitude','longitude','acq_date','acq_time','satellite','instrument','confidence','frp'}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError('Invalid FIRMS header')
    observations, rejected = [], 0
    for row in reader:
        try:
            lat, lon, frp = (float(row[k]) for k in ('latitude','longitude','frp'))
            if not all(math.isfinite(v) for v in (lat, lon, frp)) or not (7 <= lat <= 37 and 68 <= lon <= 98 and frp >= 0):
                raise ValueError('Invalid observation')
            if row['satellite'] not in ('N20','NOAA-20') or row['instrument'] != 'VIIRS' or row['confidence'] not in ('l','n','h'):
                raise ValueError('Unexpected observation source')
            stamp = datetime.strptime(row['acq_date'] + ' ' + row['acq_time'].zfill(4), '%Y-%m-%d %H%M').replace(tzinfo=timezone.utc)
            observations.append({'latitude':lat,'longitude':lon,'acquiredAt':stamp.isoformat().replace('+00:00','Z'),'confidence':row['confidence'],'frpMW':frp})
        except (ValueError, TypeError, AttributeError, KeyError):
            rejected += 1
    if rejected and not observations:
        raise ValueError('No valid observations in nonempty response')
    observations.sort(key=lambda x: x['acquiredAt'], reverse=True)
    return {'schemaVersion':1,'source':'NASA FIRMS','dataset':SOURCE,'satellite':'NOAA-20','instrument':'VIIRS','bounds':list(BOUNDS),'dayRange':1,'fetchedAt':utc_now(),'totalObservations':len(observations),'rejectedRows':rejected,'returnedObservations':min(len(observations),MAX_RECORDS),'observations':observations[:MAX_RECORDS],'groundStation':'not-connected'}


def response(status, body):
    return {'statusCode':status,'headers':{'Content-Type':'application/json','Cache-Control':'no-store'},'body':json.dumps(body, allow_nan=False)}


def lambda_handler(event, context):
    global _cache
    key = os.environ.get('FIRMS_MAP_KEY','').strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{16,128}', key):
        return response(503, {'error':'FIRMS key is missing or invalid'})
    if _cache is not None and time.monotonic() - _cache[0] < TTL:
        return response(200, _cache[1])
    url = 'https://firms.modaps.eosdis.nasa.gov/api/area/csv/' + key + '/' + SOURCE + '/68,7,98,37/1'
    try:
        with build_opener(NoRedirect()).open(Request(url, headers={'Accept':'text/csv','User-Agent':'OrbitWatch/1.0'}), timeout=10) as upstream:
            raw = upstream.read(MAX_BYTES + 1)
        if len(raw) > MAX_BYTES:
            raise ValueError('Response too large')
        data = parse_csv(raw)
    except Exception:
        # Do not log exception URLs: NASA embeds the API key in the request path.
        return response(502, {'error':'NASA FIRMS data could not be retrieved or validated'})
    _cache = (time.monotonic(), data)
    return response(200, data)
