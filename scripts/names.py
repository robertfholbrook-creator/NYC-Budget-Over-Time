"""Readable names for agencies, units and object codes. Official codes are always kept."""
import re

AGENCIES = {
 "002":"Mayoralty","003":"Board of Elections","004":"Campaign Finance Board","006":"Civic Engagement Commission","008":"Office of the Actuary",
 "010":"Manhattan Borough President","011":"Bronx Borough President","012":"Brooklyn Borough President","013":"Queens Borough President","014":"Staten Island Borough President",
 "015":"Office of the Comptroller","017":"Emergency Management","021":"Office of Administrative Tax Appeals","025":"Law Department","030":"City Planning","032":"Department of Investigation",
 "035":"New York Research Libraries","037":"New York Public Library","038":"Brooklyn Public Library","039":"Queens Public Library","040":"Department of Education","042":"City University of New York",
 "054":"Civilian Complaint Review Board","056":"Police Department","057":"Fire Department","058":"Office of Community Safety","063":"Veterans' Services","068":"Administration for Children's Services",
 "069":"Department of Social Services","071":"Department of Homeless Services","072":"Department of Correction","073":"Board of Correction","094":"Department of Employment (closed)","095":"Pension contributions",
 "098":"Miscellaneous (citywide costs)","099":"Debt service","99C":"Citywide savings not yet assigned","99P":"Energy cost adjustment","99S":"Lease cost adjustment","99D":"Prior-year payables adjustment","100":"Municipal Assistance Corporation debt service","101":"Public Advocate","102":"City Council","103":"City Clerk","125":"Department for the Aging",
 "126":"Department of Cultural Affairs","127":"Financial Information Services Agency","128":"Office of Criminal Justice","130":"Department of Juvenile Justice (merged)","131":"Office of Payroll Administration",
 "132":"Independent Budget Office","133":"Equal Employment Practices Commission","134":"Civil Service Commission","136":"Landmarks Preservation Commission","138":"Districting Commission","156":"Taxi and Limousine Commission",
 "213":"Office of Racial Equity","215":"Commission on Racial Equity","226":"Commission on Human Rights","260":"Youth and Community Development","312":"Conflicts of Interest Board","313":"Office of Collective Bargaining",
 "499":"Community boards","781":"Department of Probation","801":"Small Business Services","806":"Housing Preservation and Development","810":"Department of Buildings","816":"Health and Mental Hygiene",
 "817":"Department of Mental Health (merged)","819":"Health + Hospitals","820":"Administrative Trials and Hearings","826":"Environmental Protection","827":"Department of Sanitation","829":"Business Integrity Commission",
 "836":"Department of Finance","841":"Department of Transportation","846":"Parks and Recreation","850":"Design and Construction","856":"Citywide Administrative Services","858":"Technology and Innovation",
 "860":"Records and Information Services","866":"Consumer and Worker Protection","901":"Manhattan District Attorney","902":"Bronx District Attorney","903":"Brooklyn District Attorney","904":"Queens District Attorney",
 "905":"Staten Island District Attorney","906":"Special Narcotics Prosecutor","941":"Manhattan Public Administrator","942":"Bronx Public Administrator","943":"Brooklyn Public Administrator",
 "944":"Queens Public Administrator","945":"Staten Island Public Administrator"}
# Accounting rows that belong to no agency
ADJUSTMENTS = {"989","991","992","995","996","998","ICA","PDA","TCW"}

OBJECTS = {
 "001":"Full-time civilian salaries","004":"Full-time uniformed salaries","005":"Full-time teacher and school staff salaries","022":"Seasonal staff","031":"Hourly and per-session staff","035":"School custodial allowances",
 "041":"Assignment differentials","042":"Longevity pay","043":"Shift differentials","045":"Holiday pay","046":"Terminal leave","047":"Overtime, civilian","048":"Overtime, uniformed","055":"Reserve for labor settlements","091":"Paraprofessional per-session pay",
 "062":"Employee health insurance","064":"Uniform allowances","065":"Social Security contributions","066":"Unemployment insurance","067":"Union welfare funds","070":"Actuarial pension costs","072":"NYCERS pension contributions","076":"Cultural institution pensions",
 "077":"Teachers' pension fund no. 2","079":"Teachers' pension contributions","080":"College staff retirement fund (TIAA)","081":"Annuity contributions","082":"Police pension contributions","083":"Fire pension contributions","084":"Board of Education pension contributions",
 "085":"Workers' compensation","086":"Workers' compensation, other","094":"Pension accrual adjustment","100":"Supplies and materials","105":"Vehicle supplies","106":"Motor vehicle fuel","109":"Fuel oil","110":"Food","199":"Data processing supplies",
 "300":"Equipment","337":"Books","338":"Library books","400":"Contractual services, general","402":"Telephone and communications","414":"Rent for land and buildings","423":"Heat, light and power","465":"Required county expenses","496":"Allowances to participants","497":"State building aid for debt",
 "499":"Other expenses","504":"Foster care payments","505":"Adoption subsidies","509":"Rental assistance and other non-grant payments","510":"Homeless family services","514":"Cash assistance, families","516":"Cash assistance, safety net","518":"Medicaid payments",
 "600":"Contractual services","608":"Maintenance and repair","613":"Data processing equipment and software","618":"Financing costs","619":"Security services","620":"Waste disposal","622":"Temporary services","640":"Social services","641":"Protective services for adults",
 "642":"Foster care agencies","643":"Child welfare services","647":"Home care services","648":"Homemaking services","649":"Housing support payments","650":"Homeless family services","651":"HIV/AIDS services","652":"Child care","653":"Head Start","655":"Mental health services","657":"Hospital contracts",
 "659":"Homeless individual services","660":"Economic development","662":"Employment services","665":"Legal Aid Society","667":"Cultural institutions","669":"Student transportation","670":"Contract schools","671":"Education and training","672":"Charter school payments","676":"Infrastructure maintenance and operation",
 "678":"Community service providers","681":"Accounting and auditing","682":"Legal services","683":"Engineering and architecture","684":"Computer services","685":"Direct education services","686":"Other professional services","689":"Curriculum and staff development","695":"Youth programs",
 "700":"Transit fare and paratransit payments","701":"Taxes and licenses","702":"Staten Island Railway","703":"CUNY senior college advance","713":"MTA payroll tax","714":"Payments to Health + Hospitals","715":"Cultural institutions","716":"Libraries","719":"Judgments and claims",
 "724":"Youth employment wages","736":"Water and sewer charges","737":"Due process cases","758":"Federal rental vouchers","763":"MTA station maintenance","767":"Transit operating assistance","770":"Housing Authority","772":"Student transit fares","776":"MTA Bus Company","782":"General reserve and contingency",
 "793":"Fashion Institute of Technology","810":"Interest on bonds","850":"Principal on bonds","870":"Component unit debt",
 "107":"Medical, surgical and laboratory supplies","307":"Medical, surgical and laboratory equipment","470":"Payments to the State Division of Youth","778":"Payments to private bus companies","762":"Subsidies to private bus companies","332":"Data processing equipment","412":"Equipment rental","704":"Surety bonds and insurance premiums",
 "053":"Staff costs not yet scheduled","009":"Staff costs held in a general code","999":"Other costs held in a general code","099":"Gross salary and fringe holding code","543":"Special education instruction in foster care","53B":"Mental health services, Health + Hospitals","532":"Mental health services, Health + Hospitals","493":"Financial aid for college students",
 "494":"Payments for students at community colleges outside the City","451":"Local travel, general","452":"Local travel, special","453":"Overnight travel, general","454":"Overnight travel, special","730":"Tuition for foster children outside the City","058":"Preparation period pay","519":"Children's voluntary agency Medicaid","089":"Other fringe benefits",
 "718":"Payments to special schools for children with disabilities","607":"Motor vehicle maintenance and repair","40G":"Motor vehicle maintenance and repair, City agency","132":"Commissary expenses","314":"Office furniture","773":"Reduced fares for students on private buses","760":"Reduced fares for older adults","725":"Job training fringe benefits","049":"Back pay for prior years",
 "571":"Payments to patients, inmates and discharged persons","431":"Equipment leases","432":"Data processing equipment leases","880":"Payments to the Dormitory Authority","040":"Education and license differentials","51F":"Safety net assistance","51D":"Assistance to families with children","796":"Payments for the State Deputy Comptroller","797":"Sales tax revenue for the Financial Control Board",
 "791":"Tuition to other school districts","433":"Software subscription agreements","731":"Health services outside the City","417":"Advertising","075":"Supplemental pension funds","021":"Part-time staff","830":"Interest on notes","055":"Reserve for labor settlements","733":"Miscellaneous awards",
 "40X":"Services from other City agencies","40B":"Telephone, City agency","41D":"Rent, City agency","42C":"Heat, light and power, City agency"}

ACR = {"OTPS","PS","CUNY","FIT","NYC","MTA","SI","EMS","HIV","AIDS","IT","OMB","HHC","NYCHA","CD","TFA","ADA","CB","MWBE","STD","WIC","DNA","SRO","NYPL","BQE","NCF","EDP","ECTP","DPR","DOITT","DOE","NYPD","FDNY","DHS","HRA","ACS","HRP","PLP"}
FIX = [(r"\bAQUISITION\b","ACQUISITION"),(r"\bP\.S\.?$","STAFF COSTS"),(r"\bINCL\.","INCLUDING"),(r"\bEQUIPMENT\. ON\b","EQUIPMENT ON"),(r"\bWATER SHEDS\b","WATERSHEDS"),(r"\bREHAB\b","REHABILITATION"),(r"\bUNIVERSAL PRE-K\b","UNIVERSAL PRE-K"),(r"\bINSTR\b","INSTRUCTION"),(r"\bINST\b","INSTRUCTION"),(r"\bSCHL?\b","SCHOOL"),(r"\bPMTS?\b","PAYMENTS"),(r"\bPMNTS\b","PAYMENTS"),(r"\bGE\b","GENERAL EDUCATION"),(r"\bCW\b","CITYWIDE"),(r"\bSE\b(?= (INSTR|PRE|SCH|CLASS))","SPECIAL EDUCATION"),
 (r"\bDEPT\b\.?","DEPARTMENT"),(r"\bADMIN\b\.?","ADMINISTRATION"),(r"\bSVCS?\b","SERVICES"),(r"\bMGMT\b","MANAGEMENT"),(r"\bEXTING\b","EXTINGUISHMENT"),(r"\bEMERG RESP\b","EMERGENCY RESPONSE"),(r"\bMAINT\b","MAINTENANCE"),(r"\bOPER\b","OPERATIONS"),
 (r"\bEXEC\b","EXECUTIVE"),(r"\bHWYS?\b","HIGHWAYS"),(r"\bENGIN?\b","ENGINEERING"),(r"\bDEV\b","DEVELOPMENT"),(r"\bPURCH\b","PURCHASE"),(r"\bGUAR\b","GUARANTEED"),(r"\bW/O CONST\b","WITHOUT CONSTITUTIONAL"),(r"\bNPS\b","NONPUBLIC SCHOOL"),(r"\bCH 683\b","CHAPTER 683"),
 (r"\bF ?& ?E\b","FURNISHINGS AND EQUIPMENT"),(r"\bADM\b","ADMINISTRATION"),(r"\bPLANN MGT\b\.?","PLANNING MANAGEMENT"),(r"\bSUP\.(?= )","SUPPLY"),(r"\bCOLL$","COLLECTION"),(r"\bACQ\b","ACQUISITION"),(r"\bIMPVTS?\b","IMPROVEMENTS"),(r"\bBLDGS?\b","BUILDINGS"),(r"\bHOUS\. PROG\.","HOUSING PROGRAM"),(r"\bFACIL$","FACILITIES"),(r"\bQNS\b","QUEENS"),(r"\bCON[S]?(?=,| )","CONSTRUCTION"),(r"\bINFRA\.","INFRASTRUCTURE"),(r"\bCITY WIDE\b","CITYWIDE"),(r"\bRECONS?\b","RECONSTRUCTION"),
 (r"\bRECON\b","RECONSTRUCTION"),(r"\bRECONSTR?\b\.?","RECONSTRUCTION"),(r"\bCONSTR?\b\.?","CONSTRUCTION"),(r"\bIMPROV\b","IMPROVEMENTS"),(r"\bEQUIP\b","EQUIPMENT"),(r"\bHYG\b","HYGIENE")]
PROPER = {w.upper():w for w in "Manhattan Brooklyn Queens Bronx Staten Island York Richmond Rikers Coney Medicaid Hudson Yards East West North South River Harlem Catskill Delaware Croton Newtown Creek Hunts Point Ward's Bowery Bay Williamsburg Riverdale Rockaway Flushing Jamaica Bellevue Atlantic Avenue Sands Street Navy Yard Battery Kill Kills Fresh".split()}

# Applied to finished names: proper nouns and abbreviations that sentence case gets wrong.
POLISH = [("Alcoholanddrug use prevent, care treatment","Alcohol and drug use prevention, care and treatment"),("Amer museum natural history","American Museum of Natural History"),("Bd of standard and appeals","Board of Standards and Appeals"),("Bd. of standard and appeal","Board of Standards and Appeals"),
 ("Bklyn children's museum","Brooklyn Children's Museum"),("academy of music","Academy of Music"),("botanic garden","Botanic Garden"),("Brooklyn museum","Brooklyn Museum"),("Ccrb","Civilian Complaint Review Board"),("hlth equityandcomm wellness","health equity and community wellness"),("hlth equityand comm wellness","health equity and community wellness"),
 ("pop health data","population health data"),("Comm develop,","Community development,"),("Community develop staff","Community development, staff"),("comp and bus opp","compliance and business opportunity"),("comp and bus. opp","compliance and business opportunity"),("business o.t.staff costs","business, other costs"),("Department of business staff","Department of business, staff"),
 ("Div of ","Division of "),("development corp","development corporation"),("medical serv,","medical services,"),("mgt/administration","management and administration"),("extinguishment and resp,","extinguishment and emergency response,"),("deputy compt,","deputy comptroller,"),("In home services","In-home services"),("ocfs","State"),("city guaranteed","City-guaranteed"),
 ("boro of","borough of"),("Lump sum- ","Lump sum, "),("Lump sum-","Lump sum, "),("Staten isl","Staten Island"),("Staten Islandand","Staten Island"),("Metropolitan museum of art","Metropolitan Museum of Art"),("Museum of the city of ny","Museum of the City of New York"),("N.y.shakespeare festival","New York Shakespeare Festival"),("comm to the un,","Commission to the United Nations,"),
 ("NYC doc ","Correction, "),("NYC transitional finance authority","Transitional Finance Authority"),("New York city","New York City"),("Non - actuarial","Non-actuarial"),("Ny botanical garden","New York Botanical Garden"),("Ny hall of science","New York Hall of Science"),("OTPS - racial equity","Racial equity, other costs"),("PS - racial equity","Racial equity, staff costs"),
 ("OTPS central staff","Central staff, other costs"),("OTPS council members","Council members, other costs"),("Off for people with disab","Office for people with disabilities"),("Off of ","Office of "),("trials and hearings","trials and hearings"),("botanical garden","Botanical Garden"),("S i historical society","Staten Island Historical Society"),("S.i. zoological society","Staten Island Zoological Society"),
 ("SI institute arts and sciences","Staten Island Institute of Arts and Sciences"),("School safety- staff","School safety, staff"),("Snug harbor cultural center","Snug Harbor Cultural Center"),("Studio museum in","Studio Museum in"),("w/i construction limit","within constitutional limit"),("without constitutional limit","without constitutional limit"),("The wildlife conservation soc","The Wildlife Conservation Society"),
 ("Trust for governor's Island and NYC and co","Trust for Governors Island and NYC and Company"),("Wave hill","Wave Hill"),("Mayor's office","Mayor's Office"),("Administration-personnel","Administration, personnel"),("Asset management-public","Asset management, public"),("NYC housing authority","NYC Housing Authority"),("Housing authority","Housing Authority"),("Various transit authority","Various Transit Authority"),
 ("City council","City Council"),("city capital","City capital"),("citynet","CityNet"),("outside city","outside the City"),("Special education pre-k","Special education pre-K"),("Universal pre-k","Universal pre-K"),("Headstart","Head Start")]

def tidy(s, unit=False):
    """Turn an all-capitals budget label into sentence case with common abbreviations spelled out."""
    s = re.sub(r"\s+", " ", (s or "").replace("\ufffd", "'").strip()).upper()
    tail = ""
    if unit:
        m = re.search(r"[\s-]*\(?\b(OTPS|PS|OTP)\)?\s*$", s)
        if m:
            tail = ", staff costs" if m.group(1) == "PS" else ", other costs"
            s = s[:m.start()].strip(" -")
    if unit and s.startswith("OTPS-"): s, tail = s[5:], ", other costs"
    s = re.sub(r"([a-z]),([a-z])", r"\1, \2", s, flags=re.I).rstrip(".")
    for a, b in FIX: s = re.sub(a, b, s)
    s = s.replace("&", "and").replace(" + ", " and ")
    out = []
    for w in s.split(" "):
        core = re.sub(r"[^A-Z0-9'/.-]", "", w)
        if core in ACR or re.fullmatch(r"\([A-Z&]{2,5}\)", w) or re.fullmatch(r"[A-Z]*\d[\w-]*", core): out.append(w)
        elif core in PROPER: out.append(w.replace(core, PROPER[core]))
        else: out.append(w.lower())
    s = " ".join(out).replace(" and and ", " and ")
    s = (s[:1].upper() + s[1:] if s else "Unnamed") + tail
    for a, b in POLISH:
        if a in s and b not in s: s = s.replace(a, b)
    return s

def object_name(code, raw):
    return OBJECTS.get(code) or tidy(raw)

# Capital plan project types, grouped so that plan, commitments and payments can be compared.
# label: (project types in the plan, labels in commitment actuals, agencies in Checkbook NYC)
CAPITAL = {
 "Schools": (["E"], ["Education"], ["DEPARTMENT OF EDUCATION"]),
 "Water, sewers and treatment": (["W","WM","WP","SE","EP"], ["DEP"], ["DEPARTMENT OF ENVIRONMENTAL PROTECTION","WATER SUPPLY"]),
 "Streets, bridges and ferries": (["HW","HB","BR","TF","FA","TD"], ["Highways and Streets","Highway Bridges","Waterway Bridges","Traffic","Ferries and Aviation","DOT - Equipment","Franchise Transportation"], ["DEPARTMENT OF TRANSPORTATION"]),
 "Transit": (["T","MT","ST"], ["Transit Authority","MTA Bus Company","SIRTOA"], ["TRANSIT AUTHORITY","TRANSIT AUTHORITY - CAPITAL"]),
 "Housing": (["HD","HA"], ["Housing","Housing Authority"], ["HOUSING PRESERVATION AND DEVELOPMENT","NEW YORK CITY HOUSING AUTHORITY","HOUSING AUTHORITY"]),
 "Parks": (["P"], ["Parks and Recreation"], ["DEPARTMENT OF PARKS AND RECREATION"]),
 "Economic development": (["ED"], ["Economic Development"], ["DEPARTMENT OF SMALL BUSINESS SERVICES"]),
 "Hospitals and health": (["HO","HL"], ["Hospitals","Health"], ["HEALTH AND HOSPITALS CORPORATION","DEPARTMENT OF HEALTH AND MENTAL HYGIENE"]),
 "Jails": (["C"], ["Correction"], ["DEPARTMENT OF CORRECTION"]),
 "Police and fire": (["PO","F"], ["Police","Fire"], ["POLICE DEPARTMENT","FIRE DEPARTMENT"]),
 "Sanitation": (["S"], ["Sanitation"], ["DEPARTMENT OF SANITATION"]),
 "City buildings, courts and equipment": (["PW","CO","RE","PU"], ["Public Buildings","Courts","Real Property","Resiliency, Technology & Equip."], ["DEPARTMENT OF CITYWIDE ADMINISTRATIVE SERVICES"]),
 "Technology": (["DP"], ["DoITT"], ["DEPARTMENT OF INFORMATION TECHNOLOGY AND TELECOMMUNICATIONS"]),
 "Libraries and culture": (["L","LB","LN","LQ","PV"], ["Libraries","Cultural Affairs"], ["NEW YORK PUBLIC LIBRARY","NEW YORK RESEARCH LIBRARIES","BROOKLYN PUBLIC LIBRARY","QUEENS BOROUGH PUBLIC LIBRARY","DEPARTMENT OF CULTURAL AFFAIRS"]),
 "City University": (["HN"], ["Higher Education"], ["CITY UNIVERSITY OF NEW YORK"]),
 "Social services facilities": (["HR","HH","CS","AG"], ["Human Resources","Homeless Services","Children's Services","Aging","Juvenile Justice"], ["DEPARTMENT OF SOCIAL SERVICES","DEPARTMENT OF HOMELESS SERVICES","ADMINISTRATION FOR CHILDREN'S SERVICES","DEPARTMENT FOR THE AGING","DEPARTMENT OF JUVENILE JUSTICE"]),
}
