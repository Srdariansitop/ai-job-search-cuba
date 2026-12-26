# Get On Board URL Reference

- **Base URL**: `https://www.getonbrd.com`
- **Search API**: `https://www.getonbrd.com/api/v0/search/jobs?query=<q>&per_page=<n>&page=<n>&expand=["company","seniority","modality"]`
  - `query` may be empty (all jobs). `per_page` up to 50 works. `meta.total_pages` gives the last page.
  - Without `expand`, `company`/`seniority`/`modality` are only `{ id, type }` references.
- **Job detail page**: `https://www.getonbrd.com/jobs/<id>` (redirects to `/jobs/<category>/<id>`). Contains a schema.org `JobPosting` in `<script type="application/ld+json">` (`@graph`).
- **Not public**: `/api/v0/jobs/<id>` returns 401.

## Search API fields used (`data[].attributes`)

| Field | Notes |
|---|---|
| `title` | Clean title (no company/location mixed in) |
| `company.data.attributes.name` | With `expand` |
| `remote_modality` | `fully_remote`, `remote_local` (remote from the company's country only), `hybrid`, `no_remote` |
| `countries` | e.g. `["Remote"]`, `["Chile"]` |
| `published_at` | Epoch **seconds** |
| `seniority.data.attributes.name` | With `expand`: e.g. `Junior`, `Semi Senior`, `Senior` |
| `min_salary` / `max_salary` | USD per month, often null |
| `links.public_url` | Offer page |

## JSON-LD fields used (detail)

`title`, `description` (HTML), `datePosted`, `hiringOrganization.name`, `jobLocationType` (`TELECOMMUTE`), `applicantLocationRequirements[].name` (eligible countries).
