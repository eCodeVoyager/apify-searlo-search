/** Trimmed, non-empty, de-duplicated strings from a list input. */
export function cleanList(value) {
    if (!Array.isArray(value)) return [];
    const seen = new Set();
    const out = [];
    for (const item of value) {
        const entry = typeof item === 'string' ? item.trim() : '';
        if (entry && !seen.has(entry)) {
            seen.add(entry);
            out.push(entry);
        }
    }
    return out;
}

/** An optional text input: trimmed, or undefined when empty. */
export function text(value) {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed || undefined;
}

/** An integer input clamped to a range, with a default. */
export function clampInt(value, fallback, low, high) {
    const number = Number.parseInt(value, 10);
    const chosen = Number.isFinite(number) ? number : fallback;
    return Math.max(low, Math.min(chosen, high));
}

/** Run `fn` over `items` with at most `limit` calls in flight; results keep their order. */
export async function mapLimit(items, limit, fn) {
    const results = new Array(items.length);
    let next = 0;
    let failure;
    const worker = async () => {
        while (next < items.length && !failure) {
            const index = next++;
            try {
                results[index] = await fn(items[index], index);
            } catch (error) {
                failure = failure ?? error;
            }
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    if (failure) throw failure;
    return results;
}
