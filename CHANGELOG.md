# Changelog

## 0.2.0 (2026-10-24)

First public release.

- New input `includeAiOverview` (full results page, default on): switch it off to skip the AI overview and the render cost it can add.
- Removed the `device` input. The API returns the desktop layout for every device, so the option did nothing.
- A country that is not a two-letter code is refused before any call: the API takes a country only, never a city or state.
- No credit prices in the input form or README any more; they link to https://searlo.tech/pricing instead.
- Full results page: the README now shows organic results with `url` (the API's field), not `link`.
- Signup and top-up messages link to the Searlo dashboard.

## 0.1.0 (2026-10-04)

Built, never published.
