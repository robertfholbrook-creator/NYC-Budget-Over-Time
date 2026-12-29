# Data sources and method

All figures come from public sources. Dataset codes open at `https://data.cityofnewyork.us/d/<code>`. The City's fiscal year runs from July 1 to June 30 and is named for the year in which it ends. OMB is the New York City Mayor's Office of Management and Budget.

## Sources

| Figure | Source | Years |
| --- | --- | --- |
| Operating budget by line | OMB Expense Budget, `mwzb-yiwb` | 2016 onward |
| Funding by agency | OMB, `39g5-gbp3` | 2016 onward |
| Operating spending | OMB, `7yay-m4ae`, `x5tk-fa54`, `qbvv-9nzz` | 2002 onward |
| Audited spending and fund balance | City Comptroller, Annual Comprehensive Financial Reports | 2022 onward |
| Planned capital commitments | OMB, `2cmn-uidm`, autumn release | 2017 onward |
| Planned capital commitments, citywide total only | OMB, printed autumn [Capital Commitment Plans](https://www.nyc.gov/content/omb/pages/fiscal-year-archives), Volume 1 | 2004 to 2016 |
| Actual capital commitments | OMB, `8u85-k342` | 2002 onward |
| Capital payments | Independent Budget Office, `hukm-snmq`, through 2010; Checkbook NYC from 2011 | 2002 onward |
| Savings programs | OMB, `e64w-ctmw`, rows marked `SAV` | February 2018 onward |
| PEG programs | OMB PEG reports of January 2010, February 2011, February 2012 and January 2013 | 2010 to 2013 |
| Mayors in office | [City Green Book](https://www.nyc.gov/site/dcas/about/green-book-mayors-of-the-city-of-new-york.page); Charter section 4 for the January 1 start | 2002 onward |
| Consumer prices | U.S. Bureau of Labor Statistics, series CUURS12ASA0 | 2002 onward |

## Totals

**Budgets.** OMB's June release for a fiscal year is the adopted budget. The same release carries the adopted budget for the year before, which supplies fiscal year 2016. Lines that carry an intra-city purchase code are payments from one agency to another, and citywide totals exclude them. The fiscal year 2027 total includes a $400 million reduction for prior-year payables, which appears in OMB's financial plan but not in the line detail.

**Actual spending.** The total through fiscal year 2017 is OMB's published citywide figure. Fiscal year 2021 is gross spending less payments between agencies. For 2018 to 2020 and from 2022 to 2025, no net total was found. Spending is therefore City revenue less the change in the General Fund balance. The change was a $5 million surplus each year through 2021. From 2022 it comes from the audited reports, because the City also moved money into and out of reserves. In fiscal year 2022, for example, the balance rose by $1,304 million.

The method matches OMB's published total within $1 million in every year from 2002 to 2017. The audited totals for 2022 to 2025 are 0.3 to 0.5 percent lower. The fiscal year 2026 total is the audited figure until OMB publishes its own.

**Revenue chart.** Total and tax revenue are OMB's revenue actuals (`qbvv-9nzz`). Fiscal year 2026 comes from the audited report until OMB publishes its own. Audited revenue is spending plus the change in the General Fund balance, and audited tax revenue is Total Taxes in the ten-year revenue table. The two sources agree on tax revenue within $1 million for 2022 to 2025. For 2018 to 2020 and from 2022 to 2025, spending is calculated from revenue, so the two are not independent. Charter section 258 requires a budget that shows no deficit under accounting rules.

**Agency figures.** Agency budgets and actuals include payments from other agencies, so they add to more than the citywide total.

**Mayors and events on the main chart.** Terms begin on January 1, halfway through a fiscal year, so each background band changes in the middle of a bar. Add a new mayor to `MAYORS` in `docs/app.js`. Event lines sit at a date from the cited source:

- September 11, 2001.
- December 2008, when the City Council rescinded a property tax cut.
- March 2020, when City schools moved to remote learning.
- July 2023, the start of the first adopted budget with labeled asylum seeker costs.

**Inflation.** The main chart scales spending to the dollars of the latest fiscal year with at least three months of price data. The formula is the original amount times the index for that year, divided by the index for the original year. In fiscal year 2027 dollars, spending in 2002 was $80.0 billion, and the City paid $41.6 billion at the time. The chart shows both amounts in one bar. The revenue chart uses the same formula. The capital chart draws both amounts: solid lines are adjusted, dotted lines are actual dollars, and the City's targets are adjusted. The base year average changes as months are added, so scaled values shift slightly until the fiscal year ends. A budget for a later year is shown unadjusted until three months of prices are published.

**Capital budget.** The adopted capital budget is the sum of `year1_amt` in OMB's [Capital Budget](https://data.cityofnewyork.us/d/46m8-77gv), July release. The fiscal year 2027 total is $29,101 million.

## Cost groups

No City dataset identifies legally required costs. The rules in `scripts/classify.py` follow [State Comptroller Report 8-2024](https://www.osc.ny.gov/files/reports/osdc/pdf/report-8-2024.pdf).

- **Required** follows the report's nondiscretionary list: pensions, fringe benefits, Medicaid, debt service, public assistance and centrally administered required payments.
- **Partly controllable** follows the report's quasi-controllable list: certain special education costs, charter schools, pupil transportation, single adult shelter, CityFHEPS, asylum seeker costs and overtime. This tool adds salaries, family shelter, foster care, contract schools and special education pre-K contracts. Each addition is labeled on the page with its reason.
- **More flexible** is everything else. Some of these services are still required by law, and leases and signed contracts bind the City until they end.

Asylum seeker and voucher costs are identified from words in OMB's budget code names. Costs without those words are counted elsewhere. The report puts nondiscretionary costs at 38 percent of spending in fiscal year 2022. The required group is 36 percent of that year's adopted budget.

## Capital

The three measures differ by definition and are not steps in a single year's work. A plan amount is an authorization. OMB defines commitments as awarded contracts registered with the City Comptroller, with an exception for certain projects performed jointly with the State. Payments often fall on contracts signed in earlier years.

Checkbook NYC lists School Construction Authority payments twice, and this tool counts them once. From 2012 to 2020, Checkbook payments run up to 9 percent below the Independent Budget Office series. Checkbook's capital category covers contracts and leaves out City staff time charged to projects. That may explain the difference, but it has not been proven.

## Limits

- Budget codes and names change between years. A line that shows zero may have moved.
- Savings plans are not added together, because some entries reverse earlier savings.
- No comparable savings data was found for 2013 to 2018.
- Open data files $2,038.7 million of the October 2021 capital plan under the November 2020 plan. The printed plans show the correct totals, by project type, and this tool uses them for fiscal years 2021 and 2022. The two years agree with open data when added together.
- Capital targets come from the printed plan for each year. A new year has no target until it is added by hand.
- The citywide plan line begins in 2004. No autumn plan for 2002 or 2003 was found online. Plans by project type begin in 2017.
- Charter deadlines were checked through [BetaNYC's open copy of the Charter](https://github.com/BetaNYC/nyc-charter-laws-rules), which is not the official text.
