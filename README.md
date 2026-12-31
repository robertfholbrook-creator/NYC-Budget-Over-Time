# NYC budget over time

A public web tool that shows how New York City's operating and capital budgets have changed since fiscal year 2002. A user can start with the citywide total, select an agency, and follow the money to a unit of appropriation and the items it pays for.

Built by Build Upstream Solutions.

<!-- yearly-changes:start (written by scripts/update_readme.py) -->
## The yearly changes behind the top line

The page leads with average yearly growth after inflation. A comparison of 2002 with 2026 alone would show a 61 percent increase, but it would hide the changes in between. The table shows all 24 yearly changes behind the 2 percent figure.

Operating spending rose in 20 of the 24 years and fell in four: 2006, 2009, 2012 and 2023. Revenue follows nearly the same path, because the City must balance its budget. Capital commitments also grew by about 2 percent a year on average, but they vary widely.

| Fiscal year | Spending at the time | Spending in 2027 dollars | Spending change | Revenue change | Capital commitments change |
|---|---:|---:|---:|---:|---:|
| 2002 | $41.6B | $80.0B | – | – | – |
| 2003 | $45.2B | $84.4B | +5.5% | +5.5% | −9.3% |
| 2004 | $47.7B | $86.4B | +2.3% | +2.3% | −16.0% |
| 2005 | $53.6B | $93.6B | +8.4% | +8.4% | +48.9% |
| 2006 | $54.7B | $91.8B | −1.9% | −1.9% | −15.7% |
| 2007 | $59.8B | $97.3B | +6.0% | +6.0% | +50.1% |
| 2008 | $62.6B | $98.5B | +1.2% | +1.2% | +7.4% |
| 2009 | $60.8B | $93.5B | −5.1% | −5.1% | −20.4% |
| 2010 | $63.4B | $96.5B | +3.1% | +3.1% | +18.9% |
| 2011 | $65.9B | $98.4B | +2.0% | +2.0% | −43.7% |
| 2012 | $67.5B | $98.1B | −0.3% | −0.3% | +5.2% |
| 2013 | $71.6B | $102.2B | +4.2% | +4.2% | +10.3% |
| 2014 | $73.4B | $103.2B | +1.0% | +1.0% | −8.8% |
| 2015 | $78.6B | $110.0B | +6.5% | +6.5% | +24.8% |
| 2016 | $80.5B | $112.1B | +1.9% | +1.9% | −9.2% |
| 2017 | $84.1B | $115.0B | +2.6% | +2.6% | +26.2% |
| 2018 | $88.6B | $119.0B | +3.5% | +3.5% | +8.2% |
| 2019 | $92.4B | $122.0B | +2.5% | +2.5% | +3.5% |
| 2020 | $95.0B | $123.3B | +1.0% | +1.0% | −37.1% |
| 2021 | $99.7B | $126.7B | +2.8% | +2.8% | +22.1% |
| 2022 | $106.4B | $128.7B | +1.5% | +2.8% | +20.5% |
| 2023 | $108.5B | $124.7B | −3.1% | −4.2% | +23.0% |
| 2024 | $113.3B | $125.9B | +1.0% | +0.8% | +3.3% |
| 2025 | $118.1B | $126.3B | +0.3% | +0.4% | +2.1% |
| 2026 | $124.8B | $128.7B | +1.9% | +1.1% | +5.1% |
| **Average a year** | | | **+2.0%** | **+2.0%** | **+2.4%** |

Changes are after inflation. Figures were last updated on December 29, 2026. The monthly refresh rewrites this section when new data are published.

Each year's spending is converted to fiscal year 2027 dollars with the Consumer Price Index for the New York area. The average is the constant yearly rate that leads from the 2002 amount to the 2026 amount.

- For 2018 to 2020 and 2022 to 2025, spending is calculated from revenue, so the two columns are not independent in those years.
- The 2026 amount comes from the City Comptroller's audited report. With audited figures for both years, the 2026 change is +2.3%.
<!-- yearly-changes:end -->

## What the tool shows

- **Operating budget.** Actual spending from fiscal year 2002, adopted budgets from 2016, scaled to the latest year's dollars with the original amounts shown.
- **Cost groups.** Each budget line is placed in one of three groups: required, partly controllable or more flexible. The tool gives the reason and source for each cost.
- **Capital budget.** Planned commitments, registered contracts and payments, shown separately, by type of project.
- **Shocks and savings.** Four periods that changed the budget, and City savings programs for 2010 to 2013 and from February 2018.
- **Budget calendar.** The City Charter deadlines, with the next one marked.

## How it stays current

A GitHub Action checks for new City releases on the 20th of each month. It rebuilds the data files and compares totals across sources. If a total falls outside its tolerance, the job fails, GitHub notifies the repository owner, and the published figures stay as they were. No keys or passwords are needed.

Three inputs come from printed reports and are kept in `scripts/manual.json`. Add them when the reports are published:

| Input | Report | Usual timing |
| --- | --- | --- |
| Capital commitment target | Capital Commitment Plan | September or October |
| Change in General Fund balance, audited spending and audited tax revenue | City Comptroller, Annual Comprehensive Financial Report | October or November |
| Printed net total of the adopted budget (optional check) | OMB, adopted budget | June or July |

## Run it locally

Python 3.12 or later is required. There are no other dependencies.

```
python scripts/build_data.py
python -m http.server 8123 --directory docs
```

Use `--cache` to reuse earlier downloads. Use `--as-of 20260301 --out test` to see how the tool would have looked on an earlier date.

## What is in this repository

| Path | Contents |
| --- | --- |
| `docs/` | The published page and its data files |
| `docs/data/checks.json` | The result of every check in the latest build |
| `scripts/build_data.py` | Downloads, checks and writes the data |
| `scripts/classify.py` | The rules and sources for the cost groups |
| `scripts/names.py` | Readable names for City codes, and the capital project types |
| `scripts/fetch_checkbook.py` | Capital payments from Checkbook NYC |
| `scripts/update_readme.py` | Writes the yearly change table in this file |
| `DATA-SOURCES.md` | Sources, method and limits |

## License

The code is available under the MIT License. City data is published by the City of New York. This tool is an independent analysis and is not a City publication. Build Upstream Solutions prepared it with the assistance of an AI agent.
