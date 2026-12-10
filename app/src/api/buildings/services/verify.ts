import { buildingAttributesConfig } from '../../config/dataFields';
import { BaseBuilding } from '../../models/building';
import * as buildingDataAccess from '../../dataAccess/building';
import * as verifyDataAccess from '../../dataAccess/verify';
import { ConflictError, DatabaseError, NotFoundError, UserError } from '../../errors';
import { validateFieldValue } from './domainLogic/validateUpdate';

function canVerify(key: string): boolean {
    return Object.prototype.hasOwnProperty.call(buildingAttributesConfig, key) &&
        buildingAttributesConfig[key].verify === true;
}

export function normalizeComparableValue(value: unknown): unknown {
    if (Array.isArray(value)) {
        return [...value].sort((a, b) => String(a).localeCompare(String(b)));
    }
    return value;
}

export function areAttributeValuesEqual(left: unknown, right: unknown): boolean {
    return JSON.stringify(normalizeComparableValue(left)) === JSON.stringify(normalizeComparableValue(right));
}

export async function verifyBuildingAttributes(buildingId: number, userId: string, patch: object) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
        throw new UserError('Invalid verification payload');
    }

    // get current building attribute values for comparison
    const building = await buildingDataAccess.getBuildingData(buildingId);
    // keep track of attributes and values verified
    const verified = {};

    // loop through attribute => value pairs to mark as verified
    for (let [key, value] of Object.entries(patch)) {
        // check key in whitelist
        if (canVerify(key)) {
            if (value !== null) {
                validateFieldValue(key, value);
            }
            // check value against current from database (order-insensitive for ENUM[] arrays)
            if (areAttributeValuesEqual(value, building[key])) {
                try {
                    await verifyDataAccess.updateBuildingUserVerifiedAttribute(buildingId, userId, key, building[key]);
                    verified[key] = building[key];
                } catch (error: any) {
                    if (error instanceof UserError || error instanceof NotFoundError || error instanceof DatabaseError) {
                        throw error;
                    }
                    throw new DatabaseError(error?.message);
                }
            } else {
                if (value === null) {
                    await verifyDataAccess.removeBuildingUserVerifiedAttribute(buildingId, userId, key);
                } else {
                    // not verifying current value
                    const msg = `Attribute "${key}" with value "${value}" did not match latest saved value "${building[key]}"`;
                    throw new ConflictError(msg);
                }
            }
        } else {
            // not a valid attribute
            const msg = `Attribute ${key} not recognised.`;
            throw new UserError(msg);
        }
    }
    return verified;
}

export async function getUserVerifiedAttributes(buildingId: number, userId: string) {
    return await verifyDataAccess.getBuildingUserVerifiedAttributes(buildingId, userId);
}

export async function getBuildingVerifications(building: BaseBuilding) {
    const verifications = await verifyDataAccess.getBuildingVerifiedAttributes(building.lokalizacja_id_budynku);

    const verified: Record<string, number> = {};

    for (const item of verifications) {
        if (areAttributeValuesEqual(building[item.attribute], item.verified_value)) {
            const count = verified[item.attribute] || 0;
            verified[item.attribute] = count + 1;
        }
    }
    return verified;
}
