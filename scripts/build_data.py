#!/usr/bin/env python3
"""Build the page's data files in docs/data from public sources, and check every total.

Usage: python scripts/build_data.py [--cache] [--as-of YYYYMMDD] [--out FOLDER]
--cache reuses downloads in data/raw. --as-of ignores budget releases after a date (used for tests).
The script writes nothing if any check fails. All page amounts are in thousands of dollars
unless a field name ends in _m (millions).
"""
import argparse, datetime as dt, json, sys, urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from classify import CATEGORIES, GROUPS, classify
from names import ADJUSTMENTS, AGENCIES, CAPITAL, object_name, tidy
from sources import ROOT, soda

ap = argparse.ArgumentParser(); ap.add_argument("--cache", action="store_true"); ap.add_argument("--as-of", default="99999999"); ap.add_argument("--out", default=str(ROOT / "docs/data"))
ARG = ap.parse_args()
OUT = Path(ARG.out)
MANUAL = json.loads((ROOT / "scripts/manual.json").read_text(encoding="utf8"))
LOG = []

def get(ds, **k): return soda(ds, ARG.cache, **k)
def num(v): return float(v or 0)
def pad(v, n=3): return (v or "").strip().zfill(n)
def fy(v): return int(float(v))
def check(name, got, want, tol):
    ok = abs(got - want) <= tol
    LOG.append({"check": name, "got": round(got), "expected": round(want), "tolerance": tol, "ok": ok})
    if not ok: print(f"FAILED  {name}: got {got:,.0f}, expected {want:,.0f}")
def fold(agency): return "499" if agency.isdigit() and 341 <= int(agency) <= 499 else agency

# ---------- 1. Which releases to use ----------
def pick_releases():
    """June release = adopted budget. A newer release for a year not yet adopted is a proposal."""
    rel = defaultdict(list)
    for r in get("mwzb-yiwb", select="publication_date,fiscal_year", group="publication_date,fiscal_year"):
        if r["publication_date"] <= ARG.as_of: rel[fy(r["fiscal_year"])].append(r["publication_date"])
    use = {}
    for y, dates in sorted(rel.items()):
        june = [d for d in dates if d[4:6] in ("06", "07")]
        if june: use[y] = (max(june), "adopted")
        elif y == max(rel):
            d = max(dates); use[y] = (d, "preliminary" if d[4:6] in ("01", "02", "03") else "executive")
    return use
REL = pick_releases()
FIRST = min(REL) - 1                       # the first release also holds the prior year's adopted budget
YEARS = [FIRST] + sorted(REL)
IDX = {y: i for i, y in enumerate(YEARS)}
STATUS = {FIRST: "adopted"} | {y: s for y, (d, s) in REL.items()}
print("Budget releases:", REL)

# ---------- 2. Adopted budget by line ----------
KEY = ("agency_number,unit_appropriation_number,object_class_number,object_code,intra_city_purchase_code,"
       "case(upper(budget_code_name) like '%ASYL%' or upper(budget_code_name) like '%HERRC%','A',"
       "upper(budget_code_name) like '%FHEP%' or upper(budget_code_name) like 'LINC %','V',true,'') as tag")
GRP = "agency_number,unit_appropriation_number,object_class_number,object_code,intra_city_purchase_code,tag"
def lines(date): return get("mwzb-yiwb", select=KEY + ",sum(financial_plan_amount) as f,sum(adopted_budget_amount) as a", where=f"publication_date='{date}'", group=GRP, order=GRP)
def labels(date): return get("mwzb-yiwb", select="agency_number,agency_name,unit_appropriation_number,unit_appropriation_name", where=f"publication_date='{date}'", group="agency_number,agency_name,unit_appropriation_number,unit_appropriation_name", order="agency_number")
def objects(date): return get("mwzb-yiwb", select="object_code,object_code_name", where=f"publication_date='{date}'", group="object_code,object_code_name", order="object_code")
def funds(date): return get("39g5-gbp3", select="agency_number," + ",".join(f"sum({c}_financial_plan_amount) as {a}f,sum({c}_adopted_budget_amount) as {a}a" for c, a in
    (("total","t"),("city_funds","c"),("state_funds","s"),("federal_funds","f"),("community_development_funds","d"),("intra_city_sales_funds","i"))), where=f"publication_date='{date}'", group="agency_number", order="agency_number")
dates = [REL[y][0] for y in sorted(REL)]
with ThreadPoolExecutor(3) as ex:
    LINES, LABELS, OBJS, FUNDS = (dict(zip(dates, ex.map(fn, dates))) for fn in (lines, labels, objects, funds))

unit_name, obj_name, agency_name = {}, {}, {}
for d in dates:
    for r in LABELS[d]:
        a, u = pad(r["agency_number"]), pad(r["unit_appropriation_number"])
        agency_name[a] = r["agency_name"]
        key = (fold(a), (a + "-" + u) if fold(a) != a else u)
        raw = r["agency_name"] if fold(a) != a else r["unit_appropriation_name"]
        unit_name[key] = tidy(raw.replace(" #", " "), True) + (", staff costs" if fold(a) != a and u == "001" else ", other costs" if fold(a) != a else "")
    for r in OBJS[d]: obj_name[pad(r["object_code"])] = object_name(pad(r["object_code"]), r.get("object_code_name"))

N = len(YEARS)
cat_tot = defaultdict(lambda: [0.0] * N)                       # net of payments between City agencies
line = defaultdict(lambda: [0.0] * N)                          # (agency, unit, object, category)
gross, intra = [0.0] * N, [0.0] * N
def add(y, r, field):
    v = num(r.get(field)) / 1000
    if not v: return
    a, u, c, o = pad(r["agency_number"]), pad(r["unit_appropriation_number"]), pad(r.get("object_class_number"), 2), pad(r["object_code"])
    i = IDX[y]; gross[i] += v
    if r.get("intra_city_purchase_code"): cat = "intra"; intra[i] += v
    else: cat = classify(a, u, c, o, r.get("tag")); cat_tot[cat][i] += v
    f = fold(a); line[(f, (a + "-" + u) if f != a else u, o, cat)][i] += v
for y in sorted(REL):
    for r in LINES[REL[y][0]]:
        add(y, r, "f")
        if y == min(REL): add(FIRST, r, "a")

# ---------- 3. Funding source by agency ----------
fund = defaultdict(lambda: {k: [0.0] * N for k in "tcsfoi"})
for y in sorted(REL):
    for r in FUNDS[REL[y][0]]:
        for yy, s in ((y, "f"),) + (((FIRST, "a"),) if y == min(REL) else ()):
            i, a = IDX[yy], fold(pad(r["agency_number"])); F = fund[a]
            g = {k: num(r.get(k + s)) / 1000 for k in "tcsfdi"}
            F["t"][i] += g["t"]; F["c"][i] += g["c"]; F["s"][i] += g["s"]; F["f"][i] += g["f"] + g["d"]; F["i"][i] += g["i"]
            F["o"][i] += g["t"] - g["c"] - g["s"] - g["f"] - g["d"] - g["i"]
ftot = {k: [sum(fund[a][k][i] for a in fund) for i in range(N)] for k in "tcsfoi"}
for i, y in enumerate(YEARS):
    check(f"FY{y} budget: line detail equals funding file (gross)", gross[i], ftot["t"][i], 5)
    check(f"FY{y} budget: purchases from City agencies equal intra-city sales", intra[i], ftot["i"][i], 5)
    check(f"FY{y} budget: cost categories add to net total", sum(v[i] for v in cat_tot.values()), gross[i] - intra[i], 5)

# ---------- 4. Published net totals ----------
placeholder = {(pad(r["agency_number"]), d) for d in dates for r in LINES[d]}
plan = defaultdict(dict)
for r in get("e4p3-6ecr", select="pub_date,yr1_fy,lineno,sum(year2_amt) as v", where="lineno in('704','736')", group="pub_date,yr1_fy,lineno", order="pub_date"):
    plan[r["pub_date"]][r["lineno"]] = num(r["v"])
adj = {r["pub_date"]: num(r["year2_amt"]) for r in get("e4p3-6ecr", where="agency_cd='989' and lineno='704'", order="pub_date")}
net, adjust = [0.0] * N, [0.0] * N
for i, y in enumerate(YEARS):
    net[i] = gross[i] - intra[i]
    d = REL[y][0] if y in REL else None
    if d and d in plan:
        p = plan[d]["704"] - plan[d]["736"]; adjust[i] = 0.0 if ("99D", d) in placeholder else adj.get(d, 0.0); net[i] += adjust[i]
        check(f"FY{y} budget: net total equals OMB financial plan", net[i], p, 20)
    w = MANUAL["net_check"].get(str(y))
    if w and STATUS[y] == "adopted": check(f"FY{y} budget: net total equals printed total", net[i], w, 5)

# ---------- 5. Actual spending ----------
actual = defaultdict(dict); act_net = {}; ica = {}
for r in get("7yay-m4ae", order="fisc_yr,agy_cd"):
    y, a, v = fy(r["fisc_yr"]), pad(r["agy_cd"]), num(r["all_fnd"])
    if a == "TCW": act_net[y] = v
    elif a == "ICA": ica[y] = -v
    if a not in ADJUSTMENTS and y < 2015: actual[fold(a)][y] = actual[fold(a)].get(y, 0) + v
early = defaultdict(float)
for r in get("7yay-m4ae", order="fisc_yr,agy_cd"):
    if pad(r["agy_cd"]) != "TCW": early[fy(r["fisc_yr"])] += num(r["all_fnd"])
for y in early: check(f"FY{y} actual: agency rows add to citywide total", early[y], act_net[y], 5)
rev, taxes, printed = defaultdict(float), defaultdict(float), {}
for r in get("qbvv-9nzz", order="fiscal_year,revenue_category,revenue_class"):
    y, v = fy(r["fiscal_year"]), num(r["revenue_amount"]) * 1000
    if r["revenue_class"] == "TOTAL CITYWIDE REVENUES": printed[y] = v
    else:
        rev[y] += v
        if r["revenue_category"] == "Taxes": taxes[y] += v
for y in printed: check(f"FY{y} revenue: classes add to citywide total", rev[y], printed[y], 12000)
xg, xi = defaultdict(float), defaultdict(float); last_exec = {}
rows = [r for r in get("x5tk-fa54", select="publication_date,fiscal_year_1,agency_number,line_number,prior_year_actual", where="line_number in('704','736')", order="publication_date,agency_number,line_number") if r["publication_date"] <= ARG.as_of]
for r in rows: last_exec[fy(r["fiscal_year_1"])] = max(r["publication_date"], last_exec.get(fy(r["fiscal_year_1"]), ""))
for r in rows:
    if r["publication_date"] != last_exec[fy(r["fiscal_year_1"])]: continue
    y, a, v = fy(r["fiscal_year_1"]) - 1, pad(r["agency_number"]), num(r.get("prior_year_actual"))
    if r["line_number"] == "736": xi[y] += v; continue
    xg[y] += v
    if a not in ADJUSTMENTS: actual[fold(a)][y] = actual[fold(a)].get(y, 0) + v
# Spending = revenue less whatever the General Fund kept. Through FY2021 that was a $5 million surplus each year.
# Since FY2022 the City also moves money in and out of reserves, so the change comes from the audited report.
AUDIT = MANUAL["audited"]
def kept(y): return 5000 if y <= 2021 else AUDIT[str(y)]["change"] if str(y) in AUDIT else None
how = {y: "OMB expense actuals" for y in act_net}
for y in sorted(xg):
    if y in act_net: check(f"FY{y} actual: two OMB files agree (gross)", xg[y], act_net[y] + ica[y], 15)
    elif xi[y]: act_net[y] = xg[y] - xi[y]; how[y] = "OMB executive plan, net of payments between agencies"
    elif y in rev and kept(y) is not None: act_net[y] = rev[y] - kept(y); how[y] = "OMB revenue less the change in the General Fund balance"
    else: print(f"NOTE  FY{y} total left out: add the audited fund balance change to scripts/manual.json")
for y in sorted(rev):
    if y in act_net and how[y][:11] != "OMB revenue": check(f"FY{y} actual: spending equals revenue less the amount kept", act_net[y], rev[y] - kept(y), 1500)
for y in map(int, (k for k in AUDIT if k.isdigit())):
    if y not in act_net and y < max(YEARS): act_net[y] = AUDIT[str(y)]["spending"]; how[y] = "City Comptroller audited report"
    elif y in act_net:
        check(f"FY{y} actual: within 0.5% of audited spending", act_net[y], AUDIT[str(y)]["spending"], AUDIT[str(y)]["spending"] * .005)
        if y in xg: check(f"FY{y} actual: payments between agencies are $1.8 to $2.6 billion", xg[y] - act_net[y], 2200000, 400000)

# Revenue lines on the main chart. OMB's figures come first, and the audited report fills the newest year.
rev_basis = {y: "OMB revenue actuals" for y in rev}
for y in map(int, (k for k in AUDIT if k.isdigit())):
    a = AUDIT[str(y)]
    if "taxes" not in a: print(f"NOTE  FY{y}: add audited tax revenue to scripts/manual.json"); continue
    if y in rev: check(f"FY{y} tax revenue: OMB and audited report agree", taxes[y], a["taxes"], 1500)
    elif y in act_net: rev[y], taxes[y], rev_basis[y] = a["spending"] + a["change"], a["taxes"], "City Comptroller audited report"
for y in rev:
    if y in act_net: check(f"FY{y} revenue: taxes are 45% to 80% of the total", taxes[y] / rev[y] * 100, 62.5, 17.5)

# ---------- 6. Consumer prices (New York metro area, all items) ----------
def cpi():
    saved = ROOT / "docs/data/core.json"
    old = json.loads(saved.read_text(encoding="utf8"))["cpi"] if saved.exists() else None
    if old and ARG.cache: return old
    months = {}
    try:
        this = dt.date.today().year
        for a in range(2001, this + 1, 10):
            body = json.dumps({"seriesid": ["CUURS12ASA0"], "startyear": str(a), "endyear": str(min(a + 9, this))}).encode()
            req = urllib.request.Request("https://api.bls.gov/publicAPI/v1/timeseries/data/", body, {"Content-Type": "application/json"})
            d = json.load(urllib.request.urlopen(req, timeout=60))
            if d["status"] != "REQUEST_SUCCEEDED": raise ValueError(d["message"])
            for r in d["Results"]["series"][0]["data"]:
                if r["period"] <= "M12" and r["value"].replace(".", "").isdigit(): months[int(r["year"]), int(r["period"][1:])] = float(r["value"])
    except Exception as e:
        if old: print("BLS not available, keeping saved price index:", e); return old
        raise
    out = {}
    for y in range(2002, max(YEARS) + 1):
        m = [months[k] for k in [(y - 1, n) for n in range(7, 13)] + [(y, n) for n in range(1, 7)] if k in months]
        if m: out[str(y)] = {"v": round(sum(m) / len(m), 3), "n": len(m)}
    return out
CPI = cpi()
for y in act_net: check(f"FY{y}: at least 3 months of price data", min(CPI.get(str(y), {}).get("n", 0), 3), 3, 0)

# ---------- 7. Capital ----------
cap = {k: {"plan": {}, "committed": {}, "spent": {}} for k in CAPITAL}
ptype = {t: k for k, v in CAPITAL.items() for t in v[0]}; aname = {t: k for k, v in CAPITAL.items() for t in v[1]}; cname = {t: k for k, v in CAPITAL.items() for t in v[2]}
total = {"plan": {}, "committed": {}, "spent": {}, "spent_ibo": {}}
fall = {}
for r in get("2cmn-uidm", select="pub_date,yr1_fy", group="pub_date,yr1_fy"):
    if len(r.get("pub_date", "")) == 8 and r["pub_date"][4:6] in ("09", "10", "11") and r["pub_date"] <= ARG.as_of:
        fall[fy(r["yr1_fy"])] = max(r["pub_date"], fall.get(fy(r["yr1_fy"]), ""))
latest_plan = max(fall)
for y, d in fall.items():
    for r in get("2cmn-uidm", select="projtype,sum(year1_amt) as v", where=f"pub_date='{d}'", group="projtype", order="projtype"):
        if not r.get("projtype"): continue
        k = ptype[r["projtype"].strip()]; v = num(r["v"]) / 1000
        cap[k]["plan"][y] = cap[k]["plan"].get(y, 0) + v; total["plan"][y] = total["plan"].get(y, 0) + v
# Open data files part of the October 2021 plan under the November 2020 plan. Use the printed totals by type for both years.
BYTYPE = {int(y): v for y, v in MANUAL["printed_by_type"].items() if y.isdigit()}
check("Capital plans 2021 and 2022: open data and print agree when added together ($M)", sum(total["plan"][y] for y in BYTYPE), sum(sum(v.values()) for v in BYTYPE.values()) / 1000, 1)
for y, d in BYTYPE.items():
    total["plan"][y] = sum(d.values()) / 1000
    for k in cap: cap[k]["plan"].pop(y, None)
    for t, v in d.items(): cap[ptype[t]]["plan"][y] = cap[ptype[t]]["plan"].get(y, 0) + v / 1000
# Citywide plan totals printed before open data begins. The fiscal year 2017 check below shows that the two sources join.
first_open = min(fall); PRINTED = {int(y): v for y, v in MANUAL["printed_plans"].items()}
check("Printed capital plans: every year up to the first open data plan", len(PRINTED), first_open - min(PRINTED), 0)
check("Printed capital plans: last year comes just before open data", max(PRINTED), first_open - 1, 0)
for y, v in PRINTED.items(): total["plan"][y] = v["plan"]
for y, w in MANUAL["authorized_check"].items():
    if int(y) in fall: check(f"FY{y} capital: plan detail equals printed authorized plan ($M)", total["plan"][int(y)], w, 1)
for y, t in MANUAL["capital_targets"].items():
    if int(y) in total["plan"]: check(f"FY{y} capital: printed target is below the authorized plan", 0 < t["target"] < total["plan"][int(y)], 1, 0)
for r in get("8u85-k342", order="fisc_yr,agy"):
    y, v = fy(r["fisc_yr"]), num(r["all_fnd"])
    if r["agy"] == "TOTAL": total["committed"][y] = v; continue
    k = aname[r["agy"].strip()]; cap[k]["committed"][y] = cap[k]["committed"].get(y, 0) + v
for y in total["committed"]: check(f"FY{y} capital: commitments by category add to total ($M)", sum(c["committed"].get(y, 0) for c in cap.values()), total["committed"][y], 20)
SPEND = json.loads((ROOT / "data/processed/capital_spending.json").read_text())["years"]
for y, d in SPEND.items():
    y = int(y)
    if y < 2011: continue                    # FY2010 is incomplete in Checkbook NYC
    for a, v in d["agencies"].items():
        a = a.upper()
        if a == "SCHOOL CONSTRUCTION AUTHORITY": continue   # the same money is listed under Education
        k = cname[a]; cap[k]["spent"][y] = cap[k]["spent"].get(y, 0) + v / 1e6; total["spent"][y] = total["spent"].get(y, 0) + v / 1e6
ibo = [r for r in get("hukm-snmq") if "total city" in (r.get("agency_capital_expenditures_by_purpose") or "").lower()][0]
total["spent_ibo"] = {y: num(ibo[f"fy_{y}"].replace(",", "")) / 1e6 for y in range(2002, 2021)}
for y in range(2011, 2021): check(f"FY{y} capital: contract payments within 10% of IBO total ($M)", total["spent"][y], total["spent_ibo"][y], total["spent_ibo"][y] * .10)
cap_budget = {}                              # the July release holds the adopted capital budget
for r in get("46m8-77gv", select="pub_date,yr1_fy,sum(year1_amt) as v", group="pub_date,yr1_fy", order="pub_date"):
    if r["pub_date"][4:6] in ("06", "07") and r["pub_date"] <= ARG.as_of: cap_budget[fy(r["yr1_fy"])] = num(r["v"]) / 1e6
for y, w in MANUAL["capital_budget_check"].items():
    if int(y) in cap_budget: check(f"FY{y} capital: adopted capital budget ($M)", cap_budget[int(y)], w, 1)
budget_lines = defaultdict(lambda: ["", [0.0] * 5])
for r in get("2cmn-uidm", where=f"pub_date='{fall[latest_plan]}'", order="projtype,budline,funding"):
    e = budget_lines[(ptype[r["projtype"].strip()], r["budline"])]; e[0] = tidy(r["budline_desc"])
    for n in range(5): e[1][n] += num(r.get(f"year{n+1}_amt"))
cap_lines = defaultdict(list)
for (k, b), (name, v) in budget_lines.items():
    if any(v): cap_lines[k].append([b, name, [round(x) for x in v]])
for k in cap_lines: cap_lines[k].sort(key=lambda r: -sum(r[2]))

# ---------- 8. Savings programs ----------
rows = [r for r in get("e64w-ctmw", where="init_type='SAV'", order="pub_date,record_id") if r["pub_date"] <= ARG.as_of]
summary = defaultdict(lambda: [0.0, 0.0])
for r in get("e64w-ctmw", select="pub_date,sum(fy1_amt) as a,sum(fy2_amt) as b", where="init_type in('CSP','PEG','SAVP')", group="pub_date"): summary[r["pub_date"]] = [num(r["a"]), num(r["b"])]
def program(d): return "Citywide Savings Program" if d < "20220101" else "Program to Eliminate the Gap" if d < "20240901" else "Savings Program"
SAVE_TYPES = {"reestimate": "Re-estimate (type not stated)", "re-estimate": "Re-estimate (type not stated)", "underspending": "Expense re-estimate", "underspending/ expense re-estimate": "Expense re-estimate",
  "expense re-estimate": "Expense re-estimate", "reimbursement re-estimate": "Revenue re-estimate", "reimbursement re-est": "Revenue re-estimate", "reimbursement/ revenue re-estimate": "Revenue re-estimate", "revenue re-estimate": "Revenue re-estimate",
  "efficiency": "Efficiency", "debt service": "Debt service", "service reduction": "Service reduction", "": "Not stated"}
def stype(r): return SAVE_TYPES.get((r.get("init_sav_type") or "").strip().lower(), (r.get("init_sav_type") or "").strip())
save, items = {}, defaultdict(list)
for r in rows:
    p = save.setdefault(r["pub_date"], {"id": r["pub_date"], "fy": fy(r["fiscal_year"]), "program": program(r["pub_date"]), "total": [0, 0], "rows": defaultdict(lambda: [0, 0]), "types": defaultdict(lambda: [0, 0]), "detail": True})
    v = [num(r.get("fy1_amt")), num(r.get("fy2_amt"))]; a = AGENCIES.get(fold(pad(r["agency_cd"])), tidy(r["agency_name"]))
    for n in (0, 1): p["total"][n] += v[n]; p["rows"][a][n] += v[n]; p["types"][stype(r)][n] += v[n]
    items[r["pub_date"]].append([a, r["init_nm"].strip(), (r.get("init_desc") or "").strip(), stype(r), round(v[0]), round(v[1])])
for d, p in save.items():
    for n in (0, 1): check(f"Savings plan {d}: initiatives equal summary, year {n+1}", p["total"][n], summary[d][n], 10)
for t in MANUAL["peg_tables"]:
    for n in (0, 1): check(f"{t['label']} PEG: agencies add to printed total, year {n+1}", sum(v[n] for v in t["rows"].values()), t["total"][n], 0)
    save[t["id"]] = {"id": t["id"], "fy": t["fy"], "program": "Program to Eliminate the Gap", "total": t["total"], "rows": t["rows"], "types": {}, "detail": False, "source": t["source"]}
savings = []
for d in sorted(save):
    p = save[d]; p["rows"] = sorted(([k, round(v[0]), round(v[1])] for k, v in p["rows"].items()), key=lambda r: r[1] + r[2]); p["types"] = sorted(([k, round(v[0]), round(v[1])] for k, v in p["types"].items()), key=lambda r: r[1] + r[2])
    p["total"] = [round(x) for x in p["total"]]; savings.append(p)

# ---------- 9. Stop here if anything failed ----------
bad = [c for c in LOG if not c["ok"]]
print(f"{len(LOG) - len(bad)} of {len(LOG)} checks passed")
if bad: raise SystemExit("Nothing was written.")

# ---------- 10. Write ----------
r0 = lambda v: [round(x) for x in v]
detail = defaultdict(lambda: {"units": {}})
for (a, u, o, c), v in sorted(line.items()):
    if any(round(x) for x in v): detail[a]["units"].setdefault(u, {"name": unit_name[a, u], "lines": []})["lines"].append([o, obj_name[o], c, r0(v)])
agencies = []
for a in sorted(set(detail) | set(actual)):
    if a not in AGENCIES:
        AGENCIES[a] = tidy(agency_name.get(a, a)); print(f"NOTE  new agency code {a}: add a name for {AGENCIES[a]} to scripts/names.py")
    tot, cats = [0.0] * N, defaultdict(lambda: [0.0] * N)
    for (aa, u, o, c), v in line.items():
        if aa == a:
            for i in range(N): tot[i] += v[i]; cats[c][i] += v[i]
    agencies.append({"code": a, "name": AGENCIES[a], "budget": r0(tot), "cats": {c: r0(v) for c, v in cats.items() if any(round(x) for x in v)}, "actual": {str(y): round(v) for y, v in sorted(actual[a].items())},
                     "fund": {k: r0(fund[a][k]) for k in "csfoi"} if a in fund else None})
stamp = max(max(d for d, _ in REL.values()), max(save), max(fall.values()))
core = {"built": dt.date.today().isoformat(), "latest_release": stamp, "years": YEARS, "status": [STATUS[y] for y in YEARS], "releases": {str(y): REL[y][0] for y in REL},
  "net": r0(net), "adjust": r0(adjust), "intra": r0(intra), "funding": {k: r0(ftot[k]) for k in "csfo"},
  "actual": {str(y): round(act_net[y]) for y in sorted(act_net)}, "audit_url": {y: AUDIT[y]["url"] for y in AUDIT if y.isdigit()}, "actual_basis": {str(y): how[y] for y in sorted(how)}, "cpi": CPI,
  "revenue": {str(y): round(rev[y]) for y in sorted(rev) if y in act_net}, "taxes": {str(y): round(taxes[y]) for y in sorted(rev) if y in act_net}, "revenue_basis": {str(y): rev_basis[y] for y in sorted(rev) if y in act_net},
  "groups": {k: {"label": v[0], "def": v[1]} for k, v in GROUPS.items()},
  "cats": [{"id": k, "group": v[0], "label": v[1], "what": v[2], "why": v[3], "src": v[4], "v": r0(cat_tot[k])} for k, v in CATEGORIES.items()],
  "agencies": agencies,
  "capital": {"total": {k: {str(y): round(v) for y, v in sorted(d.items())} for k, d in total.items()}, "targets": MANUAL["capital_targets"], "budget": {str(y): round(v) for y, v in sorted(cap_budget.items())}, "plan_dates": {str(y): d for y, d in sorted(fall.items())}, "latest_plan": latest_plan,
     "cats": [{"name": k, "plan": {str(y): round(v, 1) for y, v in sorted(c["plan"].items())}, "committed": {str(y): round(v) for y, v in sorted(c["committed"].items())}, "spent": {str(y): round(v, 1) for y, v in sorted(c["spent"].items())}} for k, c in cap.items()]},
  "savings": savings, "checks": len(LOG)}
old = json.loads((OUT / "core.json").read_text(encoding="utf8")) if (OUT / "core.json").exists() else {}
if {**old, "built": 0} == {**json.loads(json.dumps(core)), "built": 0}: core["built"] = old["built"]; print("No figure has changed since", old["built"])
written = set()
def write(name, o):
    p = OUT / name; p.parent.mkdir(parents=True, exist_ok=True); written.add(p)
    p.write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":")), encoding="utf8", newline="\n")
for a, d in detail.items(): write(f"agency/{a}.json", d)
for d, v in items.items(): write(f"savings/{d}.json", sorted(v, key=lambda r: r[4] + r[5]))
write("capital-lines.json", cap_lines); write("checks.json", LOG); write("core.json", core)
for p in OUT.rglob("*.json"):
    if p not in written: p.unlink()      # files from an earlier build that no longer apply
size = sum(f.stat().st_size for f in OUT.rglob("*.json"))
print(f"Wrote {OUT} ({size/1e6:.1f} MB; core.json {(OUT/'core.json').stat().st_size/1e3:.0f} KB)")
