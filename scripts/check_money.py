"""Second count of the county total, written separately from scripts/count.ts to check it.

Usage: python3 -I scripts/check_money.py data/raw data/law/rates lib/county.json
It never opens the home extract. It starts from the raw roll files, strikes accounts off a set one rule at a time, adds up
the exempt value by school district in whole cents, and only then applies each district's rate. The flat amount, the share
and the rate are read from the district's own rate sheets, not from lib/law.ts. It prints totals only.
"""
import csv, json, os, re, sys
from collections import defaultdict
from datetime import date

RAW, SHEETS, OURS = sys.argv[1:4]
YEARS = ("2024", "2025", "2026")
SUFFIX = dict(p.split("=") for p in "STREET=ST AVENUE=AVE DRIVE=DR ROAD=RD LANE=LN COURT=CT CIRCLE=CIR BOULEVARD=BLVD PLACE=PL TRAIL=TRL PARKWAY=PKWY HIGHWAY=HWY TERRACE=TER NORTH=N SOUTH=S EAST=E WEST=W".split())
# The list of company, trust and estate words is part of the definition, so both counts read the same one.
WORDS = re.search(r"const NOT_PERSON = /\\b\((.*?)\)\\b/", open(os.path.join(os.path.dirname(OURS), "rules.ts")).read()).group(1).split("|")


def table(year, name):
    with open(os.path.join(RAW, year, "x", name), encoding="latin-1", newline="") as f:
        yield from csv.DictReader(f)


def words(s):
    return re.sub(r"[^A-Z0-9]+", " ", s.upper()).split()


def street(s):
    return [SUFFIX.get(w, w) for w in words(s)]


def person(owner, biz):
    text = " " + " ".join(words(owner)) + " "
    return not biz.strip() and text.strip() != "" and not any(f" {w} " in text for w in WORDS)


def sheet(year):
    """School district -> (flat amount, share in percent, rate in millionths of a dollar per $100), from the rate sheet."""
    out = {}
    for line in open(os.path.join(SHEETS, year + ".txt"), encoding="utf-8"):
        m = re.search(r"([A-Z][A-Za-z -]+? ISD)\b.*?([\d.]+)%\s+([\d,]+)\s+[\d,]+\s+[\d,]+\s+[\d.]+\s+(\d\.\d{6})\s*$", line)
        if m:
            name = m.group(1).split("  ")[-1].strip().upper()
            out["CARROLLTON-FARMERS BRANCH ISD" if name == "BRANCH ISD" else name] = (int(m.group(3).replace(",", "")), int(float(m.group(2))), int(m.group(4).replace(".", "")))
    return out


homes = {r["ACCOUNT_NUM"] for r in table("2026", "ACCOUNT_APPRL_YEAR.CSV") if r["DIVISION_CD"] == "RES" and r["SPTD_CODE"].strip() in ("A11", "A12", "A13")}
now = {}
for r in table("2026", "ACCOUNT_INFO.CSV"):
    if r["DIVISION_CD"] == "RES" and r["ACCOUNT_NUM"] in homes and r["STREET_NUM"].strip() not in ("", "0"):
        m = re.fullmatch(r"(\d\d)/(\d\d)/(\d{4})", r["DEED_TXFR_DATE"].strip())
        now[r["ACCOUNT_NUM"]] = (
            words(r["OWNER_NAME1"] + " " + r["OWNER_NAME2"]), person(r["OWNER_NAME1"] + " " + r["OWNER_NAME2"], r["BIZ_NAME"]),
            date(int(m[3]), int(m[1]), int(m[2])) if m else None,
            street(r["STREET_NUM"] + " " + r["STREET_HALF_NUM"] + " " + r["FULL_STREET_NAME"]) if r["FULL_STREET_NAME"].strip() else None,
            words(r["UNIT_ID"]), r["PROPERTY_ZIPCODE"].strip()[:5])

result = {}
for year in YEARS:
    left = set(now)
    homestead, other = set(), set()
    for r in table(year, "ACCT_EXEMPT_VALUE.CSV"):
        if r["EXEMPTION_CD"] == "1":
            homestead.add(r["ACCOUNT_NUM"])
        elif r["EXEMPTION_CD"] in ("2", "3", "5", "15", "16"):
            other.add(r["ACCOUNT_NUM"])
    left -= homestead | other
    left = {a for a in left if now[a][1] and now[a][3] and now[a][5] and not (now[a][2] and now[a][2] > date(int(year), 1, 1))}
    names, claimed, keep = {}, set(), set()
    for r in table(year, "ACCOUNT_INFO.CSV"):
        a = r["ACCOUNT_NUM"]
        if a not in now or r["DIVISION_CD"] != "RES":
            continue
        owner = words(r["OWNER_NAME1"] + " " + r["OWNER_NAME2"])
        if a in homestead:
            claimed.add(tuple(owner))
        if a not in left:
            continue
        own_name, _, _, line, unit, zipcode = now[a]
        mail = [street(r[f"OWNER_ADDRESS_LINE{i}"]) for i in (1, 2, 3, 4)]
        here = r["OWNER_ZIPCODE"].strip()[:5] == zipcode and any(m[: len(line)] == line for m in mail)
        flat = " " + " ".join(w for m in mail for w in m) + " "
        if owner == own_name and person(" ".join(owner), r["BIZ_NAME"]) and here and (not unit or f" {' '.join(unit)} " in flat):
            keep.add(a)
            names[a] = tuple(owner)
    part = {r["ACCOUNT_NUM"]: float(r["OWNERSHIP_PCT"]) for r in table(year, "MULTI_OWNER.CSV") if r["OWNER_SEQ_NUM"].strip() == "1"}
    rates = sheet(year)
    cents = {True: defaultdict(int), False: defaultdict(int)}
    for r in table(year, "ACCOUNT_APPRL_YEAR.CSV"):
        a = r["ACCOUNT_NUM"]
        if a not in keep or r["DIVISION_CD"] != "RES":
            continue
        isd, value = r["ISD_JURIS_DESC"].strip(), round(float(r["ISD_TAXABLE_VAL"] or 0))
        flat_amount, share, _ = rates[isd]
        off = min(value, flat_amount + (max(5000, round(value * share / 100)) if share else 0))
        amount = round(off * part.get(a, 100))  # cents
        cents[True][isd] += amount
        if names[a] not in claimed:
            cents[False][isd] += amount
    dollars = {k: round(sum(c * rates[i][2] for i, c in v.items()) / 100 / 100 / 1_000_000) for k, v in cents.items()}
    result[year] = {"homes": len(keep), "shared": sum(names[a] in claimed for a in keep), "all": dollars[True], "without_shared_names": dollars[False]}

ours = json.load(open(OURS))
same = True
for y, r in result.items():
    o = {"homes": ours["flagged_by_year"][y], "shared": ours["flagged_with_owner_name_on_a_homestead"][y], **ours["school_tax_if_all_qualify"][y]}
    gap = max(abs(r["all"] - o["all"]), abs(r["without_shared_names"] - o["without_shared_names"]))
    same &= r["homes"] == o["homes"] and r["shared"] == o["shared"] and gap <= 100
    print(y, "homes", r["homes"], "vs", o["homes"], "| shared names", r["shared"], "vs", o["shared"], "| all $%d vs $%d" % (r["all"], o["all"]), "| without shared names $%d vs $%d" % (r["without_shared_names"], o["without_shared_names"]))
print("SAME" if same else "DIFFERENT")
sys.exit(not same)
