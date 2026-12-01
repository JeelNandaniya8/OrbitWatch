# Independent NOAA-20 VIIRS processing

An opt-in local Python prototype, separate from the NASA GIBS daily browse imagery and NASA FIRMS detections. It uses NOAA JPSS data distributed through NOAA NODD. No AWS account, credentials or additional team cloud resource is required. Use a Python 3.11 or 3.12 virtual environment and sufficient free disk/RAM.

Official data: https://registry.opendata.aws/noaa-jpss/
Reader: https://satpy.readthedocs.io/en/latest/api/satpy.readers.viirs_sdr.html

From the repository root:

```sh
python3 -m venv .venv-viirs
source .venv-viirs/bin/activate
python -m pip install -r science/requirements.txt
python -m unittest discover -s science -p 'test_*.py'
python science/process_viirs.py --utc 2026-12-01T06:29:00Z --output viirs-output --list-only
```

The timestamp is an example investigation target, not a confirmed granule. If the metadata lists two exactly matching source files, remove `--list-only` to download and process. Each source is limited to 180 MiB; listing is bounded and there is no recurring job. If the selected granule lacks coverage in 68–98° E, 7–37° N, select a different confirmed acquisition. No automated global pass search is attempted.

Outputs: a 768×768 PNG representing calibrated I1 reflectance (not RGB/true-color), nearest-neighbor resampled to EPSG:4326 with transparent missing pixels, and a JSON manifest with source keys, byte counts, SHA-256, exact granule identity, software versions, valid coverage fraction and image hash. Display values are clipped to 0–100%; this browse image is not a replacement for original scientific measurements. It is independently processed NOAA data and is not endorsed by NOAA. Do not commit large downloads or private virtual environments.

Status: source code prototype only; live matching/download, scientific processing and independent visual inspection must be verified before publishing output to OrbitWatch. The filename pairing tests do not test Satpy's calibration or geolocation.

## Optional GitHub Actions validation

Open Actions → VIIRS scientific validation → Run workflow. By default it runs unit tests and checks metadata only. The target UTC is an unconfirmed candidate; an exact matching pair is required. Enable process_image only when ready to download and process one matched pair. The workflow has a 15-minute timeout, uses no team AWS credentials and uploads candidate PNG plus provenance for three days; it never publishes to the website automatically. GitHub Actions usage limits and applicable billing still apply. Live processing has not yet been verified.
