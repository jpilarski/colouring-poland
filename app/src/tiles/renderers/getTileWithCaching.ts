import { TileCache } from "../tileCache";
import { RendererFunction, Tile, TileParams } from "../types";

const inFlightRenders = new Map<string, Promise<Tile>>();

function serializeDataParams(dataParams: any): string {
    if (dataParams == null || typeof dataParams !== 'object') {
        return '';
    }
    const keys = Object.keys(dataParams).sort();
    if (keys.length === 0) {
        return '';
    }
    const ordered: Record<string, unknown> = {};
    for (const key of keys) {
        ordered[key] = dataParams[key];
    }
    return JSON.stringify(ordered);
}

function buildInFlightKey(tileParams: TileParams, dataParams: any): string {
    return `${tileParams.tileset}:${tileParams.z}:${tileParams.x}:${tileParams.y}:${tileParams.scale}:${serializeDataParams(dataParams)}`;
}

async function getTileWithCaching(
    tileParams: TileParams,
    dataParams: any,
    tileCache: TileCache,
    renderTile: RendererFunction
): Promise<Tile> {
    const tile = await tileCache.get(tileParams);
    if (tile != null && tile.length > 0) {
        return tile;
    }

    const key = buildInFlightKey(tileParams, dataParams);
    const existing = inFlightRenders.get(key);
    if (existing) {
        return existing;
    }

    const renderPromise = (async () => {
        const im = await renderTile(tileParams, dataParams);
        try {
            await tileCache.put(im, tileParams);
        } catch (err) {
            console.error(err);
        }
        return im;
    })();

    inFlightRenders.set(key, renderPromise);
    try {
        return await renderPromise;
    } finally {
        if (inFlightRenders.get(key) === renderPromise) {
            inFlightRenders.delete(key);
        }
    }
}

export {
    getTileWithCaching
};
