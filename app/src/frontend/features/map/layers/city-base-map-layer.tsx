import * as React from 'react';
import { TileLayer } from 'react-leaflet';

import { MapTheme } from '../../../config/map-config';
import { ccConfig as config } from '../../../config/ccConfig';

/**
 * Base raster layer for the map.
 * @param theme map theme
 */
export function CityBaseMapLayer({ theme }: { theme: MapTheme }) {

    /**
     * Ordnance Survey maps - UK / London specific
     * (replace with appropriate base map for other cities/countries)
     */
    // In either theme case, we will use OS's light theme, but add our own filter
    const theme_class = theme === 'light' ? "light-theme" : "night-theme";

    const baseUrl = config.basemapTileUrl;
    const attribution = config.baseAttribution;

    return <TileLayer
        key={theme_class} /* needed because TileLayer className is immutable in react-leaflet */
        url={baseUrl}
        attribution={attribution}
        maxNativeZoom={18}
        maxZoom={19}
        detectRetina={false}
        className={theme_class}
    />;
}
