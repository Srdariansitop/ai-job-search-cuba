# Himalayas API Reference

- **Base Endpoint**: `https://himalayas.app/jobs/api`
- **Pagination**: Supports cursor-based pagination (`?cursor=...`). **Note: the API hard-cap is 20 results per page**, regardless of the `limit` parameter sent.
- **Search Query**: The `?q=<keyword>` parameter is **ignored by the API**; all keyword filtering is done locally after fetching results.
- **Job Object Schema**:
  - `title`: string
  - `companyName`: string
  - `companySlug`: string
  - `employmentType`: string
  - `locationRestrictions`: array of strings (e.g., `["United States"]` or empty for worldwide)
  - `description`: HTML string
  - `pubDate`: timestamp
  - `applicationLink`: URL string
  - `guid`: URL string
- **Seniority field**: `seniority?: string[]` — contains values like `["Junior"]`, `["Senior"]`, `["Mid-level"]`, etc.
