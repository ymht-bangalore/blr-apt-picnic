/**
 * Custom fetch wrapper for Supabase clients that automatically retries transient
 * PostgREST clock-skew errors ("JWT issued at future" / PGRST303).
 *
 * When using Supabase opaque keys (sb_secret_ / sb_publishable_), Supabase's API
 * gateway mints a short-lived internal JWT on the fly. Minor clock skew (~1s)
 * between the gateway node and PostgREST can intermittently cause HTTP 401
 * "JWT issued at future". Because PostgREST rejects these requests before
 * executing any SQL, retrying is safe across reads and writes.
 */

const RETRY_DELAYS_MS = [400, 800, 1200];

function isBodyReplayable(body: BodyInit | null | undefined): boolean {
    if (body == null) return true;
    if (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) {
        return false;
    }
    return true;
}

function delay(ms: number, signal?: AbortSignal | null): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
            return;
        }
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
        };
        signal?.addEventListener('abort', onAbort, {once: true});
    });
}

async function isJwtIssuedAtFutureError(response: Response): Promise<boolean> {
    if (response.status !== 401) return false;
    try {
        const text = await response.clone().text();
        return text.toLowerCase().includes('jwt issued at future');
    } catch {
        return false;
    }
}

export const supabaseFetchWithRetry: typeof fetch = async (input, init) => {
    const canRetry = isBodyReplayable(init?.body);
    const maxAttempts = canRetry ? RETRY_DELAYS_MS.length + 1 : 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const requestInput =
            input instanceof Request && attempt < maxAttempts - 1 ? input.clone() : input;

        const response = await fetch(requestInput, init);

        if (attempt < maxAttempts - 1 && (await isJwtIssuedAtFutureError(response))) {
            const waitMs = RETRY_DELAYS_MS[attempt];
            console.warn(
                `Supabase transient "JWT issued at future" (attempt ${attempt + 1}/${maxAttempts}); retrying in ${waitMs}ms...`
            );
            await delay(waitMs, init?.signal);
            continue;
        }

        return response;
    }

    // Unreachable, satisfies TypeScript return type
    return fetch(input, init);
};
