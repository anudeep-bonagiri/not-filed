"""Build the search extract from the DCAD certified roll files.

Usage: python3 -I scripts/load_roll.py <raw_dir> <out_dir>
<raw_dir>/<year>/x/ holds the unzipped CSV files for 2024, 2025 and 2026.
Writes <out_dir>/accounts.jsonl (one home per line) and <out_dir>/meta.json.
Only columns the rules need are kept. No value is invented here.
"""
import csv, json, os, sys
from collections import Counter

YEARS = ["2026", "2025", "2024"]
HS_CODE = "1"                       # ACCT_EXEMPT_VALUE.EXEMPTION_CD 1 = HOMESTEAD EXEMPTION
OTHER_RES = {"2", "3", "5", "15", "16"}  # over 65, disabled vet, disability, donated home
HOME_SPTD = {"A11", "A12", "A13"}   # single family, townhouse, condo (SPTD_CD_XREF.pdf)


def rows(path):
    with open(path, encoding="latin-1", newline="") as f:
        yield from csv.DictReader(f)


def load_year(raw, year):
    d = os.path.join(raw, year, "x")
    hs, other, amounts = set(), set(), Counter()
    for r in rows(os.path.join(d, "ACCT_EXEMPT_VALUE.CSV")):
        cd = r["EXEMPTION_CD"]
        if cd == HS_CODE:
            hs.add(r["ACCOUNT_NUM"])
            amounts[r["ISD_APPLD_VAL"]] += 1
        elif cd in OTHER_RES:
            other.add(r["ACCOUNT_NUM"])
    vals = {}
    for r in rows(os.path.join(d, "ACCOUNT_APPRL_YEAR.CSV")):
        if r["DIVISION_CD"] == "RES":
            vals[r["ACCOUNT_NUM"]] = (r["SPTD_CODE"].strip(), r["TOT_VAL"], r["ISD_JURIS_DESC"].strip(), r["CITY_JURIS_DESC"].strip(), r["ISD_TAXABLE_VAL"])
    # Owners who each hold a part of the home. A married couple on one deed is not in this file.
    share = {r["ACCOUNT_NUM"]: float(r["OWNERSHIP_PCT"] or 0) for r in rows(os.path.join(d, "MULTI_OWNER.CSV")) if r["OWNER_SEQ_NUM"].strip() == "1"}
    info = {}
    for r in rows(os.path.join(d, "ACCOUNT_INFO.CSV")):
        if r["DIVISION_CD"] != "RES":
            continue
        a = r["ACCOUNT_NUM"]
        info[a] = {
            "o": " ".join((r["OWNER_NAME1"] + " " + r["OWNER_NAME2"]).split()),
            "biz": r["BIZ_NAME"].strip(),
            "m": [r["OWNER_ADDRESS_LINE%d" % i].strip() for i in (1, 2, 3, 4)],
            "mc": r["OWNER_CITY"].strip(), "ms": r["OWNER_STATE"].strip(), "mz": r["OWNER_ZIPCODE"].strip()[:5],
            "n": r["STREET_NUM"].strip(), "h": r["STREET_HALF_NUM"].strip(), "s": " ".join(r["FULL_STREET_NAME"].split()),
            "b": r["BLDG_ID"].strip(), "u": r["UNIT_ID"].strip(),
            "c": r["PROPERTY_CITY"].strip(), "z": r["PROPERTY_ZIPCODE"].strip()[:5],
            "d": r["DEED_TXFR_DATE"].strip(),
        }
    return {"hs": hs, "other": other, "vals": vals, "info": info, "amounts": amounts, "share": share}


def main():
    raw, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    yr = {y: load_year(raw, y) for y in YEARS}
    cur = yr["2026"]
    n = 0
    with open(os.path.join(out, "accounts.jsonl"), "w", encoding="utf-8") as f:
        for a, i in cur["info"].items():
            v = cur["vals"].get(a)
            if not v or v[0] not in HOME_SPTD or not i["n"] or i["n"] == "0":
                continue
            rec = {"a": a, **i, "sp": v[0], "v": float(v[1] or 0), "isd": v[2], "city": v[3], "y": {}}
            for y in YEARS:
                p = yr[y]["info"].get(a)
                if not p:
                    rec["y"][y] = None
                    continue
                pv = yr[y]["vals"].get(a)
                rec["y"][y] = {
                    "hs": a in yr[y]["hs"], "ox": a in yr[y]["other"],
                    "o": p["o"], "biz": p["biz"], "m": p["m"], "mz": p["mz"],
                    "v": float(pv[1] or 0) if pv else None,
                    "t": float(pv[4] or 0) if pv else None, "i": pv[2] if pv else "",
                }
                if a in yr[y]["share"]:
                    rec["y"][y]["p"] = yr[y]["share"][a]
            f.write(json.dumps(rec, separators=(",", ":")) + "\n")
            n += 1
    meta = {"homes": n, "years": {}}
    for y in YEARS:
        top = yr[y]["amounts"].most_common(3)
        meta["years"][y] = {
            "res_accounts": len(yr[y]["info"]),
            "homestead_accounts": len(yr[y]["hs"]),
            "school_homestead_amount_most_common": [[k, c] for k, c in top],
        }
    with open(os.path.join(out, "meta.json"), "w") as f:
        json.dump(meta, f, indent=1)
    print(json.dumps(meta, indent=1))


main()
