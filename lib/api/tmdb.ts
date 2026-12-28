import dns from "node:dns";

try {
    dns.setDefaultResultOrder("ipv4first");
} catch {
    // Ignore in edge/browser environments if any
}

const TMDB_API_URL = 'https://api.themoviedb.org/3';
const MAX_CONCURRENT_REQUESTS = 6;
const REQUEST_TIMEOUT_MS = 10000;

let activeRequests = 0;
const requestQueue: Array<() => void> = [];

function acquireSlot(): Promise<void> {
    if (activeRequests < MAX_CONCURRENT_REQUESTS) {
        activeRequests++;
        return Promise.resolve();
    }
    return new Promise((resolve) => {
        requestQueue.push(() => {
            activeRequests++;
            resolve();
        });
    });
}

function releaseSlot(): void {
    activeRequests--;
    const next = requestQueue.shift();
    if (next) next();
}

function isRetryableError(error: unknown): boolean {
    if (!(error instanceof Error)) return false;
    // Do not retry non-transient HTTP client errors (e.g. 401, 404) except 429
    const httpMatch = error.message.match(/TMDB API Error:\s*(\d{3})/);
    if (httpMatch) {
        const status = Number(httpMatch[1]);
        return status === 429 || status >= 500;
    }
    return true;
}

function getErrorDetail(error: unknown): string {
    if (!(error instanceof Error)) return String(error);
    const cause = (error as { cause?: { code?: string; message?: string } }).cause;
    if (cause?.code) return `${error.message} (${cause.code})`;
    if (cause?.message) return `${error.message} (${cause.message})`;
    return error.message;
}

export async function fetchTMDB<T>(path: string, options: RequestInit = {}, retries = 2): Promise<T> {
    const token = process.env.TMDB_READ_ACCESS_TOKEN;
    if (!token) {
        throw new Error("Missing TMDB_READ_ACCESS_TOKEN");
    }

    const url = `${TMDB_API_URL}${path.startsWith('/') ? path : `/${path}`}`;

    for (let attempt = 0; attempt <= retries; attempt++) {
        let shouldRetry = false;
        await acquireSlot();
        try {
            const response = await fetch(url, {
                ...options,
                signal: options.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json",
                    ...options.headers,
                },
                next: { revalidate: 3600, ...options.next },
            });

            if (!response.ok) {
                throw new Error(`TMDB API Error: ${response.status} ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            if (attempt < retries && isRetryableError(error)) {
                shouldRetry = true;
            } else {
                console.warn(`TMDB Fetch Warning for ${path}: ${getErrorDetail(error)}`);
                throw error;
            }
        } finally {
            releaseSlot();
        }

        if (shouldRetry) {
            const backoff = 400 * (attempt + 1) + Math.floor(Math.random() * 200);
            await new Promise((resolve) => setTimeout(resolve, backoff));
        }
    }

    throw new Error(`TMDB Fetch failed for ${path} after retries`);
}

