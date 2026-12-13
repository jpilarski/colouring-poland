import React, { useEffect, useRef } from 'react';
import { TileLayer } from 'react-leaflet';
import type L from 'leaflet';
import { useDisplayPreferences } from '../displayPreferences-context';
import { getTileLayerUrl } from './get-tile-layer-url';

export function LokalneFormyLayer() {
    const { lokalneFormy, lokalneFormyOpacity } = useDisplayPreferences();
    const tileLayerRef = useRef<L.TileLayer | null>(null);

    useEffect(() => {
        tileLayerRef.current?.setOpacity(lokalneFormyOpacity);
    }, [lokalneFormyOpacity]);

    if (lokalneFormy !== 'enabled') {
        return null;
    }

    return (
        <TileLayer
            ref={tileLayerRef}
            url={getTileLayerUrl('overlay_lfa')}
            minZoom={9}
            maxZoom={19}
            opacity={lokalneFormyOpacity}
            detectRetina={false}
        />
    );
}
