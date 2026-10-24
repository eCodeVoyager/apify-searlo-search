/**
 * Minimal client for the Searlo API, with retries for rate limits and
 * temporary errors. Every call sends the user's own API key, so credits are
 * billed to the user's Searlo account.
 */

export const DEFAULT_BASE_URL = 'https://api.searlo.tech/api/v1';

export class SearloError extends Error {
    constructor(message, { status, code, retryable = false } = {}) {
        super(message);
        this.name = 'SearloError';
        this.status = status;
        this.code = code;
        this.retryable = retryable;
    }
}

/** 401 and 402 stop the whole run: no later request can succeed. */
export const isFatal = (error) => error instanceof SearloError && (error.status === 401 || error.status === 402);

const parse = (text) => {
    try {
        const body = text ? JSON.parse(text) : {};
        return body && typeof body === 'object' ? body : { data: body };
    } catch {
        return { message: text.slice(0, 500) };
    }
};

const toError = (status, body) => {
    let message = String(body.message ?? body.error ?? `HTTP ${status}`);
    if (status === 401) message = 'Invalid or missing Searlo API key. Check the "Searlo API key" input.';
    else if (status === 402) {
        message = `Not enough Searlo credits: ${message} Top up at https://dashboard.searlo.tech/credits.`;
    }
    return new SearloError(`Searlo API error ${status}: ${message}`, {
        status,
        code: body.code ?? body.errorCode,
        retryable: status === 429 || body.retryable === true,
    });
};

const shouldRetry = (status, body) => {
    if (status === 429 || body.retryable === true) return true;
    if (body.retryable === false) return false;
    return status === 502 || status === 503 || status === 504;
};

const waitMs = (response, attempt) => {
    const header = Number(response?.headers?.get('retry-after'));
    if (Number.isFinite(header) && header > 0) return Math.min(header, 60) * 1000;
    return Math.min(1000 * 2 ** attempt, 15_000);
};

/**
 * @param {object} options
 * @param {string} options.apiKey The user's Searlo API key.
 * @param {string} [options.baseUrl] API base URL (the SEARLO_API_BASE_URL environment variable, or the public API).
 * @param {typeof fetch} [options.fetch]
 * @param {number} [options.maxRetries]
 * @param {(ms: number) => Promise<void>} [options.sleep]
 */
export function createClient({
    apiKey,
    baseUrl = process.env.SEARLO_API_BASE_URL || DEFAULT_BASE_URL,
    fetch = globalThis.fetch,
    maxRetries = 3,
    sleep = (ms) =>
        new Promise((resolve) => {
            setTimeout(resolve, ms);
        }),
} = {}) {
    if (!apiKey || !String(apiKey).trim()) {
        throw new SearloError(
            'No Searlo API key. Add yours in the "Searlo API key" input. Sign up at https://dashboard.searlo.tech/auth (new accounts get free credits, no card needed).',
        );
    }
    const root = baseUrl.replace(/\/+$/, '');
    let calls = 0;

    async function get(path, params = {}, { timeoutMs = 60_000 } = {}) {
        const url = new URL(root + path);
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
        }
        for (let attempt = 0; ; attempt++) {
            let response;
            let text;
            try {
                calls++;
                response = await fetch(url, {
                    headers: {
                        'x-api-key': String(apiKey).trim(),
                        Accept: 'application/json',
                        'User-Agent': 'searlo-apify-actor',
                    },
                    signal: AbortSignal.timeout(timeoutMs),
                });
                text = await response.text();
            } catch (error) {
                if (attempt < maxRetries) {
                    await sleep(waitMs(undefined, attempt));
                    continue;
                }
                throw new SearloError(`Network error calling the Searlo API: ${error.message}`, { retryable: true });
            }
            const body = parse(text);
            if (response.ok && body.success !== false) return body;
            if (shouldRetry(response.status, body) && attempt < maxRetries) {
                await sleep(waitMs(response, attempt));
                continue;
            }
            throw toError(response.status, body);
        }
    }

    return { get, calls: () => calls };
}
