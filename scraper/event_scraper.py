#!/usr/bin/env python3
from __future__ import annotations
"""
Event scraper for Koppla — Norrköping city platform.

Runs two Scrapy spiders:
  nkpg  — visit.norrkoping.se/se-och-gora/evenemangskalender  (city events, Swedish)
  orbi  — orbi.io/events?school=...                            (student events, LiU)

Then normalises the results and writes src/data/scrapedEvents.ts.

Usage:
  python scraper/event_scraper.py              # run both spiders
  python scraper/event_scraper.py --spider nkpg
  python scraper/event_scraper.py --spider orbi
  python scraper/event_scraper.py --from-json  # skip scraping, convert cached JSON
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

# ── Paths ────────────────────────────────────────────────────────────────────

SCRAPER_DIR = Path(__file__).parent
PROJECT_ROOT = SCRAPER_DIR.parent
OUTPUT_TS = PROJECT_ROOT / "src" / "data" / "scrapedEvents.ts"

# ── Category mapping ─────────────────────────────────────────────────────────
# Maps Swedish/English tags from scraped data to our EventCategory union type.

CATEGORY_MAP: Dict[str, str] = {
    # Music
    "musik": "music",
    "music": "music",
    "konsert": "music",
    "jazz": "music",
    "blues": "music",
    "opera": "music",
    "pop": "music",
    "rock": "music",
    "country": "music",
    "festival musik": "music",
    # Culture / Arts
    "teater": "culture",
    "theater": "culture",
    "konst": "culture",
    "museum": "culture",
    "utställning": "culture",
    "film/foto": "culture",
    "film": "culture",
    "litteratur/poesi": "culture",
    "föreläsning": "culture",
    "guidning": "culture",
    "lecture": "culture",
    "design/hantverk": "culture",
    "design": "culture",
    "demokrati": "culture",
    # Career
    "career": "career",
    "professional": "career",
    "networking": "career",
    "lunchföreläsning": "career",
    "it": "career",
    # Sports
    "sport och idrott": "sports",
    "sports": "sports",
    "sport": "sports",
    "idrott": "sports",
    "cirkus": "sports",
    # Food & Drink
    "mat": "food",
    "food": "food",
    "pub": "food",
    "pub på": "food",
    # Social / Student parties (Orbi events are largely social)
    "socialt": "social",
    "social": "social",
    "party": "social",
    "fest": "social",
    "sittning": "social",
    "gasque": "social",
    "pub quiz": "social",
    "pub kväll": "social",
    "barn och familj": "social",
    "familj": "social",
    "jul och nyår": "social",
    "vinterköping": "social",
    "vinterlov": "social",
    "stand-up": "social",
    "festival": "social",
    "loppis": "social",
    # Workshop
    "workshop": "workshop",
    "pyssel": "workshop",
    # Outdoor
    "utomhusarrangemang": "outdoor",
    "outdoor": "outdoor",
    "natur": "outdoor",
}

# Orbi title/summary keyword hints (since orbi events have no tags)
ORBI_KEYWORD_CATEGORY: List[Tuple[str, str]] = [
    # check title+summary substrings (lowercase)
    ("microsoft", "career"),
    ("lunchföreläsning med", "career"),
    ("career", "career"),
    ("cirkus", "social"),
    ("pub", "social"),
    ("party", "social"),
    ("sittning", "social"),
    ("gasque", "social"),
    ("fest ", "social"),
    ("kväll", "social"),
    ("musik", "music"),
    ("konsert", "music"),
    ("band", "music"),
    ("sport", "sports"),
    ("idrott", "sports"),
    ("mat", "food"),
    ("workshop", "workshop"),
    ("outdoor", "outdoor"),
    ("utomhus", "outdoor"),
]

VALID_CATEGORIES = {"music", "culture", "career", "sports", "food", "workshop", "social", "outdoor"}


def infer_category(tags: list[str], title: str, summary: str, source: str) -> str:
    text = f"{title} {summary}".lower()

    # Try tags first
    for tag in tags:
        t = tag.strip().lower()
        if t in CATEGORY_MAP:
            cat = CATEGORY_MAP[t]
            if cat in VALID_CATEGORIES:
                return cat

    # Fallback: keyword scan on title+summary
    for keyword, cat in ORBI_KEYWORD_CATEGORY:
        if keyword in text:
            return cat

    # Orbi default = social (student union events are predominantly social)
    if source == "orbi":
        return "social"

    return "culture"  # nkpg default


# ── Date parsing ─────────────────────────────────────────────────────────────

SWEDISH_MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "maj": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "okt": 10, "nov": 11, "dec": 12,
}


def parse_nkpg_date(date_str: str) -> Tuple[str, Optional[str]]:
    """
    Parse nkpg date strings like '18 nov', '21 nov - 10 jan 2027',
    '27 nov 2026 - 10 jan 2027'.
    Returns (startDateTime ISO, endDateTime ISO or None).
    Year defaults to current unless explicit.
    """
    if not date_str:
        now = datetime.now(timezone.utc)
        iso = now.strftime("%Y-%m-%dT12:00:00Z")
        return iso, None

    current_year = datetime.now().year
    date_str = date_str.strip().lower()

    # Range: "27 nov 2026 - 10 jan 2027" or "21 nov - 10 jan" or "9 - 30 nov"
    if " - " in date_str:
        parts = [p.strip() for p in date_str.split(" - ")]
        start_iso, _ = parse_nkpg_date(parts[0])
        end_iso, _ = parse_nkpg_date(parts[1])
        return start_iso, end_iso

    # Bare day range "9 - 30 nov" handled above by split(" - ")
    # Single date: "18 nov" or "18 nov 2026"
    tokens = date_str.split()
    if len(tokens) >= 2:
        try:
            day = int(tokens[0])
            month_abbr = tokens[1][:3]
            month = SWEDISH_MONTHS.get(month_abbr, 1)
            year = int(tokens[2]) if len(tokens) >= 3 else current_year
            dt = datetime(year, month, day, 12, 0, 0, tzinfo=timezone.utc)
            return dt.strftime("%Y-%m-%dT%H:%M:%SZ"), None
        except (ValueError, KeyError):
            pass

    # Fallback
    now = datetime.now(timezone.utc)
    return now.strftime("%Y-%m-%dT12:00:00Z"), None


def parse_orbi_date(date_str: str) -> Tuple[str, Optional[str]]:
    """Parse ISO 8601 datetime from orbi (e.g. '2026-11-24T16:00:00+01:00')."""
    if not date_str:
        return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), None
    try:
        # Strip tzinfo for uniform UTC representation — keep as-is (local time)
        dt = datetime.fromisoformat(date_str)
        return dt.strftime("%Y-%m-%dT%H:%M:%SZ"), None
    except ValueError:
        return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), None


# ── Location helpers ──────────────────────────────────────────────────────────

# Rough coordinates for known Norrköping/LiU venues
KNOWN_COORDS: Dict[str, Tuple[float, float]] = {
    "dalsgatan 15": (58.5876, 16.1792),
    "bråddgatan 34": (58.5873, 16.1835),
    "bråddgatan 26": (58.5872, 16.1835),
    "holmbrogränd": (58.5901, 16.1850),
    "södra promenaden 105": (58.5862, 16.1785),
    "kungsgatan 56": (58.5880, 16.1920),
    "teatertorget 1": (58.5875, 16.1890),
    "bredgatan 54": (58.5882, 16.1810),
    "holmengatan 4": (58.5905, 16.1850),
    "tunnbindaregatan 37": (58.5868, 16.1760),
    "prästgatan 14": (58.5890, 16.1830),
    "garvaregatan 4": (58.5898, 16.1860),
    "garvaregatan 15": (58.5895, 16.1865),
    "laxholmstorget": (58.5912, 16.1845),
    "holmentorget": (58.5905, 16.1850),
    "tyska torget": (58.5880, 16.1900),
    "strömparken": (58.5892, 16.1830),
    "kårhus kårallen": (58.5990, 16.1750),
    "kårhuset kollektivet": (58.5995, 16.1760),
    "kårhus ryds herrgård": (58.4020, 15.6250),
    "kårhuset trappan": (58.5992, 16.1755),
}

# Default coords for Norrköping city centre
NORRKOPING_CENTER = (58.5877, 16.1924)


def resolve_coords(location: str | None) -> tuple[float, float] | None:
    if not location or location == "$address":
        return None
    loc_lower = location.lower()
    for key, coords in KNOWN_COORDS.items():
        if key in loc_lower:
            return coords
    if any(w in loc_lower for w in ["norrköping", "norrköping", "nkpg"]):
        return NORRKOPING_CENTER
    return None


def clean_location(location: str | None) -> str:
    if not location or location.strip() == "$address":
        return ""
    return location.strip()


# ── ID generation ─────────────────────────────────────────────────────────────

def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = re.sub(r"[^\w\s-]", "", text.lower())
    text = re.sub(r"[\s_-]+", "-", text).strip("-")
    return text[:40]


def make_id(source: str, title: str, date: str, index: int) -> str:
    slug = slugify(title)
    return f"{source}-{slug}-{index:03d}"


# ── Normalise ─────────────────────────────────────────────────────────────────

def normalise(raw: dict, index: int) -> dict:
    source = raw.get("source", "nkpg")
    title = raw.get("title", "Untitled").strip()
    tags = raw.get("tags") or []
    if isinstance(tags, str):
        tags = []
    summary = raw.get("summary", "").strip()
    location = clean_location(raw.get("location"))
    url = raw.get("url", "")

    if source == "orbi":
        start_dt, end_dt = parse_orbi_date(raw.get("date", ""))
        organizer_type = "student"
        organizer = "LiU Student Union (Orbi)"
    else:
        start_dt, end_dt = parse_nkpg_date(raw.get("date", ""))
        organizer_type = "municipality"
        organizer = "Visit Norrköping"

    category = infer_category(tags, title, summary, source)
    coords = resolve_coords(location or raw.get("location"))

    is_free = any(t.lower().strip() == "gratis" for t in tags) if tags else False
    is_indoor = not any(t.lower() in ("utomhusarrangemang", "outdoor") for t in tags)

    event: dict = {
        "id": make_id(source, title, start_dt, index),
        "title": title,
        "description": summary,
        "category": category,
        "startDateTime": start_dt,
        "venue": location or "Norrköping",
        "address": location or "",
        "city": "Norrköping",
        "organizer": organizer,
        "organizerType": organizer_type,
        "price": 0,
        "isFree": is_free,
        "indoor": is_indoor,
        "status": "published",
        "isDemo": False,
        "source": "demo",  # keeps EventsContext happy (source: 'student'|'company'|'demo')
        "registrationUrl": url,
        "createdAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }

    if end_dt:
        event["endDateTime"] = end_dt
    if coords:
        event["coordinates"] = {"lat": coords[0], "lng": coords[1]}

    return event


# ── Scrapy runner ─────────────────────────────────────────────────────────────

def run_spider(spider_name: str) -> List[dict]:
    """Run a Scrapy spider and return parsed JSON output."""
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as f:
        output_file = f.name

    settings_module = str(SCRAPER_DIR / "scrapy_settings.py")

    cmd = [
        sys.executable, "-m", "scrapy", "runspider",
        str(SCRAPER_DIR / "spiders" / f"{spider_name}.py"),
        "-o", output_file,
        "--set", "ROBOTSTXT_OBEY=False",
        "--set", "CONCURRENT_REQUESTS_PER_DOMAIN=1",
        "--set", "DOWNLOAD_DELAY=0.8",
        "--set", "LOG_LEVEL=WARNING",
    ]

    print(f"  Running spider: {spider_name}...")
    result = subprocess.run(cmd, cwd=str(SCRAPER_DIR), capture_output=True, text=True)

    if result.returncode != 0:
        print(f"  [!] Spider {spider_name} error:\n{result.stderr[-2000:]}")
        return []

    try:
        with open(output_file, encoding="utf-8") as f:
            data = json.load(f)
        os.unlink(output_file)
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, FileNotFoundError):
        return []


# ── TypeScript writer ─────────────────────────────────────────────────────────

def events_to_ts(events: List[dict]) -> str:
    now = datetime.now().strftime("%Y-%m-%d %H:%M")
    lines = [
        "// AUTO-GENERATED — do not edit by hand.",
        f"// Generated: {now}  |  {len(events)} events",
        "// Run: python scraper/event_scraper.py",
        "",
        "import type { Event } from '../types';",
        "",
        "export const SCRAPED_EVENTS: Event[] = [",
    ]

    for ev in events:
        coords_str = ""
        if "coordinates" in ev:
            c = ev["coordinates"]
            coords_str = f"  coordinates: {{ lat: {c['lat']}, lng: {c['lng']} }},\n"

        end_dt_str = ev.get("endDateTime")
        reg_url_str = ev.get("registrationUrl", "")

        # json.dumps produces a properly escaped double-quoted JSON string literal.
        # TypeScript accepts double-quoted strings, so we use them directly.
        def q(s: object) -> str:
            return json.dumps(str(s))  # returns: "value with any chars safely escaped"

        lines.append("  {")
        lines.append(f"    id: {q(ev['id'])},")
        lines.append(f"    title: {q(ev['title'])},")
        lines.append(f"    description: {q(ev['description'])},")
        lines.append(f"    category: '{ev['category']}',")
        lines.append(f"    startDateTime: '{ev['startDateTime']}',")
        if end_dt_str:
            lines.append(f"    endDateTime: '{end_dt_str}',")
        lines.append(f"    venue: {q(ev['venue'])},")
        lines.append(f"    address: {q(ev['address'])},")
        lines.append(f"    city: {q(ev['city'])},")
        if coords_str:
            c = ev["coordinates"]
            lines.append(f"    coordinates: {{ lat: {c['lat']}, lng: {c['lng']} }},")
        lines.append(f"    organizer: {q(ev['organizer'])},")
        lines.append(f"    organizerType: '{ev['organizerType']}',")
        lines.append(f"    price: {ev['price']},")
        lines.append(f"    isFree: {str(ev['isFree']).lower()},")
        if reg_url_str:
            lines.append(f"    registrationUrl: {q(reg_url_str)},")
        lines.append(f"    indoor: {str(ev['indoor']).lower()},")
        lines.append(f"    status: 'published',")
        lines.append(f"    isDemo: false,")
        lines.append(f"    source: 'demo',")
        lines.append(f"    createdAt: '{ev['createdAt']}',")
        lines.append(f"    updatedAt: '{ev['updatedAt']}',")
        lines.append("  },")

    lines.append("];")
    lines.append("")
    return "\n".join(lines)


# ── Main ──────────────────────────────────────────────────────────────────────

def load_cached_json() -> tuple[List[dict], List[dict]]:
    """Load previously scraped JSON files if they exist."""
    nkpg_path = PROJECT_ROOT / "scraper" / "nkpg.json"
    orbi_path = PROJECT_ROOT / "scraper" / "orbi.json"

    nkpg_raw, orbi_raw = [], []
    if nkpg_path.exists():
        with open(nkpg_path, encoding="utf-8") as f:
            data = json.load(f)
            nkpg_raw = [{"source": "nkpg", **item} for item in data]
        print(f"  Loaded {len(nkpg_raw)} nkpg events from cache.")
    if orbi_path.exists():
        with open(orbi_path, encoding="utf-8") as f:
            data = json.load(f)
            orbi_raw = [{"source": "orbi", **item} for item in data]
        print(f"  Loaded {len(orbi_raw)} orbi events from cache.")
    return nkpg_raw, orbi_raw


def main():
    parser = argparse.ArgumentParser(description="Scrape Norrköping events → scrapedEvents.ts")
    parser.add_argument("--spider", choices=["nkpg", "orbi", "both"], default="both",
                        help="Which spider to run (default: both)")
    parser.add_argument("--from-json", action="store_true",
                        help="Skip scraping; convert cached scraper/nkpg.json + scraper/orbi.json")
    parser.add_argument("--max", type=int, default=0,
                        help="Limit total events written (0 = unlimited)")
    args = parser.parse_args()

    print("Koppla event scraper")
    print("=" * 40)

    nkpg_raw: List[dict] = []
    orbi_raw: List[dict] = []

    if args.from_json:
        nkpg_raw, orbi_raw = load_cached_json()
    else:
        if args.spider in ("nkpg", "both"):
            raw = run_spider("nkpg")
            nkpg_raw = [{"source": "nkpg", **item} for item in raw]
            print(f"  Got {len(nkpg_raw)} nkpg events.")
            # Cache for next time
            with open(SCRAPER_DIR / "nkpg.json", "w", encoding="utf-8") as f:
                json.dump(raw, f, ensure_ascii=False, indent=2)

        if args.spider in ("orbi", "both"):
            raw = run_spider("orbi")
            orbi_raw = [{"source": "orbi", **item} for item in raw]
            print(f"  Got {len(orbi_raw)} orbi events.")
            with open(SCRAPER_DIR / "orbi.json", "w", encoding="utf-8") as f:
                json.dump(raw, f, ensure_ascii=False, indent=2)

    # Merge: nkpg first, orbi second
    all_raw = nkpg_raw + orbi_raw

    # Deduplicate by title+date
    seen: set[str] = set()
    deduped: List[dict] = []
    for item in all_raw:
        key = f"{item.get('title', '').lower().strip()}|{item.get('date', '').strip()}"
        if key not in seen:
            seen.add(key)
            deduped.append(item)

    # Normalise
    events = [normalise(item, i) for i, item in enumerate(deduped)]

    # Sort by startDateTime ascending
    events.sort(key=lambda e: e["startDateTime"])

    if args.max > 0:
        events = events[:args.max]

    print(f"\n  Total events after dedup: {len(events)}")

    ts_content = events_to_ts(events)
    OUTPUT_TS.write_text(ts_content, encoding="utf-8")
    print(f"  Written: {OUTPUT_TS.relative_to(PROJECT_ROOT)}")
    print("\nDone. Import SCRAPED_EVENTS from src/data/scrapedEvents.ts")


if __name__ == "__main__":
    main()
