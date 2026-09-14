import { describe, it, expect } from '@jest/globals';
import { CacheService } from '../../../src/services/CacheService';

/**
 * A superseding caller must never join an in-flight fetch that it has just
 * aborted. The aborted fetch resolves null, and `pending` is only released a
 * microtask or two later, so an abort-blind coalescer hands the new caller the
 * failure it caused itself.
 */
describe('CacheService coalescing with abort signals', () => {
    const abortableFetch = (signal: AbortSignal, value: string) => async () => {
        try {
            await new Promise((resolve, reject) => {
                const timer = setTimeout(resolve, 50);
                signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('AbortError')); });
            });
            return { data: value, response: null } as any;
        } catch {
            return null as any; // mirrors requestHelpers failure handling
        }
    };

    it('does not hand an aborted fetch to the caller that superseded it', async () => {
        const cache = new CacheService();
        const first = new AbortController();
        const second = new AbortController();

        const p1 = cache.getOrFetch('boundaries', abortableFetch(first.signal, 'STALE'), { signal: first.signal });

        first.abort();
        const p2 = cache.getOrFetch('boundaries', abortableFetch(second.signal, 'FRESH'), { signal: second.signal });

        const [r1, r2] = await Promise.all([p1, p2]);
        expect(r1).toBeNull();
        expect(r2).toBe('FRESH');
    });

    it('still coalesces concurrent callers whose fetches are live', async () => {
        const cache = new CacheService();
        const controller = new AbortController();
        let calls = 0;
        const fn = async () => { calls++; return { data: 'v', response: null } as any; };

        const [a, b] = await Promise.all([
            cache.getOrFetch('k', fn, { signal: controller.signal }),
            cache.getOrFetch('k', fn, { signal: controller.signal })
        ]);

        expect(a).toBe('v');
        expect(b).toBe('v');
        expect(calls).toBe(1);
    });

    it('a settled aborted fetch does not evict the slot of its replacement', async () => {
        const cache = new CacheService();
        const first = new AbortController();
        const second = new AbortController();

        const p1 = cache.getOrFetch('k', abortableFetch(first.signal, 'STALE'), { signal: first.signal });
        first.abort();

        let slowResolve: (v: any) => void = () => { };
        const p2 = cache.getOrFetch('k', () => new Promise(r => { slowResolve = r; }), { signal: second.signal });

        await p1; // the aborted fetch settles while p2 is still in flight

        // A third caller must still join p2 rather than starting a duplicate fetch.
        let thirdFetchRan = false;
        const p3 = cache.getOrFetch('k', async () => { thirdFetchRan = true; return { data: 'OTHER', response: null } as any; });

        slowResolve({ data: 'FRESH', response: null });
        expect(await p2).toBe('FRESH');
        expect(await p3).toBe('FRESH');
        expect(thirdFetchRan).toBe(false);
    });
});
