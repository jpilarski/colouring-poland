export const DEFAULT_TILES_MAX_CONCURRENCY = 4;
const MIN_CONCURRENCY = 1;
const MAX_CONCURRENCY = 16;

export function parseMaxConcurrency(raw: string | undefined, fallback: number = DEFAULT_TILES_MAX_CONCURRENCY): number {
    if (raw == null || raw.trim() === '') {
        return fallback;
    }
    const parsed = Number.parseInt(raw.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < MIN_CONCURRENCY || parsed > MAX_CONCURRENCY) {
        return fallback;
    }
    return parsed;
}

export class ConcurrencySemaphore {
    private active = 0;
    private readonly queue: Array<() => void> = [];

    constructor(private readonly maxConcurrent: number) {
        if (!Number.isInteger(maxConcurrent) || maxConcurrent < 1) {
            throw new RangeError('maxConcurrent must be a positive integer');
        }
    }

    get limit(): number {
        return this.maxConcurrent;
    }

    async run<T>(task: () => Promise<T>): Promise<T> {
        if (this.active >= this.maxConcurrent) {
            await new Promise<void>(resolve => {
                this.queue.push(resolve);
            });
        }
        this.active += 1;
        try {
            return await task();
        } finally {
            this.active -= 1;
            const next = this.queue.shift();
            if (next) {
                next();
            }
        }
    }
}
