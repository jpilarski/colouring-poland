import express from 'express';
import asyncController from '../common/asyncController';
import { selectBuildingMapStats } from '../dataAccess/mapStats';

export interface MapStatsResponse {
    lokalizacja_wysokosc_npm: { min: number | null; max: number | null };
    typologia_wysokosc_maksymalna: { min: number | null; max: number | null };
    kdf_nachylenie_dachu: { min: number | null; max: number | null };
}

const DEFAULT_MAP_STATS_CACHE_TTL_SEC = 60;

let cachedMapStats: MapStatsResponse | null = null;
let cacheExpiresAtMs = 0;
let inFlightMapStats: Promise<MapStatsResponse> | null = null;

function getCacheTtlMs(): number {
    const raw = process.env.MAP_STATS_CACHE_TTL_SEC;
    if (raw == null || raw.trim() === '') {
        return DEFAULT_MAP_STATS_CACHE_TTL_SEC * 1000;
    }
    const parsed = Number.parseInt(raw.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 0) {
        return DEFAULT_MAP_STATS_CACHE_TTL_SEC * 1000;
    }
    return parsed * 1000;
}

export function invalidateMapStatsCache(): void {
    cachedMapStats = null;
    cacheExpiresAtMs = 0;
    inFlightMapStats = null;
}

async function fetchMapStatsWithCache(): Promise<MapStatsResponse> {
    const ttlMs = getCacheTtlMs();
    const now = Date.now();

    if (ttlMs > 0 && cachedMapStats != null && now < cacheExpiresAtMs) {
        return cachedMapStats;
    }

    if (inFlightMapStats != null) {
        return inFlightMapStats;
    }

    const requestPromise = (async () => {
        const stats = await selectBuildingMapStats();
        const payload: MapStatsResponse = {
            lokalizacja_wysokosc_npm: { min: stats.loc_min, max: stats.loc_max },
            typologia_wysokosc_maksymalna: { min: stats.wys_min, max: stats.wys_max },
            kdf_nachylenie_dachu: { min: stats.dach_min, max: stats.dach_max }
        };
        if (ttlMs > 0) {
            cachedMapStats = payload;
            cacheExpiresAtMs = Date.now() + ttlMs;
        }
        return payload;
    })();

    inFlightMapStats = requestPromise;
    try {
        return await requestPromise;
    } finally {
        if (inFlightMapStats === requestPromise) {
            inFlightMapStats = null;
        }
    }
}

const getMapStats = asyncController(async (_req: express.Request, res: express.Response) => {
    const payload = await fetchMapStatsWithCache();
    res.json(payload);
});

export default {
    getMapStats
};
