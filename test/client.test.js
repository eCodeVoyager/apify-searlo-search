import { describe, expect, it } from 'vitest';

import { createClient, DEFAULT_BASE_URL, isFatal, SearloError } from '../src/searlo.js';
import { routeFetch } from './harness.js';

const noSleep = async () => {};

describe('Searlo client', () => {
    it('sends the key and the parameters, and skips empty ones', async () => {
        const { fetch, calls } = routeFetch({ '/search/web': () => [200, { organic: [] }] });
        const client = createClient({ apiKey: ' sk_test ', fetch, baseUrl: DEFAULT_BASE_URL });
        await client.get('/search/web', { q: 'best crm', limit: 10, gl: undefined, hl: '' });
        expect(calls[0].params).toEqual({ q: 'best crm', limit: '10' });
        expect(new Headers(calls[0].init.headers).get('x-api-key')).toBe('sk_test');
        expect(client.calls()).toBe(1);
    });

    it('refuses to start without a key', () => {
        expect(() => createClient({ apiKey: '  ' })).toThrow(/Searlo API key/);
    });

    it('retries a rate limit, honouring Retry-After', async () => {
        let n = 0;
        const waits = [];
        const { fetch } = routeFetch({
            '/search/web': () => {
                n += 1;
                return n === 1
                    ? [429, { success: false, message: 'slow down' }, { 'retry-after': '2' }]
                    : [200, { ok: 1 }];
            },
        });
        const client = createClient({ apiKey: 'sk', fetch, sleep: async (ms) => waits.push(ms) });
        await expect(client.get('/search/web')).resolves.toEqual({ ok: 1 });
        expect(waits).toEqual([2000]);
    });

    it('retries a retryable 503, then gives up with the API message', async () => {
        const { fetch, calls } = routeFetch({
            '/search/ai': () => [
                503,
                { success: false, code: 'UPSTREAM_UNAVAILABLE', message: 'Try again.', retryable: true },
            ],
        });
        const client = createClient({ apiKey: 'sk', fetch, sleep: noSleep, maxRetries: 2 });
        const error = await client.get('/search/ai').catch((e) => e);
        expect(error).toBeInstanceOf(SearloError);
        expect(error.message).toMatch(/503: Try again/);
        expect(error.code).toBe('UPSTREAM_UNAVAILABLE');
        expect(calls).toHaveLength(3);
    });

    it('does not retry a 503 the API marks as not retryable', async () => {
        const { fetch, calls } = routeFetch({
            '/search/ai': () => [
                503,
                { success: false, code: 'SERVICE_UNAVAILABLE', message: 'Off.', retryable: false },
            ],
        });
        const client = createClient({ apiKey: 'sk', fetch, sleep: noSleep });
        await expect(client.get('/search/ai')).rejects.toThrow(/Off/);
        expect(calls).toHaveLength(1);
    });

    it.each([
        [401, /Invalid or missing Searlo API key/],
        [402, /Not enough Searlo credits/],
    ])('treats %i as fatal', async (status, message) => {
        const { fetch, calls } = routeFetch({ '/search/web': () => [status, { success: false, message: 'x' }] });
        const client = createClient({ apiKey: 'sk', fetch, sleep: noSleep });
        const error = await client.get('/search/web').catch((e) => e);
        expect(error.message).toMatch(message);
        expect(isFatal(error)).toBe(true);
        expect(calls).toHaveLength(1);
    });

    it('turns repeated network failures into a SearloError', async () => {
        const fetch = async () => {
            throw new TypeError('fetch failed');
        };
        const client = createClient({ apiKey: 'sk', fetch, sleep: noSleep, maxRetries: 1 });
        await expect(client.get('/search/web')).rejects.toThrow(/Network error/);
    });
});
