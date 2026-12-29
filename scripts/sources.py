"""Download NYC Open Data tables, with a local cache in data/raw (not committed)."""
import hashlib, json, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw"
BASE = "https://data.cityofnewyork.us/resource/"

def soda(dataset, use_cache=True, **clauses):
    """Return every row of a SODA query. Pages of 50,000 are read until one is short."""
    key = hashlib.sha1(json.dumps([dataset, clauses], sort_keys=True).encode()).hexdigest()[:12]
    path = RAW / f"{dataset}-{key}.json"
    if use_cache and path.exists():
        return json.loads(path.read_text(encoding="utf8"))
    rows, size = [], 50000
    while True:
        q = {"$" + k: v for k, v in clauses.items()} | {"$limit": size, "$offset": len(rows)}
        url = f"{BASE}{dataset}.json?" + urllib.parse.urlencode(q)
        for attempt in range(5):
            try:
                page = json.load(urllib.request.urlopen(url, timeout=120))
                break
            except urllib.error.HTTPError as e:
                detail = e.read()[:300]
                if e.code < 500 and e.code != 429:
                    raise SystemExit(f"{dataset}: {detail}")
            except Exception as e:
                detail = e
            time.sleep(4 * (attempt + 1))
        else:
            raise SystemExit(f"{dataset}: download failed: {detail}")
        rows += page
        if len(page) < size:
            break
    RAW.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(rows), encoding="utf8")
    return rows
