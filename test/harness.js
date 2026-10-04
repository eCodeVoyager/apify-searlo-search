import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const API_PREFIX = '/api/v1';
const route = (pathname) => (pathname.startsWith(API_PREFIX) ? pathname.slice(API_PREFIX.length) : pathname);

/** A fetch that answers from `routes`: { '/search/maps': (url) => [status, body, headers?] }. */
export function routeFetch(routes) {
    const calls = [];
    const fetch = async (url, init) => {
        const parsed = new URL(String(url));
        const key = route(parsed.pathname);
        calls.push({ path: key, params: Object.fromEntries(parsed.searchParams), init });
        const handler = routes[key];
        if (!handler) return new Response(JSON.stringify({ success: false, message: 'Not found' }), { status: 404 });
        const [status, body, headers = {}] = handler(parsed);
        return new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json', ...headers },
        });
    };
    return { fetch, calls };
}

export const silentLog = { info() {}, warning() {}, error() {}, debug() {} };

/**
 * Run src/main.js as the platform would, against a local mock of the Searlo
 * API, with local Apify storage. Returns the exit code and the dataset items.
 */
export async function runActor({ input, routes }) {
    const requests = [];
    const server = createServer((req, res) => {
        const url = new URL(req.url, 'http://127.0.0.1');
        const key = route(url.pathname);
        requests.push({ path: key, params: Object.fromEntries(url.searchParams), apiKey: req.headers['x-api-key'] });
        const handler = routes[key];
        const [status, body] = handler ? handler(url) : [404, { success: false, message: 'Not found' }];
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
    });
    await new Promise((resolve) => {
        server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    const storage = await mkdtemp(path.join(tmpdir(), 'searlo-actor-'));
    try {
        await mkdir(path.join(storage, 'key_value_stores', 'default'), { recursive: true });
        await writeFile(path.join(storage, 'key_value_stores', 'default', 'INPUT.json'), JSON.stringify(input));
        const child = spawn(process.execPath, ['src/main.js'], {
            cwd: path.resolve(import.meta.dirname, '..'),
            env: {
                ...process.env,
                APIFY_LOCAL_STORAGE_DIR: storage,
                CRAWLEE_STORAGE_DIR: storage,
                SEARLO_API_BASE_URL: `http://127.0.0.1:${port}${API_PREFIX}`,
            },
            stdio: ['ignore', 'pipe', 'pipe'],
        });
        let output = '';
        child.stdout.on('data', (chunk) => {
            output += chunk;
        });
        child.stderr.on('data', (chunk) => {
            output += chunk;
        });
        const code = await new Promise((resolve) => {
            child.on('close', resolve);
        });
        const dir = path.join(storage, 'datasets', 'default');
        const files = (await readdir(dir).catch(() => [])).filter((f) => f.endsWith('.json')).sort();
        const items = await Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(dir, f), 'utf8'))));
        return { code, items, output, requests };
    } finally {
        server.close();
        await rm(storage, { recursive: true, force: true });
    }
}
