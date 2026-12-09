import { ConcurrencySemaphore, parseMaxConcurrency } from '../renderers/concurrencySemaphore';
import { getTileWithCaching } from '../renderers/getTileWithCaching';
import { TileCache } from '../tileCache';
import { TileParams } from '../types';

describe('Tile singleflight, Mapnik concurrency semaphore, and batched cache removal', () => {
    describe('parseMaxConcurrency & ConcurrencySemaphore', () => {
        it('parses valid concurrency limits and falls back on invalid values', () => {
            expect(parseMaxConcurrency(undefined)).toBe(4);
            expect(parseMaxConcurrency('')).toBe(4);
            expect(parseMaxConcurrency('6')).toBe(6);
            expect(parseMaxConcurrency('0')).toBe(4);
            expect(parseMaxConcurrency('99')).toBe(4);
            expect(parseMaxConcurrency('abc')).toBe(4);
        });

        it('limits concurrent executions to maxConcurrent and resolves all queued tasks', async () => {
            const sem = new ConcurrencySemaphore(3);
            let active = 0;
            let peak = 0;

            const results = await Promise.all(
                Array.from({ length: 15 }, (_, idx) =>
                    sem.run(async () => {
                        active += 1;
                        peak = Math.max(peak, active);
                        await new Promise(resolve => setTimeout(resolve, 10));
                        active -= 1;
                        return idx;
                    })
                )
            );

            expect(peak).toBeLessThanOrEqual(3);
            expect(peak).toBe(3);
            expect(results).toEqual(Array.from({ length: 15 }, (_, idx) => idx));
        });

        it('releases slot even when a task throws', async () => {
            const sem = new ConcurrencySemaphore(1);
            await expect(
                sem.run(async () => {
                    throw new Error('render failure');
                })
            ).rejects.toThrow('render failure');

            const nextVal = await sem.run(async () => 'recovered');
            expect(nextVal).toBe('recovered');
        });
    });

    describe('getTileWithCaching singleflight deduplication', () => {
        const params: TileParams = { tileset: 'base_light', z: 14, x: 8960, y: 5400, scale: 1 };

        it('deduplicates concurrent cache-miss renders for the same tile', async () => {
            const tileBuf = Buffer.from('png-bytes');
            const fakeCache = {
                get: jest.fn().mockResolvedValue(null),
                put: jest.fn().mockResolvedValue(undefined)
            } as unknown as TileCache;

            let renderCalls = 0;
            const renderTile = jest.fn(async () => {
                renderCalls += 1;
                await new Promise(resolve => setTimeout(resolve, 25));
                return tileBuf;
            });

            const results = await Promise.all([
                getTileWithCaching(params, {}, fakeCache, renderTile),
                getTileWithCaching(params, {}, fakeCache, renderTile),
                getTileWithCaching(params, {}, fakeCache, renderTile),
                getTileWithCaching(params, {}, fakeCache, renderTile)
            ]);

            expect(renderCalls).toBe(1);
            expect(fakeCache.put).toHaveBeenCalledTimes(1);
            for (const buf of results) {
                expect(buf).toBe(tileBuf);
            }
        });

        it('cleans up in-flight entry after render failure so subsequent requests retry', async () => {
            const fakeCache = {
                get: jest.fn().mockResolvedValue(null),
                put: jest.fn().mockResolvedValue(undefined)
            } as unknown as TileCache;

            const renderTile = jest
                .fn()
                .mockRejectedValueOnce(new Error('transient error'))
                .mockResolvedValueOnce(Buffer.from('ok'));

            await expect(getTileWithCaching(params, {}, fakeCache, renderTile)).rejects.toThrow('transient error');
            const retryResult = await getTileWithCaching(params, {}, fakeCache, renderTile);
            expect(retryResult.toString()).toBe('ok');
            expect(renderTile).toHaveBeenCalledTimes(2);
        });
    });

    describe('TileCache.removeAllAtBbox batching', () => {
        it('processes removals in bounded batches without exceeding batchSize concurrently', async () => {
            const cache = new TileCache('/tmp/nonexistent-tilecache-test', {
                tilesets: ['base_light', 'typologia_wysokosc_maksymalna'],
                minZoom: 13,
                maxZoom: 16,
                scales: [1, 2]
            });

            let active = 0;
            let peak = 0;
            const removeSpy = jest.spyOn(cache, 'remove').mockImplementation(async () => {
                active += 1;
                peak = Math.max(peak, active);
                await new Promise(resolve => setTimeout(resolve, 2));
                active -= 1;
            });

            await cache.removeAllAtBbox([16.85, 52.38, 16.95, 52.43], 5);

            expect(removeSpy.mock.calls.length).toBeGreaterThan(10);
            expect(peak).toBeLessThanOrEqual(5);
            removeSpy.mockRestore();
        });
    });
});
