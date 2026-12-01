import importlib.util
import json
import os
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent


def load(name):
    spec = importlib.util.spec_from_file_location(name, ROOT / name / 'lambda_function.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


firms = load('firms')
satnogs = load('satnogs')
HEADER = 'latitude,longitude,acq_date,acq_time,satellite,instrument,confidence,frp\n'
GOOD = '23,72,2026-11-30,0629,N20,VIIRS,h,10\n'


def observation(**changes):
    return dict(id=1, norad_cat_id=43013, start='2026-11-30T06:00:00Z',
                end='2026-11-30T06:10:00Z', status='good', station_name='Fixture',
                ground_station=2, station_lat=23, station_lng=72, max_altitude=30,
                waterfall='https://example.invalid/waterfall', demoddata=[], **{}) | changes


class FirmsTests(unittest.TestCase):
    def setUp(self):
        firms._cache = None

    def test_valid_and_rejected_rows(self):
        bad = '90,72,2026-11-30,0629,N20,VIIRS,h,10\n'
        result = firms.parse_csv((HEADER + GOOD + bad).encode())
        self.assertEqual(result['returnedObservations'], 1)
        self.assertEqual(result['rejectedRows'], 1)
        self.assertEqual(result['groundStation'], 'not-connected')

    def test_empty_and_invalid_csv(self):
        self.assertEqual(firms.parse_csv(HEADER.encode())['observations'], [])
        for raw in [b'error', (HEADER + GOOD.replace(',N20,', ',NPP,')).encode()]:
            with self.assertRaises(ValueError):
                firms.parse_csv(raw)

    def test_record_cap(self):
        result = firms.parse_csv((HEADER + GOOD * 205).encode())
        self.assertEqual(result['totalObservations'], 205)
        self.assertEqual(len(result['observations']), 200)

    def test_missing_key(self):
        with patch.dict(os.environ, {'FIRMS_MAP_KEY': ''}):
            self.assertEqual(firms.lambda_handler({}, None)['statusCode'], 503)

    def test_upstream_error_does_not_leak_key(self):
        secret = 'fake_key_for_unit_test_only'
        with patch.dict(os.environ, {'FIRMS_MAP_KEY': secret}), patch.object(firms, 'build_opener', side_effect=RuntimeError(secret)):
            response = firms.lambda_handler({}, None)
        self.assertEqual(response['statusCode'], 502)
        self.assertNotIn(secret, json.dumps(response))


class SatnogsTests(unittest.TestCase):
    def test_valid_duplicate_and_wrong_satellite(self):
        result = satnogs.normalize(json.dumps([observation(), observation(), observation(id=2, norad_cat_id=25544)]), 43013)
        self.assertEqual(result['returnedObservations'], 1)
        self.assertEqual(result['rejectedRows'], 2)
        self.assertFalse(result['observations'][0]['hasDecodedData'])

    def test_iss_filter_and_bad_geometry(self):
        rows = [observation(norad_cat_id=25544, status='bad'), observation(id=2, norad_cat_id=25544, station_lat=91)]
        with self.assertRaises(ValueError):
            satnogs.normalize(json.dumps(rows), 25544)

    def test_empty_page_and_cap(self):
        self.assertEqual(satnogs.normalize('[]', 43013)['observations'], [])
        result = satnogs.normalize(json.dumps([observation(id=i) for i in range(1, 31)]), 43013)
        self.assertEqual(len(result['observations']), 25)

    def test_partial_failure(self):
        dataset = satnogs.normalize(json.dumps([observation()]), 43013)
        with patch.object(satnogs, 'fetch', side_effect=[dataset, RuntimeError('offline')]):
            response = satnogs.lambda_handler({}, None)
        body = json.loads(response['body'])
        self.assertEqual(response['statusCode'], 200)
        self.assertEqual(body['unavailableNoradIds'], [25544])
        self.assertEqual(body['groundStation'], 'not-connected')

    def test_total_failure(self):
        with patch.object(satnogs, 'fetch', side_effect=RuntimeError('offline')):
            self.assertEqual(satnogs.lambda_handler({}, None)['statusCode'], 502)


if __name__ == '__main__':
    unittest.main()
