import React from 'react';
import withCopyEdit from '../components/data-container';
import { CategoryViewProps } from './category-view-props';
import { DataEntryGroup } from '../inputs/data-entry-group';
import { VerifiedField } from '../inputs/verified-field';

function getDerivedRoofTypePreview(pitch: number | null | undefined): 'Dach płaski' | 'Dach skośny' | null {
    if (pitch === null || pitch === undefined) {
        return null;
    }
    const numericPitch = Number(pitch);
    if (isNaN(numericPitch)) {
        return null;
    }
    return numericPitch > 5 ? 'Dach skośny' : 'Dach płaski';
}

const ConstructionContainer: React.FunctionComponent<CategoryViewProps> = (props) => {
    const { building, edited } = props;

    // Preview derived roof type locally while editing pitch without mutating form payload (computed server-side)
    const roofTypeCategoryProps: CategoryViewProps = edited
        ? {
            ...props,
            building: {
                ...building,
                konstrukcja_detal_forma_typ_dachu: getDerivedRoofTypePreview(
                    building.konstrukcja_detal_forma_nachylenie_dachu
                )
            }
        }
        : props;

    return (
        <>
            <DataEntryGroup name="Materiały" collapsed={false}>
                <VerifiedField slug="konstrukcja_detal_forma_material_elewacji" categoryProps={props} />
                <VerifiedField slug="konstrukcja_detal_forma_material_dachu" categoryProps={props} />
                <VerifiedField slug="konstrukcja_detal_forma_material_okien" categoryProps={props} />
                <VerifiedField slug="konstrukcja_detal_forma_material_drzwi" categoryProps={props} />
            </DataEntryGroup>

            <DataEntryGroup name="Konfiguracja Dachu" collapsed={false}>
                <VerifiedField slug="konstrukcja_detal_forma_typ_dachu" categoryProps={roofTypeCategoryProps} disabled={true} />
                <VerifiedField
                    slug="konstrukcja_detal_forma_nachylenie_dachu"
                    categoryProps={props}
                    control="numeric"
                    min={0}
                    max={90}
                    step={1}
                />
                <VerifiedField
                    slug="konstrukcja_detal_forma_kolor_dachu_rgb"
                    categoryProps={props}
                    control="pattern"
                    pattern="^#[0-9A-Fa-f]{6}$"
                    placeholder="#RRGGBB"
                />
            </DataEntryGroup>

            <DataEntryGroup name="Drzwi i Okna" collapsed={false}>
                <VerifiedField slug="konstrukcja_detal_forma_obramowanie_okien" categoryProps={props} />
                <VerifiedField slug="konstrukcja_detal_forma_okiennice" categoryProps={props} control="logical" />
                <VerifiedField slug="konstrukcja_detal_forma_ksztalt_drzwi" categoryProps={props} />
                <VerifiedField slug="konstrukcja_detal_forma_portal" categoryProps={props} control="logical" />
                <VerifiedField slug="konstrukcja_detal_forma_brama" categoryProps={props} />
            </DataEntryGroup>

            <DataEntryGroup name="Detale Architektoniczne" collapsed={false}>
                <VerifiedField slug="konstrukcja_detal_forma_detale" categoryProps={props} control="multi-select" />
                <VerifiedField slug="konstrukcja_detal_forma_okapnik" categoryProps={props} control="logical" />
            </DataEntryGroup>
        </>
    );
};

export default withCopyEdit(ConstructionContainer);
