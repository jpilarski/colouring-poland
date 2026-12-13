import React from 'react';
import { TileLayer } from 'react-leaflet';
import { getTileLayerUrl } from './get-tile-layer-url';

export function MiastaPowiatyLayer() {
    return (
        <>
            <TileLayer
                url={getTileLayerUrl('overlay_powiaty')}
                minZoom={9}
                maxZoom={19}
                detectRetina={false}
            />
            <TileLayer
                url={getTileLayerUrl('overlay_miasta')}
                minZoom={9}
                maxZoom={19}
                detectRetina={false}
            />
        </>
    );
}
