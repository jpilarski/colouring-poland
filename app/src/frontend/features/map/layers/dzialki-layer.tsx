import React, { useEffect, useRef } from 'react';
import { TileLayer } from 'react-leaflet';
import type L from 'leaflet';
import { useDisplayPreferences } from '../displayPreferences-context';
import { getTileLayerUrl } from './get-tile-layer-url';

export function DzialkiLayer() {
    const { dzialki, dzialkiOpacity } = useDisplayPreferences();
    const tileLayerRef = useRef<L.TileLayer | null>(null);

    useEffect(() => {
        tileLayerRef.current?.setOpacity(dzialkiOpacity);
    }, [dzialkiOpacity]);

    if (dzialki !== 'enabled') {
        return null;
    }

    return (
        <TileLayer
            ref={tileLayerRef}
            url={getTileLayerUrl('overlay_dzialki')}
            minZoom={9}
            maxZoom={19}
            opacity={dzialkiOpacity}
            detectRetina={false}
        />
    );
}
