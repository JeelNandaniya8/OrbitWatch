import io
import pathlib
import unittest
from unittest.mock import Mock
from app import summarize, load_archive, LIMIT

FIXTURE = pathlib.Path(__file__).resolve().parents[2] / "public/data/camp-fire.json"

class ArchiveTests(unittest.TestCase):
    def test_fixture(self):
        out = summarize(FIXTURE.read_bytes())
        self.assertEqual(out["observations"], 350)
        self.assertEqual(out["retained"], 303)
        self.assertFalse(out["receivedFromGroundStation"])
    def test_invalid(self):
        with self.assertRaises(ValueError):
            summarize(b"{}")
        with self.assertRaises(ValueError):
            summarize(b"x" * (LIMIT + 1))
    def test_s3_read(self):
        body = io.BytesIO(FIXTURE.read_bytes())
        client = Mock()
        client.get_object.return_value = {"Body": body}
        self.assertEqual(load_archive(client, "test")["retained"], 303)
        client.get_object.assert_called_once_with(Bucket="test", Key="archive/camp-fire.json")
        self.assertTrue(body.closed)
