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
