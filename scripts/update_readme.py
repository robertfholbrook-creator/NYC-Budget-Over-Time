#!/usr/bin/env python3
"""Rewrite the yearly change section of README.md from docs/data/core.json.

Usage: python scripts/update_readme.py
The monthly refresh runs this after build_data.py. Only the text between the
two "yearly-changes" markers is replaced. The rates match the page's top line.
"""
import datetime as dt, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
START, END = "<!-- yearly-changes:start (written by scripts/update_readme.py) -->", "<!-- yearly-changes:end -->"
WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]

def listed(a): return str(a[0]) if len(a) == 1 else ", ".join(map(str, a[:-1])) + f" and {a[-1]}"
def word(n): return WORDS[n] if n < len(WORDS) else str(n)
def sign(x): return ("+" if round(x, 1) > 0 else "\u2212" if round(x, 1) < 0 else "") + f"{abs(x):.1f}%"
def spans(ys):
    out = []
    for y in ys:
        if out and out[-1][1] == y - 1: out[-1][1] = y
        else: out.append([y, y])
    return listed([f"{a} to {b}" if b > a else a for a, b in out])

def section(D, audited):
    ints = lambda d: {int(k): v for k, v in d.items()}
    cpi, spend, rev, cap, basis = ints(D["cpi"]), ints(D["actual"]), ints(D["revenue"]), ints(D["capital"]["total"]["committed"]), ints(D["actual_basis"])
    base, first, last = max(y for y, c in cpi.items() if c["n"] >= 3), 2002, max(spend)
    real = lambda s, y: s[y] * cpi[base]["v"] / cpi[min(y, base)]["v"]
    change = lambda s, y: (real(s, y) / real(s, y - 1) - 1) * 100 if y in s and y - 1 in s else None
    def average(s):
        z = max(y for y in s if y <= last)
        return ((real(s, z) / real(s, first)) ** (1 / (z - first)) - 1) * 100
    years = range(first, last + 1); steps = years[1:]
    if [y for y in years if y not in spend or y not in rev]: raise SystemExit("README: a year of spending or revenue is missing")
    fell = [y for y in steps if change(spend, y) < 0]; rs, rr, rc = average(spend), average(rev), average(cap)
    total = (real(spend, last) / real(spend, first) - 1) * 100
    cell = lambda x: "\u2013" if x is None else sign(x)
    rows = "\n".join(f"| {y} | ${spend[y]/1e6:.1f}B | ${real(spend, y)/1e6:.1f}B | {cell(change(spend, y))} | {cell(change(rev, y))} | {cell(change(cap, y))} |" for y in years)
    path = " Revenue follows nearly the same path, because the City must balance its budget." if abs(rs - rr) < .25 else ""
    also = "also " if round(rc) == round(rs) else ""
    derived = [y for y in years if basis[y].startswith("OMB revenue")]
    notes = [f"For {spans(derived)}, spending is calculated from revenue, so the two columns are not independent in those years."] if derived else []
    if basis[last].startswith("City Comptroller"):
        a, b = (audited.get(str(y), {}).get("spending") for y in (last - 1, last))
        same = f" With audited figures for both years, the {last} change is {sign((b / a * cpi[min(last - 1, base)]['v'] / cpi[min(last, base)]['v'] - 1) * 100)}." if a and b else ""
        notes.append(f"The {last} amount comes from the City Comptroller's audited report.{same}")
    built = dt.date.fromisoformat(D["built"])
    return f"""## The yearly changes behind the top line

The page leads with average yearly growth after inflation. A comparison of {first} with {last} alone would show a {total:.0f} percent increase, but it would hide the changes in between. The table shows all {len(steps)} yearly changes behind the {rs:.0f} percent figure.

Operating spending rose in {len(steps) - len(fell)} of the {len(steps)} years and fell in {word(len(fell))}: {listed(fell)}.{path} Capital commitments {also}grew by about {rc:.0f} percent a year on average, but they vary widely.

| Fiscal year | Spending at the time | Spending in {base} dollars | Spending change | Revenue change | Capital commitments change |
|---|---:|---:|---:|---:|---:|
{rows}
| **Average a year** | | | **{sign(rs)}** | **{sign(rr)}** | **{sign(rc)}** |

Changes are after inflation. Figures were last updated on {built:%B} {built.day}, {built.year}. The monthly refresh rewrites this section when new data are published.

Each year's spending is converted to fiscal year {base} dollars with the Consumer Price Index for the New York area. The average is the constant yearly rate that leads from the {first} amount to the {last} amount.

""" + "\n".join(f"- {n}" for n in notes)

def main(core=ROOT / "docs/data/core.json", readme=ROOT / "README.md"):
    D = json.loads(Path(core).read_text(encoding="utf8")); audited = json.loads((ROOT / "scripts/manual.json").read_text(encoding="utf8"))["audited"]
    text = Path(readme).read_text(encoding="utf8")
    if text.count(START) != 1 or text.count(END) != 1: raise SystemExit("README: the yearly-changes markers are missing")
    head, rest = text.split(START); tail = rest.split(END)[1]
    Path(readme).write_text(f"{head}{START}\n{section(D, audited)}\n{END}{tail}", encoding="utf8", newline="\n")
    print("README yearly changes written")

if __name__ == "__main__": main(*sys.argv[1:])
