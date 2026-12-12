#!/usr/bin/env python3
"""
Rebuild bs_company_ids.json (NSE symbol -> Business Standard company ID).

Run this about once a quarter:

  1. Download into the data_raw folder (in Chrome: right-click > Save link as):
       https://www.business-standard.com/sitemap/market-stock-sitemap-1.xml   (... up to -5.xml)
       https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv
       https://nsearchives.nseindia.com/emerge/corporates/content/SME_EQUITY_L.csv
       https://nsearchives.nseindia.com/content/equities/symbolchange.csv
  2. Run:   python3 update_bs_data.py
  3. Check the report it prints, then commit bs_company_ids.json.

How an NSE symbol gets its ID, in order of preference:
  - confirmed: IDs you added through the fundamentals page ("Download updated
    bs_company_ids.json"), or by hand in "confirmed". Never overwritten, and kept even
    for symbols that are not on NSE's main board (SME stocks, for example).
  - name:      the NSE company name exactly matches one Business Standard company name
               (after tidying: case, punctuation, Limited/Ltd, a trailing "Share", plurals,
               spaced initials and similar). Not used when two NSE symbols share a name
               (ordinary and DVR shares, for example).
  - previous:  the pair from the previous bs_company_ids.json, also followed through
               NSE symbol changes, if that ID still exists on Business Standard.
If "name" and "previous" disagree, "name" is used and the pair is listed as a conflict.
Symbols with no ID are kept with their NSE name so the fundamentals page can suggest
matches; Business Standard companies not linked to any symbol are kept for the same reason.

Only uses the Python standard library.
"""

import csv
import glob
import io
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "data_raw")
OUT = os.path.join(HERE, "bs_company_ids.json")

# Words that mean the same thing in NSE and Business Standard names
ALIASES = {
    "limited": "ltd", "ltd": "ltd", "company": "co", "co": "co",
    "corporation": "corp", "corpn": "corp", "corp": "corp",
    "industries": "inds", "industry": "inds", "inds": "inds", "ind": "inds",
    "international": "intl", "intl": "intl",
    "india": "india", "indian": "indian",
    "technologies": "tech", "technology": "tech", "tech": "tech",
    "enterprises": "ent", "enterprise": "ent", "ent": "ent",
    "services": "serv", "service": "serv", "serv": "serv",
    "engineering": "engg", "engg": "engg",
    "manufacturing": "mfg", "mfg": "mfg",
    "development": "dev", "dev": "dev",
    "investments": "inv", "investment": "inv", "inv": "inv",
    "products": "prod", "product": "prod", "prod": "prod",
    "pharmaceuticals": "pharma", "pharmaceutical": "pharma", "pharma": "pharma",
    "laboratories": "labs", "laboratory": "labs", "labs": "labs", "lab": "labs",
    "chemicals": "chem", "chemical": "chem", "chem": "chem",
    "financial": "fin", "finance": "fin", "fin": "fin",
    "holdings": "hold", "holding": "hold", "hold": "hold",
}
DROP = {"the", "and", "of", "pvt", "private"}


def name_key(name):
    """Tidy a company name or URL slug into a comparable key."""
    s = str(name).lower().replace("&", " ").replace("'", "")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    words = [ALIASES.get(w, w) for w in s.split() if w not in DROP]
    # Business Standard often ends names with "Ltd Share"; drop trailing Ltd / Co / Share
    while words and words[-1] in ("ltd", "co", "share", "shares"):
        words.pop()
    # plural and singular count the same ("Transmissions" = "Transmission")
    words = [w[:-1] if len(w) > 4 and w.endswith("s") and not w.endswith("ss") else w for w in words]
    # initials written with spaces count the same ("A K Capital" = "AK Capital")
    joined, run = [], ""
    for w in words:
        if len(w) == 1:
            run += w
            continue
        if run:
            joined.append(run)
            run = ""
        joined.append(w)
    if run:
        joined.append(run)
    return " ".join(joined)


def compact_key(name):
    """The same key with spaces removed ("El Cid" = "Elcid", "Bio Tech" = "Biotech")."""
    return name_key(name).replace(" ", "")


def read_text(path):
    with open(path, "rb") as f:
        data = f.read()
    for enc in ("utf-8-sig", "latin-1"):
        try:
            return data.decode(enc)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", "replace")


def read_nse_equity(path):
    """EQUITY_L.csv or SME_EQUITY_L.csv -> {SYMBOL: company name}."""
    fname = os.path.basename(path)
    rows = list(csv.reader(io.StringIO(read_text(path))))
    if not rows:
        sys.exit(fname + " is empty")
    head = [re.sub(r"[^A-Z]", "", h.upper()) for h in rows[0]]   # "NAME OF COMPANY" / "NAME_OF_COMPANY" -> "NAMEOFCOMPANY"
    try:
        i_sym = head.index("SYMBOL")
        i_name = next(i for i, h in enumerate(head) if h.startswith("NAME"))
    except (ValueError, StopIteration):
        sys.exit(fname + ": expected SYMBOL and NAME OF COMPANY columns, found " + ", ".join(rows[0]))
    out = {}
    for r in rows[1:]:
        if len(r) > max(i_sym, i_name) and r[i_sym].strip():
            out[r[i_sym].strip().upper()] = r[i_name].strip()
    return out


def read_symbol_changes(path):
    """symbolchange.csv -> {old symbol: newest symbol}. Columns: company, old, new, date."""
    if not os.path.exists(path):
        return {}
    step = {}
    for r in csv.reader(io.StringIO(read_text(path))):
        if len(r) < 3:
            continue
        old, new = r[1].strip().upper(), r[2].strip().upper()
        if not old or not new or old == new or "SYMBOL" in old:
            continue
        step[old] = new
    final = {}
    for old in step:  # follow chains A -> B -> C
        cur, seen = old, set()
        while cur in step and cur not in seen:
            seen.add(cur)
            cur = step[cur]
        final[old] = cur
    return final


URL_RE = re.compile(r"/markets/([a-z0-9-]+?)-(?:share-price-)?(\d+)\.html$")


def read_sitemaps(paths):
    """Business Standard sitemaps -> {ID: slug}."""
    out = {}
    for p in paths:
        try:
            root = ET.fromstring(read_text(p).encode("utf-8"))
        except ET.ParseError as e:
            sys.exit("Could not read " + os.path.basename(p) + ": " + str(e) +
                     "\nIt may have been saved as a web page. Save the link again with 'Save link as'.")
        for el in root.iter():
            if el.tag.endswith("loc") and el.text:
                m = URL_RE.search(el.text.strip())
                if m:
                    slug, cid = m.group(1), m.group(2)
                    # prefer the "-share-price-" form's slug if seen twice
                    if cid not in out or "share-price" in el.text:
                        out[cid] = slug
    return out


def slug_to_name(slug):
    words = slug.replace("-", " ").split()
    return " ".join(w.upper() if len(w) <= 3 and w not in ("ltd", "and", "co", "the", "of") else w.capitalize() for w in words)


def read_previous(path):
    """Previous bs_company_ids.json (old flat file or this script's format)."""
    if not os.path.exists(path):
        return {}, {}
    with open(path) as f:
        data = json.load(f)
    if isinstance(data, dict) and "ids" in data:
        return {k: str(v) for k, v in data.get("ids", {}).items()}, {k: str(v) for k, v in data.get("confirmed", {}).items()}
    return {k: str(v) for k, v in data.items()}, {}


def main():
    eq_path = os.path.join(RAW, "EQUITY_L.csv")
    maps = sorted(glob.glob(os.path.join(RAW, "market-stock-sitemap-*.xml")))
    if not os.path.exists(eq_path) or not maps:
        sys.exit("Put EQUITY_L.csv and market-stock-sitemap-*.xml in " + RAW + " first (see the top of this file).")

    nse = read_nse_equity(eq_path)
    main_count = len(nse)
    main_symbols = set(nse)
    sme_path = os.path.join(RAW, "SME_EQUITY_L.csv")
    sme = read_nse_equity(sme_path) if os.path.exists(sme_path) else {}
    for sym, name in sme.items():
        nse.setdefault(sym, name)       # a symbol on both lists keeps its main-board name
    changes = read_symbol_changes(os.path.join(RAW, "symbolchange.csv"))
    bs = read_sitemaps(maps)
    prev, confirmed = read_previous(OUT)

    by_key, by_compact = {}, {}
    for cid, slug in bs.items():
        by_key.setdefault(name_key(slug), set()).add(cid)
        by_compact.setdefault(compact_key(slug), set()).add(cid)

    # NSE names used by more than one symbol (e.g. FEL and its DVR shares FELDVR):
    # a name can't tell them apart, so those symbols rely on previous pairs only
    nse_name_count = {}
    for name in nse.values():
        nse_name_count[compact_key(name)] = nse_name_count.get(compact_key(name), 0) + 1

    # previous pairs carried to today's symbols
    carried = {}
    for sym, cid in prev.items():
        new = changes.get(sym, sym)
        if new in nse and cid in bs:
            if new != sym and new in prev:
                continue  # the new symbol has its own previous pair
            carried[new] = (cid, sym)

    ids, source, conflicts, nse_unmatched = {}, {}, [], {}
    for sym, name in sorted(nse.items()):
        if sym in confirmed:
            ids[sym], source[sym] = confirmed[sym], "confirmed"
            continue
        by_name = None
        if nse_name_count.get(compact_key(name), 0) == 1:
            cands = by_key.get(name_key(name), set())
            if not cands:
                cands = by_compact.get(compact_key(name), set())
            by_name = next(iter(cands)) if len(cands) == 1 else None
        by_prev = carried.get(sym, (None, None))[0]
        if by_name and by_prev and by_name != by_prev:
            conflicts.append({"symbol": sym, "nse_name": name,
                              "name_match": {"id": by_name, "bs_name": slug_to_name(bs[by_name])},
                              "previous": {"id": by_prev, "bs_name": slug_to_name(bs[by_prev]),
                                           "from_symbol": carried[sym][1]}})
        if by_name:
            ids[sym], source[sym] = by_name, "name"
        elif by_prev:
            ids[sym], source[sym] = by_prev, ("renamed" if carried[sym][1] != sym else "previous")
        else:
            nse_unmatched[sym] = name

    # Confirmed IDs are kept even for symbols not in EQUITY_L.csv (an SME stock, for example)
    for sym, cid in confirmed.items():
        if sym not in ids:
            ids[sym], source[sym] = cid, "confirmed"

    used = set(ids.values())
    bs_unmatched = {cid: slug_to_name(slug) for cid, slug in sorted(bs.items(), key=lambda x: int(x[0])) if cid not in used}

    out = {
        "version": 2,
        "built": date.today().isoformat(),
        "about": "NSE symbol -> Business Standard company ID. Built by update_bs_data.py; see that file.",
        "ids": dict(sorted(ids.items())),
        "confirmed": dict(sorted(confirmed.items())),
        "nseUnmatched": nse_unmatched,
        "bsUnmatched": bs_unmatched,
        "sme": sorted(s for s in sme if s not in main_symbols),
    }
    with open(OUT, "w") as f:
        json.dump(out, f, separators=(",", ":"), ensure_ascii=False)

    count = {}
    for s in source.values():
        count[s] = count.get(s, 0) + 1
    dropped = sorted(s for s in prev if changes.get(s, s) not in nse)
    print("NSE symbols:                     %5d  (main board %d, SME %s)" % (
        len(nse), main_count, len(nse) - main_count if sme else "not included: SME_EQUITY_L.csv not in data_raw"))
    print("Business Standard companies:     %5d" % len(bs))
    print("Symbols with an ID:              %5d  (%s)" % (len(ids), ", ".join("%s %d" % kv for kv in sorted(count.items()))))
    print("Symbols without an ID:           %5d  (the page will suggest matches)" % len(nse_unmatched))
    print("Previous pairs no longer on NSE: %5d  (delisted or merged; dropped)" % len(dropped))
    print("Conflicts to check:              %5d" % len(conflicts))
    for c in conflicts:
        print("  %-12s NSE: %s\n               name match  %s (%s)\n               previous    %s (%s, was %s)" % (
            c["symbol"], c["nse_name"], c["name_match"]["id"], c["name_match"]["bs_name"],
            c["previous"]["id"], c["previous"]["bs_name"], c["previous"]["from_symbol"]))
    with open(os.path.join(RAW, "last_report.json"), "w") as f:
        json.dump({"conflicts": conflicts, "unmatched": nse_unmatched, "dropped": dropped}, f, indent=1)
    print("\nWrote " + OUT + " (" + str(os.path.getsize(OUT) // 1024) + " KB). Details in data_raw/last_report.json.")


if __name__ == "__main__":
    main()
