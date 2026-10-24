# Searlo Search Results

Live search results as clean JSON for a list of queries. Pick **web, news, image or shopping results**, or the **full results page** with the AI overview, ads, related questions, related searches, videos and knowledge panel.

It calls the [Searlo API](https://searlo.tech) with **your own Searlo API key**, so every credit shows up in your Searlo dashboard. [Sign up](https://dashboard.searlo.tech/auth) to get a key: new accounts get free credits and no card is needed.

## What you can use it for

- **Rank tracking:** where your pages appear for your keywords, up to the top 100.
- **SEO research:** related questions, related searches and AI overviews for a keyword list.
- **News monitoring:** the latest articles on your brand, competitors or topics.
- **Price research:** products, prices, merchants and ratings for a product list.
- **Datasets for AI:** fresh results to ground models and agents.

## How to use it

1. Create a Searlo account at [dashboard.searlo.tech](https://dashboard.searlo.tech/auth) and copy your API key (it starts with `sk_`).
2. Paste the key into **Searlo API key**. Apify stores it encrypted.
3. Add your **search queries**, one per line.
4. Choose the **search type** and **results per query**. Set a country and language if you need local results.
5. Click **Start**. Download the results as JSON, CSV, Excel or HTML, or read them through the Apify API.

## Input example

```json
{
    "apiKey": "sk_...",
    "queries": ["best crm for startups", "crm for real estate agents"],
    "searchType": "web",
    "maxResultsPerQuery": 30,
    "country": "us",
    "language": "en"
}
```

| Input                | What it does                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `apiKey`             | Your Searlo API key. Required.                                                                                               |
| `queries`            | Search queries, one per line. Required.                                                                                      |
| `searchType`         | `web` (default), `news`, `images`, `shopping` or `resultsPage` (the full results page).                                      |
| `maxResultsPerQuery` | 1 to 100 (default 10). Web, news and images are fetched 10 at a time; shopping returns up to 55. Not used for `resultsPage`. |
| `includeAiOverview`  | `resultsPage` only, default `true`. Turn it off to skip the AI overview and its render cost.                                 |
| `country`            | Two-letter country code, for example `us` or `de`. Country only: city- and state-level locations are not available.          |
| `language`           | Language code, for example `en` or `de`.                                                                                     |

## Output examples

Web, news, image and shopping results: one dataset item per result.

```json
{
    "query": "best crm for startups",
    "searchType": "web",
    "page": 1,
    "position": 1,
    "title": "The 10 best CRMs for startups in 2026",
    "link": "https://example.com/best-crm",
    "snippet": "We compared pricing, setup time and integrations.",
    "domain": "example.com",
    "date": "2026-09-12"
}
```

News items have `title`, `link`, `snippet`, `source` (the publisher), `date` and `thumbnail`. Image items have `imageUrl`, `thumbnailUrl`, `width`, `height`, `source` and `sourceUrl`. Shopping items have `price`, `originalPrice`, `discount`, `merchant`, `shipping`, `returns`, `rating`, `ratingCount`, `thumbnail` and `link`.

Full results page: one dataset item per query. Organic results carry their address in `url`.

```json
{
    "query": "best crm for startups",
    "searchType": "resultsPage",
    "organic": [{ "position": 1, "title": "...", "url": "https://...", "domain": "...", "snippet": "..." }],
    "aiOverview": { "text": "...", "markdown": "...", "sources": [{ "title": "...", "url": "https://..." }] },
    "ads": [],
    "peopleAlsoAsk": [{ "question": "What is the easiest CRM to use?" }],
    "relatedSearches": [{ "query": "free crm for startups" }],
    "videos": [],
    "knowledgeGraph": null
}
```

If a query fails, the dataset gets one item with the `query` and the `error`, and the run continues with the next query.

## Pricing

The Actor itself is free. A run has two costs:

- **Searlo credits**, billed to your Searlo API key. Web, news and image results are billed per page of up to 10 results, shopping per query, and the full results page per query (more when the AI overview has to be rendered; switch `includeAiOverview` off to skip it). Failed calls are refunded. Credits per call and pack prices: [searlo.tech/pricing](https://searlo.tech/pricing).
- **Apify platform usage** for the run itself, as with any Actor. The Actor runs in 256 MB by default and mostly waits on the API, so this is small.

## Speed

Web search answers in about 1 second at the median (p90 about 2.5 seconds, measured September 2026). The full results page takes longer, because it is read from a real browser. Rate limits and temporary errors are retried automatically, with the wait the API asks for.

## FAQ

**Do I need a Searlo account?** Yes. The Actor uses your Searlo API key and your credits. [Sign up](https://dashboard.searlo.tech/auth); new accounts get free credits.

**What happens when my credits run out?** The run stops with the message "Not enough Searlo credits" and keeps everything it saved so far. An invalid key stops the run the same way.

**How deep can I go?** Up to 100 web, news or image results per query (Google serves about 200 images per query), and up to 55 shopping products.

**Can I get results for a city?** No. Google no longer localizes results by city parameter, so the API takes a country code and refuses city or state locations rather than return results from somewhere else.

**Can I call it from my own code or another tool?** Yes, through the Apify API, or skip Apify and call the [Searlo API](https://searlo.tech/docs) directly. Searlo also has an n8n node, a LangChain package, Vercel AI SDK tools and a Dify plugin.

**Other Searlo Actors:** **Searlo Places and Reviews** (local businesses with their reviews) and **Searlo AI Answers** (answers from ChatGPT, Gemini, Copilot and others, with the sources they cite).

**Support:** hello@searlo.tech · [API docs](https://searlo.tech/docs)

Searlo is independent and not affiliated with or endorsed by Google LLC. All trademarks belong to their owners.
