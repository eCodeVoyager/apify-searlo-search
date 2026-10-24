import { isFatal } from './searlo.js';
import { clampInt, cleanList, text } from './util.js';

/** Endpoint, result key and page size per search type. */
const TYPES = {
    web: { path: '/search/web', key: 'organic', pageSize: 10, paged: true },
    news: { path: '/search/news', key: 'news', pageSize: 10, paged: true },
    // The API serves image results up to about the 200th.
    images: { path: '/search/images', key: 'images', pageSize: 10, paged: true, maxOffset: 200 },
    shopping: { path: '/search/shopping', key: 'shopping', pageSize: 55, paged: false },
    resultsPage: { path: '/search/serp' },
};
const MAX_PAGES = 10;

async function listResults(client, cfg, { query, searchType, maxResults, gl, hl }) {
    const results = [];
    if (!cfg.paged) {
        const body = await client.get(
            cfg.path,
            { q: query, limit: Math.min(maxResults, cfg.pageSize), gl, hl },
            { timeoutMs: 90_000 },
        );
        for (const item of body[cfg.key] ?? []) results.push({ query, searchType, page: 1, ...item });
        return results.slice(0, maxResults);
    }
    // A fixed page size keeps the pages aligned: page N starts at result (N - 1) * limit + 1.
    const limit = Math.min(cfg.pageSize, maxResults);
    for (let page = 1; results.length < maxResults && page <= MAX_PAGES; page++) {
        if (cfg.maxOffset && (page - 1) * limit > cfg.maxOffset) break;
        const body = await client.get(cfg.path, { q: query, limit, page, gl, hl }, { timeoutMs: 60_000 });
        const batch = Array.isArray(body[cfg.key]) ? body[cfg.key] : [];
        for (const item of batch) {
            if (results.length < maxResults) results.push({ query, searchType, page, ...item });
        }
        if (batch.length < limit || body.nextPage === null) break;
    }
    return results;
}

async function resultsPage(client, { query, gl, hl, aiOverview }) {
    // aioverview defaults to true on the API; send it only to switch it off.
    const params = { q: query, gl, hl, aioverview: aiOverview ? undefined : false };
    const body = await client.get('/search/serp', params, { timeoutMs: 120_000 });
    return [
        {
            query,
            searchType: 'resultsPage',
            organic: body.organic ?? [],
            aiOverview: body.aioverview ?? null,
            ads: body.ads ?? [],
            peopleAlsoAsk: body.peopleAlsoAsk ?? [],
            relatedSearches: body.relatedSearches ?? [],
            videos: body.videos ?? [],
            knowledgeGraph: body.knowledgeGraph ?? null,
        },
    ];
}

/**
 * Search results for each query. Web, news, image and shopping results give
 * one dataset item per result; the full results page gives one item per query.
 * Each API call is billed in Searlo credits to the user's key; the price per
 * call is on https://searlo.tech/pricing (web, news and images are billed per
 * page of up to 10, shopping and the results page per query).
 */
export async function run({ input, client, pushData, log }) {
    const queries = cleanList(input.queries);
    if (queries.length === 0) throw new Error('Add at least one search query.');

    const searchType = Object.hasOwn(TYPES, input.searchType) ? input.searchType : 'web';
    const maxResults = clampInt(input.maxResultsPerQuery, 10, 1, 100);
    const gl = text(input.country)?.toLowerCase();
    const hl = text(input.language)?.toLowerCase();
    // The API takes a country code only: a city or state is not available.
    if (gl && !/^[a-z]{2}$/.test(gl)) {
        throw new Error(`Country must be a two-letter code such as us or de, not "${input.country}".`);
    }
    const aiOverview = input.includeAiOverview !== false;

    let items = 0;
    let failed = 0;
    for (const query of queries) {
        let results;
        try {
            results =
                searchType === 'resultsPage'
                    ? await resultsPage(client, { query, gl, hl, aiOverview })
                    : await listResults(client, TYPES[searchType], { query, searchType, maxResults, gl, hl });
        } catch (error) {
            if (isFatal(error)) throw error;
            failed++;
            log.warning(`"${query}" failed: ${error.message}`);
            results = [{ query, searchType, error: error.message }];
        }
        log.info(`"${query}": ${results.length} items`);
        if (results.length > 0) await pushData(results);
        items += results.length;
    }

    const failures = failed ? `, ${failed} queries failed` : '';
    return {
        items,
        statusMessage: `Done: ${items} items from ${queries.length} queries${failures}. Searlo API calls: ${client.calls()}.`,
    };
}
