# CubaJobs.net Reference

- **Base URL**: `https://cubajobs.net`
- **Search Endpoint**: `https://cubajobs.net/buscar-trabajo/?search_keywords=<query>`
- **Pagination**: append `&cj_job_page=<n>`
- **Job Detail Pattern**: `https://cubajobs.net/job/<slug>/`

## Listing markup

Offers are server-rendered as `li.cj-feed-card` with:

- `a.cj-feed-card-link[href]` for the job URL
- `h2` (title, often inside `span.cj-feed-title-link`)
- `p.cj-feed-company` for the company
- `span.cj-feed-location` for the location
- `span.cj-feed-employment` for the job type / remote flag
- `time[datetime]` for the publication date when present

## Detail markup

- `h1` for the title, with the job type in `span.job-type`
- `.company-info h4 strong` for the company (fallback: `img.company_logo[alt]`)
- `span.location` for the location
- `time[datetime]` for the publication date
- `div.job_description` for the full description (may contain nested divs)
