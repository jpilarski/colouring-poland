import type { Mock, MockInstance } from 'vitest';
import { deriveRoofTypeFromPitch, processBuildingUpdate } from '../domainLogic/processBuildingUpdate';
import {
    areAttributeValuesEqual,
    getBuildingVerifications,
    verifyBuildingAttributes
} from '../verify';
import * as buildingDataAccess from '../../../dataAccess/building';
import * as verifyDataAccess from '../../../dataAccess/verify';
import { FieldTypeError, UserError } from '../../../errors';
import { parsePgArray } from '../../../dataAccess/building';

vi.mock('../../../dataAccess/building', async () => {
    const actual = await vi.importActual<typeof import('../../../dataAccess/building')>('../../../dataAccess/building');
    return {
        ...actual,
        getBuildingData: vi.fn()
    };
});

vi.mock('../../../dataAccess/verify', () => ({
    updateBuildingUserVerifiedAttribute: vi.fn(),
    removeBuildingUserVerifiedAttribute: vi.fn(),
    getBuildingUserVerifiedAttributes: vi.fn(),
    getBuildingVerifiedAttributes: vi.fn()
}));

const mockedBuildingDA = buildingDataAccess as unknown as { getBuildingData: Mock };
const mockedVerifyDA = verifyDataAccess as unknown as {
    updateBuildingUserVerifiedAttribute: Mock;
    getBuildingVerifiedAttributes: Mock;
};

describe('Derived Roof Type & Verification Domain Logic', () => {
    let consoleLogSpy: MockInstance;

    beforeEach(() => {
        vi.clearAllMocks();
        consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    describe('deriveRoofTypeFromPitch & processBuildingUpdate', () => {
        it('uses strict > 5 threshold (<= 5 flat, > 5 pitched, null -> null)', () => {
            expect(deriveRoofTypeFromPitch(null)).toBeNull();
            expect(deriveRoofTypeFromPitch(undefined)).toBeNull();
            expect(deriveRoofTypeFromPitch(0)).toBe('Dach płaski');
            expect(deriveRoofTypeFromPitch(5)).toBe('Dach płaski');
            expect(deriveRoofTypeFromPitch(6)).toBe('Dach skośny');
            expect(deriveRoofTypeFromPitch(45)).toBe('Dach skośny');
        });

        it('injects derived konstrukcja_detal_forma_typ_dachu when nachylenie_dachu is updated', async () => {
            const flatRes = await processBuildingUpdate(10, {
                attributes: { konstrukcja_detal_forma_nachylenie_dachu: 5 },
                userAttributes: null
            });
            expect(flatRes.attributes).toEqual({
                konstrukcja_detal_forma_nachylenie_dachu: 5,
                konstrukcja_detal_forma_typ_dachu: 'Dach płaski'
            });

            const pitchedRes = await processBuildingUpdate(10, {
                attributes: { konstrukcja_detal_forma_nachylenie_dachu: 6 },
                userAttributes: null
            });
            expect(pitchedRes.attributes).toEqual({
                konstrukcja_detal_forma_nachylenie_dachu: 6,
                konstrukcja_detal_forma_typ_dachu: 'Dach skośny'
            });

            const clearedRes = await processBuildingUpdate(10, {
                attributes: { konstrukcja_detal_forma_nachylenie_dachu: null },
                userAttributes: null
            });
            expect(clearedRes.attributes).toEqual({
                konstrukcja_detal_forma_nachylenie_dachu: null,
                konstrukcja_detal_forma_typ_dachu: null
            });
        });

        it('leaves attributes unchanged when nachylenie_dachu is not part of the update', async () => {
            const res = await processBuildingUpdate(10, {
                attributes: { typologia_ilosc_kondygnacji: 3 },
                userAttributes: null
            });
            expect(res.attributes).toEqual({ typologia_ilosc_kondygnacji: 3 });
        });
    });

    describe('verifyBuildingAttributes & getBuildingVerifications', () => {
        it('compares ENUM[] arrays regardless of element order', async () => {
            expect(areAttributeValuesEqual(['Gzyms', 'Balkon'], ['Balkon', 'Gzyms'])).toBe(true);
            expect(areAttributeValuesEqual(['Gzyms'], ['Balkon'])).toBe(false);

            mockedBuildingDA.getBuildingData.mockResolvedValue({
                lokalizacja_id_budynku: 10,
                konstrukcja_detal_forma_detale: ['Gzyms', 'Balkon']
            });
            mockedVerifyDA.updateBuildingUserVerifiedAttribute.mockResolvedValue(undefined);

            const res = await verifyBuildingAttributes(10, '00000000-0000-4000-8000-000000000001', {
                konstrukcja_detal_forma_detale: ['Balkon', 'Gzyms']
            });

            expect(res).toEqual({ konstrukcja_detal_forma_detale: ['Gzyms', 'Balkon'] });
            expect(mockedVerifyDA.updateBuildingUserVerifiedAttribute).toHaveBeenCalledTimes(1);
        });

        it('counts array verifications regardless of stored element order', async () => {
            mockedVerifyDA.getBuildingVerifiedAttributes.mockResolvedValue([
                { attribute: 'konstrukcja_detal_forma_detale', verified_value: ['Balkon', 'Gzyms'] }
            ]);

            const counts = await getBuildingVerifications({
                lokalizacja_id_budynku: 10,
                konstrukcja_detal_forma_detale: ['Gzyms', 'Balkon']
            } as any);

            expect(counts).toEqual({ konstrukcja_detal_forma_detale: 1 });
        });

        it('rejects schema-invalid verification payloads before DB write', async () => {
            mockedBuildingDA.getBuildingData.mockResolvedValue({
                lokalizacja_id_budynku: 10,
                typologia_dominanta: true
            });

            await expect(
                verifyBuildingAttributes(10, '00000000-0000-4000-8000-000000000001', {
                    typologia_dominanta: { malicious: true }
                })
            ).rejects.toThrow(FieldTypeError);

            expect(mockedVerifyDA.updateBuildingUserVerifiedAttribute).not.toHaveBeenCalled();
        });

        it('rejects verification of read-only locked fields with UserError', async () => {
            mockedBuildingDA.getBuildingData.mockResolvedValue({
                lokalizacja_id_budynku: 10,
                lokalizacja_ulica: 'Testowa',
                uzytkowanie_status: 'Eksploatowany',
                konstrukcja_detal_forma_typ_dachu: 'Dach płaski'
            });

            for (const lockedField of [
                'lokalizacja_ulica',
                'uzytkowanie_status',
                'planowanie_typ_krajobrazu',
                'typologia_powierzchnia_parteru',
                'typologia_zwartosc_zabudowy',
                'konstrukcja_detal_forma_typ_dachu'
            ]) {
                await expect(
                    verifyBuildingAttributes(10, '00000000-0000-4000-8000-000000000001', {
                        [lockedField]: 'Eksploatowany'
                    })
                ).rejects.toThrow(UserError);
            }
        });
    });

    describe('parsePgArray (custom PostgreSQL ENUM[] normalization)', () => {
        it('parses unquoted, quoted with spaces/commas, escaped, empty, and null PG arrays', () => {
            expect(parsePgArray(null)).toBeNull();
            expect(parsePgArray(undefined)).toBeNull();
            expect(parsePgArray('{}')).toEqual([]);
            expect(parsePgArray('{Gzyms,"Obramowania okienne",Balkon}')).toEqual([
                'Gzyms',
                'Obramowania okienne',
                'Balkon'
            ]);
            expect(parsePgArray('{"Wartość, z przecinkiem","Z \\"cudzysłowem\\""}')).toEqual([
                'Wartość, z przecinkiem',
                'Z "cudzysłowem"'
            ]);
            expect(parsePgArray(['Gzyms', 'Balkon'])).toEqual(['Gzyms', 'Balkon']);
        });
    });
});
