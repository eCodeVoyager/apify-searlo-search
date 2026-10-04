// Apify SDK - toolkit for building Apify Actors (https://docs.apify.com/sdk/js/)
import { Actor, log } from 'apify';

import { run } from './run.js';
import { createClient } from './searlo.js';

await Actor.init();

try {
    const input = (await Actor.getInput()) ?? {};
    const client = createClient({ apiKey: input.apiKey });
    const { statusMessage } = await run({
        input,
        client,
        pushData: async (items) => Actor.pushData(items),
        log,
    });
    await Actor.exit(statusMessage);
} catch (error) {
    log.error(error.message);
    await Actor.fail(error.message);
}
