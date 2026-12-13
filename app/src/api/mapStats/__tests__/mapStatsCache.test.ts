import type { Mock } from 'vitest';
import * as mapStatsDA from '../../dataAccess/mapStats';
import mapStatsController, { invalidateMapStatsCache } from '../mapStatsController';

vi.mock('../../dataAccess/mapStats', () => ({
    selectBuildingMapStats: vi.fn()
}));

const mockedSelectStats = mapStatsDA.selectBuildingMapStats as Mock;

function runController(): Promise<any> {
    return new Promise((resolve, reject) => {
        const req: any = {};
        const res: any = {
            json: vi.fn((payload: any) => resolve(payload))
        };
        const next = (err?: any) => {
            if (err) reject(err);
        };
        mapStatsController.getMapStats(req, res, next);
    });
}

describe('mapStatsController TTL-cache and invalidation', () => {
    const originalTtl = process.env.MAP_STATS_CACHE_TTL_SEC;

    beforeEach(() => {
        vi.clearAllMocks();
        delete process.env.MAP_STATS_CACHE_TTL_SEC;
        invalidateMapStatsCache();
    });

    afterAll(() => {
        if (originalTtl === undefined) {
            delete process.env.MAP_STATS_CACHE_TTL_SEC;
        } else {
            process.env.MAP_STATS_CACHE_TTL_SEC = originalTtl;
        }
    });

    it('caches DB query result within TTL and refreshes after invalidateMapStatsCache()', async () => {
        mockedSelectStats
            .mockResolvedValueOnce({ loc_min: 50, loc_max: 120, wys_min: 3, wys_max: 40, dach_min: 0, dach_max: 45 })
            .mockResolvedValueOnce({ loc_min: 50, loc_max: 125, wys_min: 3, wys_max: 55, dach_min: 0, dach_max: 45 });

        const first = await runController();
        const second = await runController();

        expect(mockedSelectStats).toHaveBeenCalledTimes(1);
        expect(first).toEqual({
            lokalizacja_wysokosc_npm: { min: 50, max: 120 },
            typologia_wysokosc_maksymalna: { min: 3, max: 40 },
            kdf_nachylenie_dachu: { min: 0, max: 45 }
        });
        expect(second).toEqual(first);

        invalidateMapStatsCache();
        const third = await runController();
        expect(mockedSelectStats).toHaveBeenCalledTimes(2);
        expect(third.typologia_wysokosc_maksymalna.max).toBe(55);
    });

    it('deduplicates concurrent cache-miss requests via singleflight', async () => {
        mockedSelectStats.mockImplementation(
            () =>
                new Promise(resolve =>
                    setTimeout(
                        () => resolve({ loc_min: 10, loc_max: 20, wys_min: 5, wys_max: 15, dach_min: 0, dach_max: 30 }),
                        20
                    )
                )
        );

        const [r1, r2, r3] = await Promise.all([runController(), runController(), runController()]);
        expect(mockedSelectStats).toHaveBeenCalledTimes(1);
        expect(r1).toEqual(r2);
        expect(r2).toEqual(r3);
    });

    it('bypasses cache when MAP_STATS_CACHE_TTL_SEC=0', async () => {
        process.env.MAP_STATS_CACHE_TTL_SEC = '0';
        mockedSelectStats.mockResolvedValue({
            loc_min: 1,
            loc_max: 2,
            wys_min: 3,
            wys_max: 4,
            dach_min: 5,
            dach_max: 6
        });

        await runController();
        await runController();
        expect(mockedSelectStats).toHaveBeenCalledTimes(2);
    });
});
