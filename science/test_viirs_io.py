import hashlib
import io
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import Mock

from process_viirs import MAX_FILE, MAX_PAGES, download, list_product, select_pair
from test_process_viirs import row


class SourceTests(unittest.TestCase):
    def setUp(self):
        self.when = datetime(2026, 12, 1, 6, 29, tzinfo=timezone.utc)

    def test_wrong_product_cannot_pair(self):
        for bands, geos in [([row('GITCO')], [row('GITCO')]),
                            ([row('SVI01')], [row('SVI01')]),
                            ([row('GITCO')], [row('SVI01')])]:
            with self.assertRaises(ValueError):
                select_pair(bands, geos, self.when)

    def test_listing_uses_bounded_pagination(self):
        client = Mock()
        client.list_objects_v2.side_effect = [
            {'Contents': [row('SVI01')], 'IsTruncated': True, 'NextContinuationToken': 'next'},
            {'Contents': [], 'IsTruncated': False},
        ]
        self.assertEqual(len(list_product(client, 'VIIRS-I1-SDR', self.when)), 1)
        first, second = client.list_objects_v2.call_args_list
        self.assertEqual(first.kwargs['Prefix'], 'VIIRS-I1-SDR/2026/12/01/SVI01_j01_d20261201_t')
        self.assertEqual(second.kwargs['ContinuationToken'], 'next')

    def test_repeated_token_fails(self):
        client = Mock()
        client.list_objects_v2.return_value = {'IsTruncated': True, 'NextContinuationToken': 'same'}
        with self.assertRaises(RuntimeError):
            list_product(client, 'VIIRS-I1-SDR', self.when)
        self.assertEqual(client.list_objects_v2.call_count, 2)

    def test_listing_limit_fails_closed(self):
        client = Mock()
        client.list_objects_v2.side_effect = [
            {'IsTruncated': True, 'NextContinuationToken': str(i)} for i in range(MAX_PAGES)
        ]
        with self.assertRaises(RuntimeError):
            list_product(client, 'VIIRS-I1-SDR', self.when)
        self.assertEqual(client.list_objects_v2.call_count, MAX_PAGES)

    def test_invalid_sizes_rejected_before_download(self):
        client = Mock()
        with tempfile.TemporaryDirectory() as tmp:
            for size in [True, 0, -1, MAX_FILE + 1, '4']:
                with self.assertRaises(ValueError):
                    download(client, {'Key': 'fixture.h5', 'Size': size}, Path(tmp) / 'data.h5')
        client.get_object.assert_not_called()

    def test_complete_download_hash_and_close(self):
        client = Mock()
        body = io.BytesIO(b'test')
        client.get_object.return_value = {'Body': body, 'ContentLength': 4}
        with tempfile.TemporaryDirectory() as tmp:
            dest = Path(tmp) / 'data.h5'
            result = download(client, {'Key': 'fixture.h5', 'Size': 4}, dest)
            self.assertEqual(dest.read_bytes(), b'test')
            self.assertEqual(result['sha256'], hashlib.sha256(b'test').hexdigest())
        self.assertTrue(body.closed)

    def test_changed_length_or_truncated_or_oversized_body_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            for index, (length, payload) in enumerate([(5, b'test'), (4, b'ab'), (4, b'abcde')]):
                client = Mock()
                body = io.BytesIO(payload)
                client.get_object.return_value = {'Body': body, 'ContentLength': length}
                with self.assertRaises(RuntimeError):
                    download(client, {'Key': 'fixture.h5', 'Size': 4}, Path(tmp) / f'{index}.h5')
                self.assertTrue(body.closed)


if __name__ == '__main__':
    unittest.main()
