# Cubisima Empleos Reference

- **Base URL**: `https://www.cubisima.com`
- **Offers Listing**: `https://www.cubisima.com/empleos/ofertas/`
- **Filtered Listing**: `https://www.cubisima.com/empleos/ofertas/<query>/` (spaces become `_`, e.g. `recursos_humanos`)
- **Pagination**: append `?page=<n>`
- **Detail API**: `https://www.cubisima.com/empleos/empleo-api/<guid>` where guid looks like `40161!1`
- **Public Offer Pattern**: `https://www.cubisima.com/empleos/ofertas/<category>/<municipio>-<provincia>/<guid>`

## Listing markup

Offers are server-rendered inside `#scrollableJobs` as:

- `div.card.job-listing` with `id="<guid>"`
- `h5.card-title` for the title
- `i.fa-building` followed by `span.fw-bold.text-dark` for the company
- `i.fa-map-marker-alt` followed by the location text
- `i.fa-clock` followed by the relative date (`Hoy`, `Ayer`, ...)

## Detail markup

The public offer page fills its fields via JavaScript from the detail API. The API returns:

```json
{ "data": { "Plaza": "...", "CodigoEntidad": "...", "Detalles": "...", "Requisitos": "...", "SalarioText": "..." } }
```
