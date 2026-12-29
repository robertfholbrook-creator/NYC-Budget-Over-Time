"""Cost groups for the operating budget.

Every adopted budget line gets exactly one category, and every category belongs to
one of three groups. The first rule that matches a line wins. No City dataset marks
a line as legally required, so these rules are the tool's own reading of the sources
named in CATEGORIES. DATA-SOURCES.md explains them in full.
"""
OSC = ["State Comptroller, Report 8-2024",
       "https://www.osc.ny.gov/files/reports/osdc/pdf/report-8-2024.pdf"]
BUS = ["City Comptroller, Routing Our Children's Futures",
       "https://comptroller.nyc.gov/reports/routing-our-childrens-futures"]
C27 = ["City Comptroller, FY2027 adopted budget comments",
       "https://comptroller.nyc.gov/reports/comments-on-new-york-citys-fiscal-year-2027-adopted-budget"]

# id: (group, label, what it covers, basis, sources)
CATEGORIES = {
 "pension": ("req", "Pensions", "City payments to the five pension systems and related retirement funds.",
   "The State Comptroller lists pensions as nondiscretionary.", [OSC]),
 "fringe": ("req", "Health insurance and other benefits",
   "Health insurance, Social Security, union welfare funds and workers' compensation.",
   "The State Comptroller lists fringe benefits as nondiscretionary.", [OSC]),
 "debt": ("req", "Debt service",
   "Interest and principal on City borrowing, including State building aid that goes to Transitional Finance Authority debt.",
   "The State Comptroller lists debt service as nondiscretionary. The City Comptroller explains how building aid pays authority debt.", [OSC, C27]),
 "medicaid": ("req", "Medicaid", "The City's share of Medicaid, paid through the Department of Social Services.",
   "The State Comptroller lists Medicaid as nondiscretionary.", [OSC]),
 "cash": ("req", "Cash assistance", "Income support grants to eligible households.",
   "The State Comptroller lists public assistance as nondiscretionary.", [OSC]),
 "central": ("req", "Transit, legal claims and other required payments",
   "Payments to the Metropolitan Transportation Authority, judgments and claims, indigent defense, and water and sewer charges.",
   "The State Comptroller lists these centrally administered payments as legally or contractually required.", [OSC]),
 "salary": ("part", "Salaries and wages",
   "Regular pay, longevity, differentials and the reserve for labor settlements.",
   "Added by this tool. Union contracts set pay, and State law keeps an expired contract's terms in force until a new one is signed. The City still decides how many people to employ. The State Comptroller treats salaries as controllable.",
   [["Civil Service Law section 209-a", "https://newyork.public.law/laws/n.y._civil_service_law_section_209-a"], OSC]),
 "overtime": ("part", "Overtime", "Overtime for uniformed and civilian employees.",
   "The State Comptroller lists overtime as quasi-controllable.", [OSC]),
 "busing": ("part", "Student busing", "School bus contracts and other pupil transportation.",
   "The City cannot stop this service. Federal and State law require transportation for 62,000 students with disabilities, and federal law requires it for 14,000 students without permanent housing. The City can change routes, contracts and prices. The State Comptroller lists busing contracts as quasi-controllable.",
   [BUS, OSC]),
 "charter": ("part", "Charter school payments", "Per-student payments to charter schools, and related costs.",
   "State law requires the City to pay charter schools for each enrolled student. The State Comptroller lists these payments as quasi-controllable.",
   [["Education Law section 2856", "https://newyork.public.law/laws/n.y._education_law_section_2856"], OSC]),
 "speced": ("part", "Special education placements and cases",
   "Contract schools, special education pre-K contracts and due process cases.",
   "The State Comptroller lists legal and related special education costs as quasi-controllable. This tool adds contract school and pre-K contract payments.", [OSC]),
 "shelter": ("part", "Homeless shelter", "Shelter and intake contracts for single adults, adult families and families with children.",
   "Court orders and settlements require the City to provide shelter. The State Comptroller lists single adult shelter as quasi-controllable. This tool adds family shelter.",
   [OSC, ["Callahan v. Carey, City letter to the court", "https://www.nyc.gov/assets/home/downloads/pdf/press-releases/2023/city-application-to-justice-kaplan-callahan-v-carey-5-23-23.pdf"],
    ["McCain v. Koch, case summary", "https://clearinghouse.net/case/11073/"]]),
 "voucher": ("part", "Rental assistance vouchers",
   "CityFHEPS and earlier City voucher programs such as LINC.",
   "The State Comptroller lists CityFHEPS as quasi-controllable.", [OSC]),
 "asylum": ("part", "Services for asylum seekers", "Budget lines that OMB labels as asylum seeker costs, in any agency.",
   "The State Comptroller lists these services as quasi-controllable. Costs that OMB did not label are counted elsewhere.", [OSC]),
 "foster": ("part", "Foster care and adoption payments", "Payments for children in foster care and adoption subsidies.",
   "Added by this tool. State law sets payment standards for foster care. The State Comptroller treats these costs as controllable.",
   [["Social Services Law section 398-a", "https://newyork.public.law/laws/n.y._social_services_law_section_398-a"], OSC]),
 "contract": ("flex", "Other contracts", "Contracts with outside providers, from child care to waste disposal and technology.",
   "A signed contract binds the City until it ends. The City decides what to renew, rebid or reduce.", [OSC]),
 "space": ("flex", "Rent, heat, light and power", "Leases, utilities and fuel for City buildings and vehicles.",
   "The State Comptroller counts energy and leases as controllable. Leases bind the City until they end.", [OSC]),
 "supply": ("flex", "Supplies, equipment and services", "Materials, equipment and general agency costs.",
   "The State Comptroller counts these as controllable.", [OSC]),
 "grant": ("flex", "Payments to other organizations",
   "Support for Health + Hospitals, libraries, the Housing Authority and cultural institutions, and other social service payments.",
   "Not on either State Comptroller list. Some of these payments follow State or federal rules.", [OSC]),
 "reserve": ("flex", "Reserves and other central costs", "The general reserve and other citywide items in the Miscellaneous budget.",
   "Set by the City each year. The Charter requires a general reserve.", [OSC]),
}
GROUPS = {
 "req": ("Required", "Law, a court order or a contract sets the cost. The City has little or no power to change it alone in the short run. This group follows the State Comptroller's list of nondiscretionary costs."),
 "part": ("Partly controllable", "The City must provide the service or honor the contract. It can influence the price, the volume or the way the service is run. Most of this group follows the State Comptroller's list of quasi-controllable costs."),
 "flex": ("More flexible", "Everything else. The City has more say over the amount, although law still requires some of these services."),
}

PENSION = {"070", "071", "072", "075", "076", "077", "079", "080", "082", "083", "084", "094"}
MTA_AND_CLAIMS = {"700", "702", "713", "719", "736", "763", "767", "776", "465"}
ENERGY_RENT = {"414", "41D", "423", "42C", "106", "109"}

def classify(agency, unit, cls, obj, tag):
    """Return the category id for one budget line. Codes are padded to three characters."""
    if agency in ("99C", "99D", "99P", "99S"): return "reserve"      # citywide placeholders in preliminary and executive plans
    if tag == "A": return "asylum"
    if agency == "095" or (cls == "06" and obj in PENSION): return "pension"
    if cls == "06": return "fringe"
    if agency == "099" or cls == "80" or (agency == "098" and obj == "497"): return "debt"
    if obj == "518" or (agency == "069" and unit == "104"): return "medicaid"
    if agency == "069" and obj in ("514", "516"): return "cash"
    if (agency, unit) in (("098", "005"), ("128", "005")): return "central"
    if agency == "098" and obj in MTA_AND_CLAIMS: return "central"
    if obj in ("047", "048"): return "overtime"
    if cls in ("01", "02", "03", "04", "05"): return "salary"
    if obj == "669" or (agency == "040" and unit == "438"): return "busing"
    if obj == "672" or (agency == "040" and unit == "406"): return "charter"
    if agency == "040" and unit in ("470", "472", "476"): return "speced"
    if agency == "071" and obj in ("650", "659") and unit != "202": return "shelter"
    if tag == "V": return "voucher"
    if obj in ("504", "505", "642"): return "foster"
    if obj in ENERGY_RENT: return "space"
    if agency == "098": return "reserve"
    if cls == "60": return "contract"
    if cls in ("50", "70"): return "grant"
    return "supply"
