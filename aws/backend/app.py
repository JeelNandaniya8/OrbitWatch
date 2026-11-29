import json
import math
import os
from datetime import datetime, timezone

KEY = "archive/camp-fire.json"
LIMIT = 128 * 1024
SOURCE_SHA = "38963a7315959b2d6db42246c88ba06735e280507e47a70b16ead0620f967b79"

def summarize(raw):
    if len(raw) > LIMIT:
        raise ValueError("Archive too large")
    data = json.loads(raw)
    if data.get("sha256") != SOURCE_SHA or data.get("date") != "2018-11-08T19:50:00Z" or data.get("satellite") != "Suomi NPP" or data.get("instrument") != "VIIRS":
        raise ValueError("Unexpected archive identity")
    points = data["points"]
    if len(points) != 350:
        raise ValueError("Unexpected observation count")
    counts = {"l": 0, "n": 0, "h": 0}
    for p in points:
        for k in ("latitude", "longitude", "frp"):
            v = p[k]
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
                raise ValueError("Invalid observation")
        if not (39.65 <= p["latitude"] <= 39.9 and -121.75 <= p["longitude"] <= -121.4):
            raise ValueError("Outside case bounds")
        counts[p["confidence"]] += 1
    retained = counts["n"] + counts["h"]
    if retained != 303:
        raise ValueError("Unexpected retained count")
    return {"observations": len(points), "retained": retained, "confidence": counts,
            "acquiredAt": data["date"], "source": "Historical NASA FIRMS archive stored in S3",
            "receivedFromGroundStation": False}

def load_archive(client, bucket):
    body = client.get_object(Bucket=bucket, Key=KEY)["Body"]
    try:
        return summarize(body.read(LIMIT + 1))
    finally:
        body.close()

def handler(event, context):
    import boto3
    if event.get("requestContext", {}).get("http", {}).get("method") != "GET" or event.get("rawPath") != "/status":
        return {"statusCode": 404, "body": "{}"}
    result = {"schemaVersion": 1, "source": "aws-lambda", "checkedAt": datetime.now(timezone.utc).isoformat(),
              "groundStation": "not-connected", "archive": {"status": "unavailable"}}
    try:
        result["archive"] = {"status": "available", **load_archive(boto3.client("s3"), os.environ["ARCHIVE_BUCKET"])}
    except Exception as exc:
        print(json.dumps({"service": "s3", "errorType": type(exc).__name__}))
    return {"statusCode": 200, "headers": {"content-type": "application/json", "cache-control": "no-store"}, "body": json.dumps(result)}
