#!/usr/bin/env python3
"""Total capital spending by agency and fiscal year from the Checkbook NYC API.

Usage: python scripts/fetch_checkbook.py [FIRST_FY LAST_FY]
Finished years already in data/processed/capital_spending.json are kept; the
two most recent years are always read again. No key is needed. The API is
limited to one request per second, so requests run one at a time.
"""
import datetime as dt, http.client, json, re, sys, time, urllib.request
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data/processed/capital_spending.json"
URL, PAGE = "https://www.checkbooknyc.com/api", 20000
ROW = re.compile(r"<transaction>(.*?)</transaction>", re.S)
FIELD = re.compile(r"<(agency|payee_name|check_amount)>(.*?)</\1>", re.S)

def request(fy, start):
    crit = "".join(f"<criteria><name>{n}</name><type>value</type><value>{v}</value></criteria>"
                   for n, v in (("fiscal_year", fy), ("spending_category", "cc")))
    cols = "".join(f"<column>{c}</column>" for c in ("agency", "payee_name", "check_amount"))
    body = (f"<request><type_of_data>Spending</type_of_data><records_from>{start}</records_from>"
            f"<max_records>{PAGE}</max_records><search_criteria>{crit}</search_criteria>"
            f"<response_columns>{cols}</response_columns></request>").encode()
    for attempt in range(4):
        try:
            time.sleep(1.1)
            req = urllib.request.Request(URL, body, {"Content-Type": "application/xml"})
            text = urllib.request.urlopen(req, timeout=120).read().decode("utf-8", "replace")
            if "<result>success</result>" in text: return text
            err = text[:300]
        except (OSError, http.client.HTTPException) as e: err = str(e)
        time.sleep(5 * (attempt + 1))
    raise SystemExit(f"Checkbook NYC failed for FY{fy}, record {start}: {err}")

def year(fy):
    tot, sca, seen, start, count = defaultdict(Decimal), Decimal(0), 0, 1, None
    while count is None or start <= count:
        text = request(fy, start)
        count = int(re.search(r"<record_count>(\d+)<", text).group(1))
        rows = ROW.findall(text)
        for r in rows:
            f = dict(FIELD.findall(r)); amt = Decimal(f["check_amount"])
            tot[f["agency"].replace("&amp;", "&").strip()] += amt
            if "SCHOOL CONSTRUCTION AUTH" in f.get("payee_name", "").upper(): sca += amt
        seen += len(rows); start += PAGE
    if seen != count: raise SystemExit(f"FY{fy}: read {seen} of {count} records")
    return {"records": count, "agencies": {k: float(v) for k, v in sorted(tot.items())},
            "paid_to_sca": float(sca)}

if __name__ == "__main__":
    today = dt.date.today()
    last = int(sys.argv[2]) if len(sys.argv) > 2 else today.year + (today.month >= 7) - 1
    first = int(sys.argv[1]) if len(sys.argv) > 1 else 2010
    data = json.loads(OUT.read_text()) if OUT.exists() else {"years": {}}
    for fy in range(first, last + 1):
        if str(fy) in data["years"] and fy < last - 1: continue
        data["years"][str(fy)] = year(fy)
        data["retrieved"] = today.isoformat()
        OUT.write_text(json.dumps(data, indent=1))
        print(fy, data["years"][str(fy)]["records"], round(sum(data["years"][str(fy)]["agencies"].values())/1e9, 3), flush=True)
