"""
LinkedIn job scraping module - using the working crawler implementation
"""
import urllib.parse
import asyncio
import os
import requests
from typing import Optional, List, Dict


def _get_linkedin_credentials() -> tuple[str, str]:
    csrf_token = os.environ.get('LINKEDIN_CSRF_TOKEN')
    cookie = os.environ.get('LINKEDIN_COOKIE')
    if not csrf_token or not cookie:
        raise RuntimeError(
            'Set LINKEDIN_CSRF_TOKEN and LINKEDIN_COOKIE environment variables before scraping.'
        )
    return csrf_token, cookie


def crawl_linkedin_api(url: str) -> Optional[Dict]:
    """Synchronous function to crawl LinkedIn API"""
    csrf_token, cookie = _get_linkedin_credentials()
    headers = {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
        'Accept': 'application/vnd.linkedin.normalized+json+2.1',
        'Referer': 'https://www.linkedin.com/search/results/people/?keywords=software%20engineer&origin=GLOBAL_SEARCH_HEADER&sid=crG',
        'x-li-lang': 'en_US',
        'x-restli-protocol-version': '2.0.0',
        'csrf-token': csrf_token,
        'Cookie': cookie
    }
    
    try:
        response = requests.get(url, headers=headers)
        
        if response.status_code == 200:
            data = response.json()
            return data
        else:
            return None
    except Exception as e:
        return None


def is_job(obj):
    """Check if object is a job posting"""
    if '$type' not in obj or obj['$type'] != 'com.linkedin.voyager.dash.jobs.JobPosting':
        return False
    return True


def fetch_job_detail(job_id: str) -> Optional[Dict]:
    """Fetch full job detail: description text, listedAt, employmentStatus, applyUrl."""
    url = f'https://www.linkedin.com/voyager/api/jobs/jobPostings/{job_id}'
    data = crawl_linkedin_api(url)
    if not data:
        return None
    d = data.get('data', {})

    # Description text
    desc_text = ''
    desc = d.get('description', {})
    if isinstance(desc, dict):
        desc_text = desc.get('text', '')

    # Real posted timestamp (ms) → ISO string
    listed_at_ms = d.get('listedAt') or d.get('originalListedAt')
    listed_at_iso = None
    if listed_at_ms:
        from datetime import datetime, timezone
        listed_at_iso = datetime.fromtimestamp(listed_at_ms / 1000, tz=timezone.utc).isoformat()

    # Employment type
    employment_status = d.get('employmentStatus', '')  # e.g. urn:li:fs_employmentStatus:FULL_TIME
    emp_type = employment_status.split(':')[-1].lower().replace('_', '-') if employment_status else ''

    # Work remote
    work_remote = d.get('workRemoteAllowed', False)

    # Direct apply URL (company site) if available, otherwise LinkedIn URL
    apply_method = d.get('applyMethod', {})
    apply_url = (
        apply_method.get('companyApplyUrl')
        or apply_method.get('easyApplyUrl')
        or f'https://www.linkedin.com/jobs/view/{job_id}'
    )

    # Company name from included
    company_name = ''
    for obj in data.get('included', []):
        if obj.get('$type') in (
            'com.linkedin.voyager.organization.Company',
            'com.linkedin.voyager.dash.organization.Company',
        ) and obj.get('name'):
            company_name = obj['name']
            break

    return {
        'description': desc_text,
        'listed_at': listed_at_iso,
        'emp_type': emp_type,
        'work_remote': work_remote,
        'apply_url': apply_url,
        'company_name': company_name,
    }


def find_place(place: str) -> Optional[str]:
    """Find place URN"""
    url = (
        "https://www.linkedin.com/voyager/api/graphql"
        "?variables=(keywords:" + place + ",query:(typeaheadFilterQuery:(geoSearchTypes:"
        "List(POSTCODE_1,POSTCODE_2,POPULATED_PLACE,ADMIN_DIVISION_1,ADMIN_DIVISION_2,"
        "COUNTRY_REGION,MARKET_AREA,COUNTRY_CLUSTER)),typeaheadUseCase:JOBS),type:GEO)"
        "&queryId=voyagerSearchDashReusableTypeahead.54529a68d290553c6f24e28ab3448654"
    )

    data = crawl_linkedin_api(url)
    if data:
        included = data.get('included', [])
        if included:
            return included[0]['entityUrn'].split(':')[-1]

    return None


async def scrape_jobs(keywords: str, place: str, max_pages: int = 4) -> List[Dict]:
    """
    Scrape LinkedIn jobs based on keywords and location.
    Async wrapper around the synchronous crawler.
    
    Args:
        keywords: Job search keywords
        place: City/location name
        max_pages: Maximum number of pages to scrape
    
    Returns:
        List of job dictionaries with 'title', 'urn', 'company', 'location' fields
    """
    # Run synchronous operations in thread pool to avoid blocking
    loop = asyncio.get_event_loop()
    
    # Find place URN
    place_encoded = urllib.parse.quote(place)
    place_urn = await loop.run_in_executor(None, find_place, place_encoded)
    
    if place_urn is None:
        return []
    
    jobs = []
    count = 0
    old_count = 0
    page_size = 25
    keywords_encoded = urllib.parse.quote(keywords)
    
    for page in range(max_pages):
        keywords_part = f"keywords:{keywords_encoded}," if keywords_encoded else ""
        url = (
            "https://www.linkedin.com/voyager/api/voyagerJobsDashJobCards"
            "?decorationId=com.linkedin.voyager.dash.deco.jobs.search.JobSearchCardsCollection-220"
            f"&count={page_size}"
            "&q=jobSearch"
            f"&query=(origin:JOB_SEARCH_PAGE_SEARCH_BUTTON,{keywords_part}"
            f"locationUnion:(geoId:{place_urn}),"
            "spellCorrectionEnabled:true)"
            f"&start={count}"
        )
        
        # Run synchronous request in thread pool
        data = await loop.run_in_executor(None, crawl_linkedin_api, url)
        
        old_count = count
        if data:
            included = data.get('included', [])

            # Build job_id → company name from JobPostingCard.primaryDescription
            # Each job appears twice — once empty, once populated; keep the non-empty value
            import re as _re
            card_company = {}
            card_location = {}
            for obj in included:
                if obj.get('$type') == 'com.linkedin.voyager.dash.jobs.JobPostingCard':
                    urn = obj.get('entityUrn', '')
                    m = _re.search(r'fsd_jobPostingCard:\((\d+)', urn)
                    if m:
                        jid = m.group(1)
                        pd = obj.get('primaryDescription', {})
                        text = pd.get('text', '') if isinstance(pd, dict) else str(pd or '')
                        if text:
                            card_company[jid] = text
                        sd = obj.get('secondaryDescription', {})
                        sec = sd.get('text', '') if isinstance(sd, dict) else str(sd or '')
                        if sec:
                            card_location[jid] = sec

            for obj in included:
                if is_job(obj):
                    job_title = obj.get('title', '')
                    job_urn = obj.get('entityUrn', '')
                    job_id = job_urn.split(':')[-1] if ':' in job_urn else ''

                    company_name = card_company.get(job_id, '')
                    location = card_location.get(job_id, '') or obj.get('formattedLocation', '') or obj.get('location', '')
                    
                    # Construct LinkedIn job URL from URN
                    apply_link = f"https://www.linkedin.com/jobs/view/{job_id}" if job_id else ''
                    
                    # Only add job if we have at least a title
                    if job_title:
                        jobs.append({
                            'title': job_title,
                            'urn': job_urn,
                            'job_id': job_id,
                            'company': company_name if company_name else None,
                            'location': location if location else None,
                            'apply_link': apply_link,
                            'description': None,
                            'image': None
                        })
            
            count = count + page_size
        
        if old_count == count:
            break
        
        # Small delay to avoid rate limiting
        await asyncio.sleep(1)
    
    return jobs

