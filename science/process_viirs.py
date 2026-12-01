"""Bounded, opt-in NOAA-20 I1 SDR processing. No team AWS credentials required."""
import argparse
import hashlib
import json
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path

BUCKET = "noaa-nesdis-n20-pds"
PRODUCTS = {"VIIRS-I1-SDR": "SVI01", "VIIRS-IMG-GEO-TC": "GITCO"}
MAX_FILE = 180 * 1024 * 1024
MAX_PAGES = 4
PATTERN = re.compile(r"^(SVI01|GITCO)_j01_d(\d{8})_t(\d{7})_e(\d{7})_b(\d+)_c(\d+).*\.h5$")
BOUNDS = (68, 7, 98, 37)
SIDE = 768


def granule(key):
    match = PATTERN.fullmatch(key.rsplit("/", 1)[-1])
    if not match:
        return None
    # A granule is paired by satellite, observation date, start/end and orbit,
    # not by independent file creation timestamps.
    return match.groups()[1:5]


def select_pair(bands, geos, requested):
    """Return matching granule containing requested UTC time; never guess a nearby pass."""
    def index(rows, product):
        result = {}
        for row in rows:
            filename = row["Key"].rsplit("/", 1)[-1]
            if not filename.startswith(product + "_"):
                continue
            key = granule(row["Key"])
            if key and (key not in result or row["Key"] > result[key]["Key"]):
                result[key] = row
        return result
    b, g = index(bands, "SVI01"), index(geos, "GITCO")
    date = requested.strftime("%Y%m%d")
    clock = requested.strftime("%H%M%S") + "0"
    # Same-day only; midnight-spanning requests are intentionally unsupported.
    candidates = [k for k in b.keys() & g.keys()
                  if k[0] == date and k[1] <= clock <= k[2] and k[1] < k[2]]
    if not candidates:
        raise ValueError("No matching I1 and geolocation granule contains the requested UTC time")
    key = max(candidates)
    return b[key], g[key]


def list_product(client, product, requested):
    prefix = product + "/" + requested.strftime("%Y/%m/%d/") + PRODUCTS[product] + "_j01_d" + requested.strftime("%Y%m%d") + "_t"
    rows = []
    token = None
    for _ in range(MAX_PAGES):
        args = {"Bucket": BUCKET, "Prefix": prefix, "MaxKeys": 1000}
        if token:
            args["ContinuationToken"] = token
        result = client.list_objects_v2(**args)
        rows.extend(result.get("Contents", []))
        if not result.get("IsTruncated"):
            return rows
        next_token = result.get("NextContinuationToken")
        if not next_token or next_token == token:
            break
        token = next_token
    raise RuntimeError("Listing exceeds configured page limit or is incomplete")


def download(client, row, dest):
    key = row["Key"]
    size = row["Size"]
    if type(size) is not int or not 0 < size <= MAX_FILE:
        raise ValueError("Source exceeds download size limit")
    response = client.get_object(Bucket=BUCKET, Key=key)
    body = response["Body"]
    total = 0
    digest = hashlib.sha256()
    try:
        if response.get("ContentLength") != size:
            raise RuntimeError("Source size changed")
        with dest.open("xb") as target:
            while chunk := body.read(1024 * 1024):
                total += len(chunk)
                if total > size:
                    raise RuntimeError("Source exceeds advertised size")
                digest.update(chunk)
                target.write(chunk)
        if total != size:
            raise RuntimeError("Incomplete download")
    finally:
        body.close()
    return {"bucket": BUCKET, "key": key, "bytes": total, "sha256": digest.hexdigest()}


def process(files, output):
    import numpy as np
    from PIL import Image
    from pyresample.geometry import AreaDefinition
    from satpy import Scene
    from importlib.metadata import version

    scene = Scene(reader="viirs_sdr", filenames=[str(p) for p in files])
    scene.load(["I01"])
    band = scene["I01"]
    if band.attrs.get("units") != "%":
        raise RuntimeError("Expected calibrated I1 reflectance in percent")
    if band.attrs.get("area") is None:
        raise RuntimeError("Missing source geolocation")
    area = AreaDefinition("orbitwatch_region", "OrbitWatch regional grid", "longlat",
                          "EPSG:4326", SIDE, SIDE, BOUNDS)
    regional = scene.resample(area, resampler="nearest", radius_of_influence=4000)
    values = np.asarray(regional["I01"].values, dtype=np.float32)
    if values.shape != (SIDE, SIDE):
        raise RuntimeError("Unexpected regional grid dimensions")
    valid = np.isfinite(values)
    coverage = float(valid.mean())
    if coverage == 0:
        raise RuntimeError("No valid I1 reflectance within this region; choose another acquisition")
    rgba = np.zeros((SIDE, SIDE, 4), dtype=np.uint8)
    grayscale = np.round(np.clip(np.where(valid, values, 0), 0, 100) * 2.55).astype(np.uint8)
    rgba[:, :, :3] = grayscale[:, :, None]
    rgba[:, :, 3] = np.where(valid, 255, 0).astype(np.uint8)
    Image.fromarray(rgba).save(output)
    return {"validFraction": coverage, "width": SIDE, "height": SIDE, "bounds": BOUNDS,
            "crs": "EPSG:4326", "resampling": "nearest, radius 4000 m",
            "display": "I1 reflectance percent; linear 0–100% grayscale, clipped; transparent missing pixels",
            "satpyVersion": version("satpy"), "pyresampleVersion": version("pyresample"),
            "numpyVersion": version("numpy")}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--utc", required=True, help="UTC instant YYYY-MM-DDTHH:MM:SSZ")
    parser.add_argument("--output", type=Path, required=True, help="New output directory")
    parser.add_argument("--list-only", action="store_true", help="List matched metadata without downloading")
    args = parser.parse_args()
    requested = datetime.strptime(args.utc, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
    import boto3
    from botocore import UNSIGNED
    from botocore.config import Config
    client = boto3.client("s3", region_name="us-east-1",
                          config=Config(signature_version=UNSIGNED, connect_timeout=10,
                                        read_timeout=30, retries={"max_attempts": 2, "mode": "standard"}))
    rows = [list_product(client, product, requested) for product in PRODUCTS]
    pair = select_pair(*rows, requested)
    print(json.dumps([{"key": r["Key"], "bytes": r["Size"]} for r in pair], indent=2))
    if args.list_only:
        return
    if args.output.exists():
        raise FileExistsError("Choose a new output directory; existing evidence will not be overwritten")
    with tempfile.TemporaryDirectory(prefix="orbitwatch-viirs-") as tmp:
        tmp = Path(tmp)
        files = [tmp / r["Key"].rsplit("/", 1)[-1] for r in pair]
        sources = [download(client, row, path) for row, path in zip(pair, files)]
        image = tmp / "i1-reflectance.png"
        details = process(files, image)
        manifest = {"schemaVersion": 1, "source": "NOAA JPSS via NOAA NODD",
                    "satellite": "NOAA-20", "instrument": "VIIRS", "product": "I1 SDR reflectance",
                    "requestedUtc": args.utc, "granule": granule(pair[0]["Key"]),
                    "processedAt": datetime.now(timezone.utc).isoformat(),
                    "sources": sources, "processing": details,
                    "image": "i1-reflectance.png", "imageSha256": hashlib.sha256(image.read_bytes()).hexdigest(),
                    "scope": "Independent OrbitWatch processing; not official NOAA imagery, not direct reception."}
        args.output.mkdir(parents=True, exist_ok=False)
        (args.output / "i1-reflectance.png").write_bytes(image.read_bytes())
        (args.output / "provenance.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print("Saved image and provenance to", args.output)


if __name__ == "__main__":
    main()
