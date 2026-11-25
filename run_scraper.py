"""
Runner: scrape LinkedIn jobs for Norrköping and write src/data/linkedinJobs.ts

Usage:
  python run_scraper.py                      # scrape up to 100 jobs (4 pages × 25)
  python run_scraper.py --pages 8            # scrape up to 200 jobs
  python run_scraper.py --keyword "developer" --pages 3
"""

import asyncio
import json
import sys
import time
from pathlib import Path
from datetime import datetime, timezone

from linkedin_scraper import scrape_jobs, fetch_job_detail

LOCATION = 'Norrköping'
OUT_PATH = Path(__file__).parent / 'src' / 'data' / 'linkedinJobs.ts'

args = sys.argv[1:]
keyword = args[args.index('--keyword') + 1] if '--keyword' in args else ''
max_pages = int(args[args.index('--pages') + 1]) if '--pages' in args else 4

# ─── Inference helpers ────────────────────────────────────────────────────────

def infer_category(title: str) -> str:
    t = title.lower()
    if any(w in t for w in ('intern', 'praktik', 'praktikant')): return 'internship'
    if any(w in t for w in ('thesis', 'examensarbete', 'exjobb')): return 'thesis'
    if any(w in t for w in ('junior', 'graduate', 'trainee')): return 'graduate'
    if any(w in t for w in ('part-time', 'deltid', 'student')): return 'student-job'
    return 'full-time'

def map_employment_type(li_type: str, title: str) -> str:
    t = title.lower()
    if any(w in t for w in ('intern', 'praktik')): return 'internship'
    if any(w in t for w in ('thesis', 'examensarbete')): return 'thesis'
    mapping = {
        'full-time': 'full-time',
        'part-time': 'part-time',
        'contract': 'contract',
        'internship': 'internship',
        'temporary': 'contract',
    }
    return mapping.get(li_type, 'full-time')

def infer_work_arrangement(work_remote: bool, location: str) -> str:
    if work_remote: return 'remote'
    loc = (location or '').lower()
    if 'hybrid' in loc: return 'hybrid'
    return 'on-site'

def infer_industry(company: str, title: str) -> str:
    s = ((company or '') + ' ' + (title or '')).lower()
    if any(w in s for w in ('tech', 'software', 'developer', 'it ', 'saas', 'cloud', 'data')): return 'Software & Technology'
    if any(w in s for w in ('design', 'creative', 'media', 'ux', 'ui')): return 'Design & Creative'
    if any(w in s for w in ('sustain', 'green', 'miljö', 'climate', 'energy')): return 'Sustainability'
    if any(w in s for w in ('engineer', 'industri', 'manufactur', 'production')): return 'Industrial Engineering'
    if any(w in s for w in ('consult',)): return 'Technology & Consulting'
    if any(w in s for w in ('hospital', 'restaur', 'hotel', 'food', 'café')): return 'Hospitality & Food'
    if any(w in s for w in ('health', 'vård', 'medical', 'nurse', 'clinic')): return 'Healthcare'
    if any(w in s for w in ('finance', 'bank', 'ekonomi', 'accounting')): return 'Finance'
    return 'Other'

def infer_experience_level(category: str) -> str:
    if category in ('student-job', 'internship', 'thesis'): return 'student'
    if category == 'graduate': return 'junior'
    return 'mid'

# ─── Convert to platform Job ──────────────────────────────────────────────────

def to_platform_job(raw: dict, detail: dict) -> dict:
    title   = raw.get('title') or ''
    company = detail.get('company_name') or raw.get('company') or ''
    urn     = raw.get('urn') or ''
    job_id  = raw.get('job_id') or (urn.split(':')[-1] if ':' in urn else '')

    description  = detail.get('description') or f'{title} at {company} in {LOCATION}.'
    listed_at    = detail.get('listed_at') or datetime.now(timezone.utc).isoformat()
    emp_type_raw = detail.get('emp_type') or ''
    work_remote  = detail.get('work_remote') or False
    apply_url    = detail.get('apply_url') or raw.get('apply_link') or f'https://www.linkedin.com/jobs/view/{job_id}'
    location     = raw.get('location') or LOCATION

    category         = infer_category(title)
    employment_type  = map_employment_type(emp_type_raw, title)
    work_arrangement = infer_work_arrangement(work_remote, location)
    industry         = infer_industry(company, title)
    experience_level = infer_experience_level(category)
    now = datetime.now(timezone.utc).isoformat()

    return {
        'id': f'li-{job_id}' if job_id else f'li-{abs(hash(title + company)) % 100000}',
        'title': title,
        'companyId': 'li-co-' + (company.lower().replace(' ', '-')[:20] or 'unknown'),
        'companyName': company,
        'description': description,
        'responsibilities': [],
        'requirements': [],
        'skills': [],
        'category': category,
        'employmentType': employment_type,
        'experienceLevel': experience_level,
        'workArrangement': work_arrangement,
        'industry': industry,
        'city': LOCATION,
        'datePublished': listed_at,
        'status': 'published',
        'source': 'imported',
        'isDemo': False,
        'applicationUrl': apply_url,
        'createdAt': now,
        'updatedAt': now,
    }

# ─── Main ─────────────────────────────────────────────────────────────────────

async def main():
    print(f'\nLinkedIn scraper — {LOCATION}')
    print(f'Keyword: "{keyword or "all"}" | Pages: {max_pages}\n')

    raw_jobs = await scrape_jobs(keywords=keyword, place=LOCATION, max_pages=max_pages)

    if not raw_jobs:
        print('No jobs returned. Check that the COOKIE in linkedin_scraper.py is still valid.')
        sys.exit(1)

    print(f'Scraped {len(raw_jobs)} jobs. Fetching details ({len(raw_jobs)} requests, ~2s each)…\n')

    loop = asyncio.get_event_loop()
    platform_jobs = []
    seen = set()

    for i, raw in enumerate(raw_jobs):
        job_id = raw.get('job_id') or ''
        title  = raw.get('title', '')[:45]
        print(f'  [{i+1}/{len(raw_jobs)}] {title:<45}', end=' ', flush=True)

        detail = {}
        if job_id:
            detail = await loop.run_in_executor(None, fetch_job_detail, job_id) or {}

        job = to_platform_job(raw, detail)
        company = job['companyName'] or '(unknown)'
        print(f'✓ {company}')

        if job['id'] not in seen:
            seen.add(job['id'])
            platform_jobs.append(job)

        if i < len(raw_jobs) - 1:
            await asyncio.sleep(1.2)

    print(f'\n{len(platform_jobs)} unique jobs ready.')

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    ts = (
        f"// Auto-generated by run_scraper.py\n"
        f"// Last updated: {datetime.now(timezone.utc).isoformat()}\n"
        f"// Location: {LOCATION} | Keyword: {keyword or 'all'} | Count: {len(platform_jobs)}\n"
        f"// DO NOT EDIT — re-run run_scraper.py to refresh\n\n"
        f"import type {{ Job }} from '../types';\n\n"
        f"export const LINKEDIN_JOBS: Job[] = {json.dumps(platform_jobs, indent=2, ensure_ascii=False)};\n"
    )
    OUT_PATH.write_text(ts, encoding='utf-8')
    print(f'Wrote to {OUT_PATH.relative_to(Path(__file__).parent)}\n')

if __name__ == '__main__':
    asyncio.run(main())
