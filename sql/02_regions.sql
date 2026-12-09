-- ============================================================================
-- 02_regions.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. REGION_CONFIG
-- ----------------------------------------------------------------------------
CREATE TABLE region_config (
    region_id serial PRIMARY KEY,
    region_slug varchar(50) UNIQUE NOT NULL,
    region_name varchar(100) NOT NULL,
    institution varchar(150) NULL,
    project_blurb text NULL,
    center_lat double precision NOT NULL,
    center_lon double precision NOT NULL,
    default_zoom integer DEFAULT 13 NOT NULL,
    bbox geometry(Polygon, 4326) NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,

    CONSTRAINT chk_region_config_slug_format
        CHECK (region_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT chk_region_config_name_not_empty
        CHECK (length(trim(region_name)) > 0),
    CONSTRAINT chk_region_config_lat
        CHECK (center_lat BETWEEN -90 AND 90),
    CONSTRAINT chk_region_config_lon
        CHECK (center_lon BETWEEN -180 AND 180),
    CONSTRAINT chk_region_config_zoom
        CHECK (default_zoom BETWEEN 1 AND 22),
    CONSTRAINT chk_region_config_bbox_valid
        CHECK (bbox IS NULL OR ST_IsValid(bbox))
);

CREATE INDEX region_config_bbox_idx ON region_config USING gist (bbox);
CREATE INDEX region_config_active_idx ON region_config (is_active) WHERE (is_active);

-- ----------------------------------------------------------------------------
-- 2. MAP_LAYERS (overlay layer definitions per region)
-- ----------------------------------------------------------------------------
CREATE TABLE map_layers (
    layer_id serial PRIMARY KEY,
    region_slug varchar(50) NOT NULL REFERENCES region_config(region_slug) ON UPDATE CASCADE ON DELETE CASCADE,
    layer_slug varchar(64) NOT NULL,
    label_pl varchar(120) NOT NULL,
    label_en varchar(120) NOT NULL,
    is_always_visible boolean DEFAULT false NOT NULL,
    default_visible boolean DEFAULT false NOT NULL,
    default_opacity double precision DEFAULT 1.0 NOT NULL,
    min_zoom integer DEFAULT 0 NOT NULL,
    max_zoom integer DEFAULT 22 NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,

    CONSTRAINT map_layers_region_slug_unique
        UNIQUE (region_slug, layer_slug),
    CONSTRAINT chk_map_layers_slug_format
        CHECK (layer_slug ~ '^[a-z0-9]+([_-][a-z0-9]+)*$'),
    CONSTRAINT chk_map_layers_label_pl_not_empty
        CHECK (length(trim(label_pl)) > 0),
    CONSTRAINT chk_map_layers_label_en_not_empty
        CHECK (length(trim(label_en)) > 0),
    CONSTRAINT chk_map_layers_opacity
        CHECK (default_opacity BETWEEN 0 AND 1),
    CONSTRAINT chk_map_layers_zoom_bounds
        CHECK (min_zoom BETWEEN 0 AND 22 AND max_zoom BETWEEN 0 AND 22 AND min_zoom <= max_zoom)
);

CREATE INDEX map_layers_region_sort_idx ON map_layers (region_slug, sort_order) WHERE (is_active);

-- ----------------------------------------------------------------------------
-- 3. MAP_OVERLAY_FEATURES (spatial geometries for tiled overlays)
-- ----------------------------------------------------------------------------
CREATE TABLE map_overlay_features (
    feature_id bigserial PRIMARY KEY,
    layer_id integer NOT NULL REFERENCES map_layers(layer_id) ON DELETE CASCADE,
    geom geometry(Geometry, 3857) NOT NULL,
    properties jsonb NULL,

    CONSTRAINT chk_map_overlay_features_properties_object
        CHECK (properties IS NULL OR jsonb_typeof(properties) = 'object')
);

CREATE INDEX map_overlay_features_geom_idx ON map_overlay_features USING gist (geom);
CREATE INDEX map_overlay_features_layer_idx ON map_overlay_features (layer_id);
