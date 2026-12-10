import { ITask } from 'pg-promise';

import { BuildingAttributes, BuildingUpdate } from '../../../models/building';

export function deriveRoofTypeFromPitch(pitch: number | null | undefined): 'Dach płaski' | 'Dach skośny' | null {
    if (pitch === null || pitch === undefined) {
        return null;
    }
    return pitch > 5 ? 'Dach skośny' : 'Dach płaski';
}

/**
 * Define any custom processing logic for specific building attributes
 */
export async function processBuildingUpdate(
    _buildingId: number,
    { attributes, userAttributes }: BuildingUpdate,
    _t?: ITask<any>
): Promise<BuildingUpdate> {
    let nextAttributes: Partial<BuildingAttributes> | null = attributes;

    if (
        attributes &&
        Object.prototype.hasOwnProperty.call(attributes, 'konstrukcja_detal_forma_nachylenie_dachu')
    ) {
        const pitch = attributes.konstrukcja_detal_forma_nachylenie_dachu;
        nextAttributes = {
            ...attributes,
            konstrukcja_detal_forma_typ_dachu: deriveRoofTypeFromPitch(pitch)
        };
    }

    return {
        attributes: nextAttributes,
        userAttributes
    };
}
