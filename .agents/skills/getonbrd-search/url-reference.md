# Get On Board URL Reference

- **Base URL**: `https://www.getonbrd.com`
- **Search Endpoint**: `https://www.getonbrd.com/jobs?utf8=%E2%9C%93&q=<query>`
- **Job Detail Pattern**: `https://www.getonbrd.com/jobs/<slug>`

## Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `q` | string | Keywords to search (e.g. `python`, `frontend`, `remote`) |
| `utf8` | string | Form encoding indicator (`✓`) |

## Response Structure

- **Search listing cards**: HTML cards representing job offers containing title, company name, location, posting date, and detail URL.
- **Job detail page**: Full HTML page with description blocks, salary information (if provided), and application instructions.
