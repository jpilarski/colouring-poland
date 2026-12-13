import { TileCache } from '../tileCache';
import { describe, expect, it } from 'vitest';
import {
    getAllLayerNames,
    getBuildingLayerNames,
    getDataConfig,
    getOverlayLayerNames,
    isOverlayTileset,
} from '../dataDefinition';

describe('overlay tilesets in dataDefinition', () => {
    const expectedOverlays = ['overlay_dzialki', 'overlay_lfa', 'overlay_miasta', 'overlay_powiaty'];

    it('exposes all overlay tilesets and includes them in getAllLayerNames', () => {
        expect(getOverlayLayerNames()).toEqual(expectedOverlays);
        const all = getAllLayerNames();
        for (const overlay of expectedOverlays) {
            expect(all).toContain(overlay);
            expect(isOverlayTileset(overlay)).toBe(true);
            expect(getBuildingLayerNames()).not.toContain(overlay);
        }
        expect(isOverlayTileset('base_light')).toBe(false);
        expect(isOverlayTileset('highlight')).toBe(false);
    });

    it('builds PostGIS queries against map_overlay_features and map_layers', () => {
        for (const overlay of expectedOverlays) {
            const cfg = getDataConfig(overlay);
            const expectedSlug = overlay.replace(/^overlay_/, '');
            expect(cfg.geometry_field).toBe('geometry_geom');
            expect(cfg.table).toContain('FROM map_overlay_features');
            expect(cfg.table).toContain('JOIN map_layers');
            expect(cfg.table).toContain(`ml.layer_slug = '${expectedSlug}'`);
            expect(cfg.table).toContain('ml.is_active = true');
        }
    });
});

describe('TileCache directory layout (buildings vs overlays, optional region)', () => {
    const cache = new TileCache('/var/cache/tiles', {
        tilesets: ['base_light', 'uzytkowanie_funkcja_ogolna', 'overlay_dzialki', 'overlay_miasta'],
        minZoom: 9,
        maxZoom: 19,
        scales: [1, 2],
    });

    it('separates buildings and overlays without region prefix', () => {
        expect(
            cache.getCacheLocation({ tileset: 'uzytkowanie_funkcja_ogolna', z: 15, x: 18000, y: 10800, scale: 1 })
        ).toEqual({
            dir: '/var/cache/tiles/buildings/uzytkowanie_funkcja_ogolna/15/18000',
            fname: '/var/cache/tiles/buildings/uzytkowanie_funkcja_ogolna/15/18000/10800.png',
        });

        expect(
            cache.getCacheLocation({ tileset: 'overlay_dzialki', z: 15, x: 18000, y: 10800, scale: 2 })
        ).toEqual({
            dir: '/var/cache/tiles/overlays/dzialki/15/18000',
            fname: '/var/cache/tiles/overlays/dzialki/15/18000/10800@2x.png',
        });
    });

    it('places region slug between group and layer directory when provided', () => {
        expect(
            cache.getCacheLocation({
                tileset: 'uzytkowanie_funkcja_ogolna',
                z: 14,
                x: 9000,
                y: 5400,
                scale: 1,
                region: 'poznan',
            })
        ).toEqual({
            dir: '/var/cache/tiles/buildings/poznan/uzytkowanie_funkcja_ogolna/14/9000',
            fname: '/var/cache/tiles/buildings/poznan/uzytkowanie_funkcja_ogolna/14/9000/5400.png',
        });

        expect(
            cache.getCacheLocation({
                tileset: 'overlay_miasta',
                z: 12,
                x: 2200,
                y: 1300,
                scale: 1,
                region: 'mazowsze-polnocne',
            })
        ).toEqual({
            dir: '/var/cache/tiles/overlays/mazowsze-polnocne/miasta/12/2200',
            fname: '/var/cache/tiles/overlays/mazowsze-polnocne/miasta/12/2200/1300.png',
        });
    });
});
