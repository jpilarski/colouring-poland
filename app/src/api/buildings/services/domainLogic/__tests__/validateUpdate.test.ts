import type { MockInstance } from 'vitest';
import { FieldTypeError, InvalidFieldError } from '../../../../errors';
import { buildingAttributesConfig } from '../../../../config/dataFields';
import {
    fieldSchemaConfig,
    TYPOLOGIA_TYP_ZABUDOWY_VALUES
} from '../../../../config/fieldSchemaConfig';
import { validateChangeSet, validateFieldChange, validateFieldValue } from '../validateUpdate';

describe('Building Update Validation (validateUpdate)', () => {
    let consoleLogSpy: MockInstance;

    beforeEach(() => {
        consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    describe('Schema coverage', () => {
        it('defines AJV schema for every building attribute (49/49)', () => {
            const allKeys = Object.keys(buildingAttributesConfig);
            expect(allKeys.length).toBe(49);
            for (const key of allKeys) {
                expect(Object.prototype.hasOwnProperty.call(fieldSchemaConfig, key)).toBe(true);
            }
        });
    });

    describe('Read-only fields (17 locked fields)', () => {
        const allReadOnlyFields = [
            'lokalizacja_id_gml',
            'lokalizacja_lat',
            'lokalizacja_lon',
            'lokalizacja_crs',
            'lokalizacja_wysokosc_npm',
            'lokalizacja_ulica',
            'lokalizacja_numer',
            'lokalizacja_kod_pocztowy',
            'uzytkowanie_status',
            'uzytkowanie_funkcja_ogolna',
            'uzytkowanie_funkcja_szczegolowa',
            'planowanie_typ_krajobrazu',
            'planowanie_krajobraz_priorytetowy',
            'typologia_powierzchnia_parteru',
            'typologia_wysokosc_maksymalna',
            'typologia_zwartosc_zabudowy',
            'konstrukcja_detal_forma_typ_dachu'
        ];

        it.each(allReadOnlyFields)('rejects external edits to read-only field %s', (field) => {
            expect(() => validateFieldChange(field, null, true)).toThrow(InvalidFieldError);
        });

        it('allows derived internal edit of konstrukcja_detal_forma_typ_dachu', () => {
            expect(() => validateFieldChange('konstrukcja_detal_forma_typ_dachu', 'Dach płaski', false)).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_typ_dachu', 'Dach skośny', false)).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_typ_dachu', null, false)).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_typ_dachu', 'Niepoprawny', false)).toThrow(FieldTypeError);
        });

        it('rejects unknown attributes', () => {
            expect(() => validateFieldChange('non_existent_column', 123, true)).toThrow(InvalidFieldError);
        });
    });

    describe('Numeric bounds (domain-specific caps, angles 0..90, scales 1..5)', () => {
        it('accepts valid editable integer and decimal values within bounds as well as null', () => {
            expect(() => validateChangeSet({
                typologia_ilosc_kondygnacji: 5,
                typologia_kat_srodkowy: 45.5,
                konstrukcja_detal_forma_nachylenie_dachu: 30,
                zrownowazona_adaptacyjnosc_komunikacja_publiczna_odleglosc: 250,
                typologia_aktywny_parter: 3,
                spoleczenstwo_bezpieczenstwo: 4
            })).not.toThrow();

            expect(() => validateChangeSet({
                typologia_ilosc_kondygnacji: null,
                konstrukcja_detal_forma_nachylenie_dachu: null,
                spoleczenstwo_bezpieczenstwo: null
            })).not.toThrow();
        });

        it('rejects numeric values outside domain bounds (including 0 storeys and 11-digit numbers)', () => {
            expect(() => validateFieldValue('uzytkowanie_funkcja_szczegolowa', 10001)).toThrow(FieldTypeError);
            expect(() => validateFieldValue('uzytkowanie_funkcja_szczegolowa', 90010112345)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('typologia_ilosc_kondygnacji', 0)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('typologia_ilosc_kondygnacji', 201)).toThrow(FieldTypeError);
            expect(() => validateFieldValue('typologia_powierzchnia_parteru', 500001)).toThrow(FieldTypeError);
            expect(() => validateFieldValue('typologia_wysokosc_maksymalna', -0.5)).toThrow(FieldTypeError);
            expect(() => validateFieldValue('typologia_wysokosc_maksymalna', 1001)).toThrow(FieldTypeError);
            expect(() => validateFieldValue('typologia_zwartosc_zabudowy', 10001)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('zrownowazona_adaptacyjnosc_komunikacja_publiczna_odleglosc', 100001)).toThrow(FieldTypeError);
        });

        it('rejects fractional values for integer columns', () => {
            expect(() => validateFieldChange('typologia_ilosc_kondygnacji', 2.5)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_nachylenie_dachu', 15.5)).toThrow(FieldTypeError);
            expect(() => validateFieldValue('uzytkowanie_funkcja_szczegolowa', 12.3)).toThrow(FieldTypeError);
        });

        it('enforces 0..90 bounds for angles and 1..5 bounds for rating scales', () => {
            expect(() => validateFieldChange('typologia_kat_srodkowy', 91)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_nachylenie_dachu', 95)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('typologia_aktywny_parter', 0)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('typologia_aktywny_parter', 6)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('spoleczenstwo_percepcja_czytelnosc', 0)).toThrow(FieldTypeError);
            expect(() => validateFieldChange('spoleczenstwo_percepcja_czytelnosc', 6)).toThrow(FieldTypeError);
        });
    });

    describe('Boolean, ENUM, and ENUM[] validation', () => {
        it('accepts boolean/null and rejects stringified booleans on boolean fields', () => {
            expect(() => validateFieldChange('typologia_dominanta', true)).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_okapnik', false)).not.toThrow();
            expect(() => validateFieldChange('spoleczenstwo_inicjatywa_spoleczna', null)).not.toThrow();

            expect(() => validateFieldChange('typologia_dominanta', 'false')).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_portal', 1)).toThrow(FieldTypeError);
        });

        it('validates ENUM dictionaries and ENUM[] arrays (rejecting invalid items and duplicates)', () => {
            expect(() => validateFieldChange('historia_okres', '1914-1980 (Modernizm)')).not.toThrow();
            expect(() => validateFieldChange('historia_okres', 'Nieznany okres')).toThrow(FieldTypeError);

            expect(() => validateFieldChange('konstrukcja_detal_forma_detale', ['Gzyms', 'Balkon'])).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_detale', null)).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_detale', ['Gzyms', 'Gzyms'])).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_detale', ['Nieistniejący detal'])).toThrow(FieldTypeError);

            expect(() => validateFieldChange('zrownowazona_adaptacyjnosc_bariery_architektoniczne', ['Brak windy'])).not.toThrow();
            expect(() => validateFieldChange('zrownowazona_adaptacyjnosc_bariery_architektoniczne', ['Błąd'])).toThrow(FieldTypeError);
        });
    });

    describe('Roof RGB color validation (#RRGGBB)', () => {
        it('accepts valid #RRGGBB hex strings and null', () => {
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', '#a1B2c3')).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', '#000000')).not.toThrow();
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', null)).not.toThrow();
        });

        it('rejects malformed colors and arbitrary free text', () => {
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', 'red')).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', '#FFF')).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', '123456')).toThrow(FieldTypeError);
            expect(() => validateFieldChange('konstrukcja_detal_forma_kolor_dachu_rgb', '#GGGGGG')).toThrow(FieldTypeError);
        });
    });

    describe('Building typology dictionary (typologia_typ_zabudowy)', () => {
        it('accepts every value from the 16-item dictionary and null', () => {
            expect(TYPOLOGIA_TYP_ZABUDOWY_VALUES).toHaveLength(16);
            for (const val of TYPOLOGIA_TYP_ZABUDOWY_VALUES) {
                expect(() => validateFieldChange('typologia_typ_zabudowy', val)).not.toThrow();
            }
            expect(() => validateFieldChange('typologia_typ_zabudowy', null)).not.toThrow();
        });

        it('rejects arbitrary free text outside the dictionary', () => {
            expect(() => validateFieldChange('typologia_typ_zabudowy', 'Dowolny tekst')).toThrow(FieldTypeError);
            expect(() => validateFieldChange('typologia_typ_zabudowy', 'wolnostojąca')).toThrow(FieldTypeError);
        });
    });
});
