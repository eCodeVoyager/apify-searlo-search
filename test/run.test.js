import { describe, expect, it } from 'vitest';

import { run } from '../src/run.js';
import { createClient } from '../src/searlo.js';
import { routeFetch, runActor, silentLog } from './harness.js';

const organic = (page, n = 10) =>
    Array.from({ length: n }, (_, i) => ({
        position: (page - 1) * 10 + i + 1,
        title: `Result ${(page - 1) * 10 + i + 1}`,
        link: `https://example.com/${(page - 1) * 10 + i + 1}`,
        snippet: 'Snippet.',
    }));

async function execute(input, routes) {
    const { fetch, calls } = routeFetch(routes);
    const client = createClient({ apiKey: 'sk_test', fetch, sleep: async () => {} });
    const pushed = [];
    const result = await run({ input, client, pushData: async (items) => pushed.push(...items), log: silentLog });
    return { result, pushed, calls };
}

describe('search results', () => {
    it('web results, one item per result', async () => {
        const { pushed, calls } = await execute(
            { queries: ['best crm'], country: 'DE', language: 'de' },
            { '/search/web': () => [200, { organic: organic(1), nextPage: 2 }] },
        );
        expect(calls).toHaveLength(1);
        expect(calls[0].params).toEqual({ q: 'best crm', limit: '10', page: '1', gl: 'de', hl: 'de' });
        expect(pushed).toHaveLength(10);
        expect(pushed[0]).toEqual({
            query: 'best crm',
            searchType: 'web',
            page: 1,
            position: 1,
            title: 'Result 1',
            link: 'https://example.com/1',
            snippet: 'Snippet.',
        });
    });

    it('pages 10 at a time up to the requested count', async () => {
        const { pushed, calls } = await execute(
            { queries: ['q'], maxResultsPerQuery: 25 },
            {
                '/search/web': (url) => [200, { organic: organic(Number(url.searchParams.get('page'))), nextPage: 9 }],
            },
        );
        expect(calls.map((c) => c.params.page)).toEqual(['1', '2', '3']);
        expect(pushed).toHaveLength(25);
        expect(pushed.at(-1).position).toBe(25);
    });

    it('stops when there is no next page', async () => {
        const { calls, pushed } = await execute(
            { queries: ['q'], searchType: 'news', maxResultsPerQuery: 50 },
            {
                '/search/news': () => [200, { news: organic(1), nextPage: null }],
            },
        );
        expect(calls).toHaveLength(1);
        expect(pushed).toHaveLength(10);
    });

    it('a small count uses a small page', async () => {
        const { calls } = await execute(
            { queries: ['q'], searchType: 'images', maxResultsPerQuery: 3 },
            {
                '/search/images': () => [200, { images: organic(1, 3) }],
            },
        );
        expect(calls[0].path).toBe('/search/images');
        expect(calls[0].params.limit).toBe('3');
    });

    it('shopping is one call of up to 55 products', async () => {
        const { calls, pushed } = await execute(
            { queries: ['trail shoes'], searchType: 'shopping', maxResultsPerQuery: 100 },
            {
                '/search/shopping': () => [200, { success: true, shopping: organic(1, 7) }],
            },
        );
        expect(calls).toHaveLength(1);
        expect(calls[0].params).toEqual({ q: 'trail shoes', limit: '55' });
        expect(pushed).toHaveLength(7);
        expect(pushed[0].searchType).toBe('shopping');
    });

    it('the full results page is one item per query', async () => {
        const { calls, pushed } = await execute(
            { queries: ['best crm'], searchType: 'resultsPage', country: 'us' },
            {
                '/search/serp': () => [
                    200,
                    {
                        success: true,
                        organic: organic(1, 2),
                        aioverview: { text: 'Overview' },
                        peopleAlsoAsk: [{ question: 'What is a CRM?' }],
                        relatedSearches: [],
                        ads: [],
                        videos: [],
                        knowledgeGraph: null,
                    },
                ],
            },
        );
        expect(calls[0].params).toEqual({ q: 'best crm', gl: 'us' });
        expect(pushed).toEqual([
            {
                query: 'best crm',
                searchType: 'resultsPage',
                organic: organic(1, 2),
                aiOverview: { text: 'Overview' },
                ads: [],
                peopleAlsoAsk: [{ question: 'What is a CRM?' }],
                relatedSearches: [],
                videos: [],
                knowledgeGraph: null,
            },
        ]);
    });

    it('the AI overview can be switched off on the results page', async () => {
        const { calls } = await execute(
            { queries: ['best crm'], searchType: 'resultsPage', includeAiOverview: false },
            { '/search/serp': () => [200, { success: true, organic: [] }] },
        );
        expect(calls[0].params).toEqual({ q: 'best crm', aioverview: 'false' });
    });

    it('refuses a country that is not a two-letter code', async () => {
        await expect(execute({ queries: ['q'], country: 'New York' }, {})).rejects.toThrow(/two-letter code/);
    });

    it('records a failed query and carries on', async () => {
        const { pushed, result } = await execute(
            { queries: ['bad', 'good'] },
            {
                '/search/web': (url) =>
                    url.searchParams.get('q') === 'bad'
                        ? [400, { success: false, code: 'VALIDATION_ERROR', message: 'Search query is required' }]
                        : [200, { organic: organic(1, 1) }],
            },
        );
        expect(pushed[0]).toEqual({ query: 'bad', searchType: 'web', error: expect.stringMatching(/400/) });
        expect(pushed[1].title).toBe('Result 1');
        expect(result.statusMessage).toMatch(/1 queries failed/);
    });

    it('stops on a bad key', async () => {
        await expect(
            execute({ queries: ['q'] }, { '/search/web': () => [401, { success: false, message: 'Unauthorized' }] }),
        ).rejects.toThrow(/Invalid or missing Searlo API key/);
    });
});

describe('the actor end to end', () => {
    it('writes results to the dataset', async () => {
        const { code, items, requests } = await runActor({
            input: { apiKey: 'sk_e2e', queries: ['best crm'], maxResultsPerQuery: 2 },
            routes: { '/search/web': () => [200, { organic: organic(1, 2) }] },
        });
        expect(code).toBe(0);
        expect(items.map((i) => i.title)).toEqual(['Result 1', 'Result 2']);
        expect(requests[0].apiKey).toBe('sk_e2e');
    }, 60_000);
});
