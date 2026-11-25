"""
LinkedIn job scraping module - using the working crawler implementation
"""
import urllib.parse
import asyncio
import requests
from typing import Optional, List, Dict


# LinkedIn API credentials (from linkdn_crawler.py)
CSRF_TOKEN = 'ajax:1610501505062653120'
COOKIE = 'timezone=Europe/Stockholm; bcookie="v=2&3d4208a4-6e28-4bb0-8758-4017dea85525"; sdui_ver=sdui-flagship:0.2.6425+SduiFlagship0; bscookie="v=1&20251128121758d068f772-b040-4859-8f4a-ceb22dd61714AQGscN_NU6XZAmN53JzwQh450QwJJ1l6"; _uetsid=8f27f8f0e74a11f19d303b3d24371344; _uetvid=cf1ba280971011f1b3bf6b32015ee72a; aam_uuid=63002994992816003083069246147197604047; lidc="b=VB95:s=V:r=V:a=V:p=V:g=4638:u=466:x=1:i=1795445354:t=1795456006:v=2:sig=AQFTg6CDpZEyXYy8lbELDF6Ai6Nieep3"; li_sugr=4d7fa817-1154-4d8d-8dd4-db2b70519cde; li_theme=light; li_theme_set=app; UserMatchHistory=AQIuiP5cBvTpGwAAAaII4eAY4QqpDxgGJe-hwMfZYw2gfQNTG9juFQWmdcQYXnKEZ_YtGjqyzGltd6G_ZXcqfeJ7sxrDWMM1_1CVLX4zMCkJd-VJj0hmYHLqDg8tksH8oTfClHaIcsj81o6A1DnF2x-GZQInp74Zr8U0PMyzCQ_wnzAUUUm3iD6xR8hFCjnFLc2WJ2cpeBRdAgxd2g95LmJpuDwnxTprTMitBlLsDYlQPc2JVSqpx74p5kLfgkRxvOlbqkeUx3zIZ-USdymYs3OIUBnyYvZBixo6cgSSRomG7YUVgGqn1WuUihuF0ucRS7rbXjEMU3VIzPN_01ek10XQoDXK6faN81OhgbYumdt4S9tz9g; __cf_bm=Bc81DFKxNZRSViEY9c9qMube3bz0D0xy2b0tBnTNovI-1795445243.1522672-1.0.1.1-iE3qNYyRRp1PeWFLolwxQaxwhYiKzACR0ZVF3Wfcy19urHdv0Z4LpJIqCqlyofFhy1raPA7uyoA7NSGSOcyZtfk.07Sbi7bIbRuwwfvk3UlHiksyALlhDT.ZpoyRilko; li_mc=MTsyMTsxNzk1NDQ0OTA3OzI7MDIx3qNSq/AnKDlwztMZHwlyMMQAE7bmXEcIH73y84/QFIg=; AMCV_14215E3D5995C57C0A495C55%40AdobeOrg=-637568504%7CMCIDTS%7C20780%7CMCMID%7C63140535457243947513050916237354853124%7CMCAAMLH-1796049084%7C6%7CMCAAMB-1796049084%7C6G1ynYcLPuiQxYZrsz_pkqfLG9yMXBpb2zX5dvJdYQJzPXImdj0y%7CMCOPTOUT-1795451484s%7CNONE%7CMCCIDH%7C136702357%7CvVersion%7C5.1.1; _gcl_au=1.1.2014753976.1795444285; dfpfpt=d371c725b5364d91be2b3d9f183cde1a; fptctx2=AQHUzc6n86p3mPGzZEILDYo3mZS198b2IVHvdGIjoRsTTBkGgyLIXdP%252bSAqUaxZV96Y52XDLdafGbjiim%252bbJ%252f%252fxyKDSZclj%252f1wI4AOpC5zsnNTdBCsmXhKPZ9ZEeAEVRuNbmbrRtvk1g1A6l%252bJc3uXG9%252fDcwQHr%252fiawkQtxsumZzZLKZ23sV%252bqVyNIGoh9gQrh5hZKPCEvmFrmx5LdyTdljAhLgfOkqNFuzLgw50EVxQ9%252bvo1fqIb%252fW9YEej9UwUGm6beuZnCDaS001UOCpW53rrETrWJRKMMiWh5c8lW3yB%252fk7c%252f4GNT0gUgi7vLlS%252bgTUuldx3mxBPmMjmg%252fZFVTs45PIz9MAMiG%252bUMNhKvL9zJ%252fP105DupQ5fRF83lz%252fTZxY%253d; AnalyticsSyncHistory=AQIKmRuadYo_CwAAAaIEPVVRa6hnp9nvfox9dRPKnVP29fMz73rfq25eh6cDe3Xvt8IWdvRSn4lfw0E8fKDNqQ; lms_ads=AQE1cb7IKsiGOwAAAaIEPVe2QE7NURXDIyriog72iw44L1V7sL-oG7-7VRn5NOQX_Lw0VtB8sqSUt9sOhxir5T0nD1n-a0Ve; lms_analytics=AQE1cb7IKsiGOwAAAaIEPVe2QE7NURXDIyriog72iw44L1V7sL-oG7-7VRn5NOQX_Lw0VtB8sqSUt9sOhxir5T0nD1n-a0Ve; liap=true; JSESSIONID="ajax:1610501505062653120"; li_at=AQEDAUmESh8DKDcIAAABoc_Q3EIAAAGiKEnFvVYAqiMmoaYcGk7KiBTf01aD2pZxho-KUFy1tn-H2i0qHFbWgMgiKJk_jk5Yjk_g_7bBZx1F4xy-OnNhveOhF-vjGBawjQvh82fcxbn9PlvHBB9rJYS_; AMCVS_14215E3D5995C57C0A495C55%40AdobeOrg=1; lang=v=2&lang=en-us; g_state={"i_l":0}; s_tp=4383; s_ips=849; gpv_pn=www.linkedin.com%2Flearning%2F; s_tslv=1790680326812; li_alerts=e30=; _guid=7912be05-8a6f-4acc-8750-25619b2c4be7; li_gc=MTswOzE3ODg5OTA2MDI7MjswMjFDtA5GAOsdcRKW6fL8txV8b+fy/F2Dl2hcmqLfmd+rpw=='


def crawl_linkedin_api(url: str) -> Optional[Dict]:
    """Synchronous function to crawl LinkedIn API"""
    headers = {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36',
        'Accept': 'application/vnd.linkedin.normalized+json+2.1',
        'Referer': 'https://www.linkedin.com/search/results/people/?keywords=software%20engineer&origin=GLOBAL_SEARCH_HEADER&sid=crG',
        'x-li-lang': 'en_US',
        'x-restli-protocol-version': '2.0.0',
        'csrf-token': CSRF_TOKEN,
        'Cookie': COOKIE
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

