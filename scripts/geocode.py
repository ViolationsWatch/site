#!/usr/bin/env python3
"""Place incidents at the centre of the town (or failing that, the region) they name.

Offline, using the GeoNames "cities1000" gazetteer bundled with the
reverse_geocoder package (every place of 1,000+ people, with its first-level
region). GeoNames data is CC BY 4.0 (https://www.geonames.org).

    pip install --break-system-packages reverse_geocoder pycountry
    python3 scripts/geocode.py < records.json > coords.json

Input: a JSON list of {"id", "location", "subregion", "place"} (location is the
site's country name, e.g. "Ukraine", "Palestine (Gaza)").
Output: a JSON list of {"id", "lat", "lon", "precision", "matched"}, one per
input record that could be placed; precision is "town" (the named place's own
point) or "region" (the median point of the named region's places). Records
that can't be placed safely are left out, so they keep the country centre.
"""
import csv, json, os, re, statistics, sys, unicodedata

import reverse_geocoder
import pycountry

SITE_CC = {"Palestine (Gaza)": "PS", "Palestine (West Bank)": "PS", "DR Congo": "CD", "Iran": "IR",
           "Russia": "RU", "Syria": "SY", "Turkey": "TR", "South Sudan": "SS", "Kosovo": "XK",
           "Bolivia": "BO", "Venezuela": "VE", "Laos": "LA", "North Korea": "KP", "South Korea": "KR",
           "Taiwan": "TW", "Vietnam": "VN", "Moldova": "MD", "Tanzania": "TZ", "Ivory Coast": "CI",
           "Côte d'Ivoire": "CI", "Congo": "CG", "Republic of the Congo": "CG", "Western Sahara": "EH"}
# Crimea and other occupied areas are filed under GeoNames' Ukraine entries.
ALSO_CC = {"UA": ["UA"], "PS": ["PS"], "RU": ["RU", "UA"]}



# current names the gazetteer still holds under an older or other spelling
ALIAS = {"dnipro": "dnipropetrovsk", "gurugram": "gurgaon", "kropyvnytskyi": "kirovohrad", "bakhmut": "artemivsk",
         "yangon": "rangoon", "mumbai": "bombay", "kolkata": "calcutta", "chennai": "madras",
         "saada": "sadah", "westazerbaijan": "azarbayjanegharbi", "eastazerbaijan": "eastazerbaijan",
         "northkordofan": "shamalkurdufan", "southkordofan": "southernkordofan", "westkordofan": "westkurdufan",
         "kyiv": "kiev", "kyivoblast": "kiev", "northkivu": "nordkivu", "southkivu": "sudkivu", "hodeidah": "hudaydah", "jenin": "janin", "khanyounis": "khanyunis", "jabaliya": "jabalya", "jabalia": "jabalya",
         "urmia": "orumiyeh", "jazan": "jizan", "chattogram": "chittagong", "nuseirat": "nusayrat", "bureij": "burayj"}
ADMIN_RE = re.compile(r"\b(oblast|raion|rayon|region|province|state|governorate|district|division|county|municipality|"
                      r"prefecture|department|territory|township|lga|wilaya|mohafaza|tehsil|zone|krai|chiefdom|locality)\b", re.I)
REGION_RE = re.compile(r"\b(oblast|region|province|state|governorate|krai)\b", re.I)
ADMIN_WORDS = r"\b(oblast|raion|rayon|region|regional|province|state|governorate|district|division|county|" \
              r"municipality|prefecture|department|territory|township|lga|city|town|village|camp|centre|center|" \
              r"wilaya|mohafaza|muhafazat|tehsil|zone|sub-?district|locality|area|neighbou?rhood|ward|quarter|krai|chiefdom|community)\b"


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"\b(northern|southern|eastern|western)\b", lambda m: m.group(1)[:-3] if m.group(1) != "northern" else "north", s)
    s = re.sub(ADMIN_WORDS, " ", s)
    s = re.sub(r"^\W*(al|el|ed|ad|ar|as|an|at|ash|az|ul|ag)[-\s'`’]+", "", s.strip())   # Arabic article: Ed Damazin = Ad-Damazin
    s = re.sub(r"[^a-z0-9]+", "", s)
    return ALIAS.get(s, s)


def skel(n):
    """Consonant skeleton keeping the first letter: kyiv/kiev -> kv, odesa/odessa -> ods, jabalia/jabalya -> jbl."""
    if not n:
        return ""
    body = re.sub(r"[aeiouyhw']", "", n[1:])
    return re.sub(r"(.)\1+", r"\1", n[0] + body)


def same(a, b):
    """Spelling variants of one name only: identical, or the same consonant skeleton and length within 2."""
    if not (a and b):
        return False
    if a == b:
        return True
    k = skel(a)
    return (len(a) >= 4 and len(b) >= 4 and a[0] == b[0] and abs(len(a) - len(b)) <= 2 and k == skel(b)
            and (a[:2] == b[:2] or len(k) >= 4))


def country_cc(name):
    if name in SITE_CC:
        return SITE_CC[name]
    try:
        return pycountry.countries.lookup(name).alpha_2
    except LookupError:
        try:
            return pycountry.countries.search_fuzzy(name)[0].alpha_2
        except LookupError:
            return None


def load():
    path = os.path.join(os.path.dirname(reverse_geocoder.__file__), "rg_cities1000.csv")
    by_cc = {}
    with open(path, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            by_cc.setdefault(r["cc"], []).append(r)
    return by_cc


def candidates(place):
    """-> [(normalised name, precision)]: 'Sloviansk, Shabelkivtsi and Yasnohirka (Donetsk Oblast)' -> sloviansk, shabelkivtsi, yasnohirka.
    A part carrying an admin word ('Kontagora LGA', 'Ayadaw Township') is taken as that area's main town (district precision)."""
    if not place:
        return []
    main = re.sub(r"\(.*?\)", " ", place)
    parts = [main] + re.split(r",|/|;|\band\b|\bnear\b|\boutside\b|\bof\b|\bin\b", main)
    for p in re.findall(r"\(([^)]*)\)", place):
        parts += [q for q in re.split(r",|;", p) if not REGION_RE.search(q)]
    seen, res = set(), []
    for c in parts:
        if re.search(r"\b(neighbou?rhood|quarter|ward|area|camp|block|street|road|highway|square|market|hospital|school|mosque|site)\b", c, re.I):
            continue   # a neighbourhood or site inside a town, not a town: let the town or region named alongside it decide
        n = norm(c)
        if len(n) >= 3 and n not in seen:
            seen.add(n)
            res.append((n, "district" if ADMIN_RE.search(c) else "town"))
    return res


def region_hint(place):
    for p in [q for x in re.findall(r"\(([^)]*)\)", place or "") for q in x.split(",")] + re.split(r",", place or ""):
        if REGION_RE.search(p):
            return p
    return None


def pick(hits):
    if len(hits) == 1 or (hits and len({(round(float(h["lat"]), 1), round(float(h["lon"]), 1)) for h in hits}) == 1):
        return hits[0]
    return None


def geocode(rec, gaz):
    cc = country_cc(rec.get("location", ""))
    if not cc:
        return None
    rows = [r for c in ALSO_CC.get(cc, [cc]) for r in gaz.get(c, [])]
    if not rows:
        return None
    admins = {}
    for r in rows:
        admins.setdefault(norm(r["admin1"]), []).append(r)
    def find_region(name):
        n = norm(name)
        if not n:
            return None
        if n in admins:
            return admins[n]
        for k, v in admins.items():
            if same(k, n) or (len(n) >= 5 and len(k) >= 5 and (k.startswith(n) or n.startswith(k)) and skel(k)[:3] == skel(n)[:3]):
                return v
        return None
    subname = rec.get("subregion") or region_hint(rec.get("place"))
    if (subname and re.search(r"/|;", subname)) or len(re.findall(r"\b(and|,)\b", rec.get("place") or "")) and all(REGION_RE.search(x) or norm(x) in admins for x in re.split(r",|\band\b", rec.get("place") or "") if x.strip()):
        return None   # several regions: no single point is honest
    region_rows = find_region(subname) if subname else None
    sub = norm(subname)
    pool = region_rows if region_rows is not None else rows
    # 1) the named town, inside the named region when one is given
    for cand, prec in candidates(rec.get("place")):
        if region_rows is not None and cand == sub and prec == "district":
            continue   # 'Sagaing Region' / 'Odesa Oblast' is the region, not its main town
        h = pick([r for r in pool if norm(r["name"]) == cand])
        if not h and (region_rows is not None or len(skel(cand)) >= 4):
            h = pick([r for r in pool if same(norm(r["name"]), cand)])
        if not h and region_rows is not None and same(cand, sub):
            h = pick([r for r in rows if norm(r["name"]) == cand or same(norm(r["name"]), cand)])
        if h:
            return {"lat": round(float(h["lat"]), 4), "lon": round(float(h["lon"]), 4), "precision": prec,
                    "matched": f'{h["name"]}, {h["admin1"]}, {h["cc"]}'}
    # 1b) a subregion that isn't a first-level region but a town-named area ("Rafah", "Khan Younis", "Hebron")
    if sub and region_rows is None:
        h = pick([r for r in rows if norm(r["name"]) == sub]) or pick([r for r in rows if same(norm(r["name"]), sub)])
        if h:
            return {"lat": round(float(h["lat"]), 4), "lon": round(float(h["lon"]), 4), "precision": "district",
                    "matched": f'{h["name"]} (area named after it), {h["admin1"]}, {h["cc"]}'}
    # 2) the named region: the median point of its places
    rr = region_rows
    if rr is None:
        for cand, _ in candidates(rec.get("place")):
            rr = find_region(cand)
            if rr:
                break
    if rr:
        return {"lat": round(statistics.median(float(r["lat"]) for r in rr), 4),
                "lon": round(statistics.median(float(r["lon"]) for r in rr), 4), "precision": "region",
                "matched": f'region {rr[0]["admin1"]}, {rr[0]["cc"]} ({len(rr)} places)'}
    return None


def main():
    recs = json.load(sys.stdin)
    gaz = load()
    out = []
    for rec in recs:
        g = geocode(rec, gaz)
        if g:
            out.append({"id": rec.get("id"), **g})
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
