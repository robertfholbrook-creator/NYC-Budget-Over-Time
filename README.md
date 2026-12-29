# NYC budget over time

A public web tool that shows how New York City's operating and capital budgets have changed since fiscal year 2002. A user can start with the citywide total, select an agency, and follow the money to a unit of appropriation and the items it pays for.

Built by Build Upstream Solutions.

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
| `DATA-SOURCES.md` | Sources, method and limits |

## License

The code is available under the MIT License. City data is published by the City of New York. This tool is an independent analysis and is not a City publication. Build Upstream Solutions prepared it with the assistance of an AI agent.
