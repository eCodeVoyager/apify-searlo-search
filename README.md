# Searlo Search Results

Live search results as clean JSON for a list of queries. Pick **web, news, image or shopping results**, or the **full results page** with the AI overview, ads, related questions, related searches, videos and knowledge panel.

It calls the [Searlo](https://searlo.tech) API with **your own Searlo API key**, so you see every credit in your Searlo dashboard. New Searlo accounts get **3,000 free credits** and no card is needed.

## What you can use it for

- **Rank tracking:** where your pages appear for your keywords, up to the top 100.
- **SEO research:** related questions, related searches and AI overviews for a keyword list.
- **News monitoring:** the latest articles on your brand, competitors or topics.
- **Price research:** products, prices, merchants and ratings for a product list.
- **Datasets for AI:** fresh results to ground models and agents.

## How to use it

1. Create a Searlo account at [searlo.tech](https://searlo.tech) and copy your API key (it starts with `sk_`).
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

News items add `source` (the publisher) and `date`. Image items have `imageUrl`, `thumbnailUrl`, `width`, `height` and `sourceUrl`. Shopping items have `price`, `originalPrice`, `discount`, `merchant`, `shipping`, `rating`, `ratingCount` and `link`.

Full results page: one dataset item per query.

```json
{
    "query": "best crm for startups",
    "searchType": "resultsPage",
    "organic": [{ "position": 1, "title": "...", "link": "https://...", "snippet": "..." }],
    "aiOverview": { "text": "..." },
    "ads": [],
    "peopleAlsoAsk": [{ "question": "What is the easiest CRM to use?" }],
    "relatedSearches": [{ "query": "free crm for startups" }],
    "videos": [],
    "knowledgeGraph": null
}
```

If a query fails, the dataset gets one item with the `query` and the `error`, and the run continues with the next query.

## Pricing

A run has two costs:

- **Searlo credits**, billed to your Searlo API key:

    | Search type       | Credits                         |
    | ----------------- | ------------------------------- |
    | Web, news, images | 1 per 10 results                |
    | Shopping          | 1 per query (up to 55 products) |
    | Full results page | 3 per query                     |

    For example, 500 keywords with the top 30 web results each is 1,500 credits.

- **Apify platform usage** for the run itself, as with any Actor. The Actor runs in 256 MB by default and mostly waits on the API.

Searlo credits cost from $0.80 per 1,000 (5,000 credits for $3.99) down to $0.20 per 1,000 on the largest pack, so the example above costs between $0.30 and $1.20 in credits. Current prices: [searlo.tech/pricing](https://searlo.tech/pricing).

## Speed

Web search answers in about 1 second at the median (p90 about 2.5 seconds, measured September 2026). Rate limits and temporary errors are retried automatically, with the wait the API asks for.

## FAQ

**Do I need a Searlo account?** Yes. The Actor uses your Searlo API key and your credits. Sign up at [searlo.tech](https://searlo.tech); new accounts get 3,000 free credits.

**What happens when my credits run out?** The run stops with the message "Not enough Searlo credits" and keeps everything it saved so far. An invalid key stops the run the same way.

**How deep can I go?** Up to 100 web, news or image results per query, and up to 55 shopping products.

**Can I call it from my own code or another tool?** Yes, through the Apify API, or skip Apify and call the Searlo API directly. Searlo also has an n8n node, a LangChain package, Vercel AI SDK tools and a Dify plugin.

**Other Searlo Actors:** **Searlo Places and Reviews** (local businesses with their reviews) and **Searlo AI Answers** (answers from ChatGPT, Gemini, Copilot and others, with the sources they cite).

**Support:** hello@searlo.tech
