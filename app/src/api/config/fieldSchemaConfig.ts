import { SomeJSONSchema } from 'ajv/dist/types/json-schema';
import { allAttributesConfig } from './dataFields';

export const UZYTKOWANIE_STATUS_VALUES = [
    'Eksploatowany',
    'Nieczynny',
    'W budowie',
    'Zniszczony'
] as const;

export const UZYTKOWANIE_FUNKCJA_OGOLNA_VALUES = [
    'Budynki mieszkalne',
    'Budynki biurowe',
    'Budynki handlowo-usługowe',
    'Budynki przemysłowe',
    'Budynki produkcyjne, usługowe i gospodarcze dla rolnictwa',
    'Zbiorniki, silosy i budynki magazynowe',
    'Budynki transportu i łączności',
    'Budynki szpitali i inne budynki opieki zdrowotnej',
    'Budynki oświaty, nauki i kultury oraz budynki sportowe',
    'Pozostałe budynki niemieszkalne'
] as const;

export const TYPOLOGIA_UKLAD_ZABUDOWY_VALUES = [
    'Kwartałowy',
    'Swobodny'
] as const;

export const TYPOLOGIA_INTENSYWNOSC_VALUES = [
    'Zwarta',
    'Rozproszona'
] as const;

export const TYPOLOGIA_TYP_ZABUDOWY_VALUES = [
    'Wolnostojąca',
    'Bliźniacza',
    'Szeregowa',
    'Gniazdowa',
    'Atrialna',
    'Łanowa',
    'Zagrodowa',
    'Pierzejowa',
    'Pasmowa',
    'Grzebieniowa',
    'Punktowa',
    'Wstęgowa',
    'Klastrowa',
    'Obrzeżna',
    'Komercyjno-usługowa',
    'Inny'
] as const;

export const TYPOLOGIA_RODZAJ_DOMINANTY_VALUES = [
    'Ikoniczna',
    'Wysokościowa',
    'Płaszczyznowa',
    'Domykająca',
    'Funkcjonalno-użytkowa',
    'Krajobrazowa',
    'Wybitny element krajobrazu',
    'Znak szczególny'
] as const;

export const KDF_MATERIAL_ELEWACJI_VALUES = [
    'Cegła',
    'Klinkier',
    'Kamień',
    'Beton',
    'Tynk',
    'Drewno',
    'Szkło',
    'Aluminium',
    'Stal',
    'Miedź',
    'Ceramika',
    'Płyty włókno-cementowe',
    'Tworzywo sztuczne (PVC)',
    'Panele kompozytowe',
    'Płyty warstwowe',
    'Mur pruski',
    'Strzecha',
    'Materiał mieszany',
    'Inny materiał',
    'Nieznany materiał'
] as const;

export const KDF_MATERIAL_DACHU_VALUES = [
    'Dachówka ceramiczna',
    'Dachówka betonowa',
    'Blachodachówka',
    'Blacha',
    'Papa',
    'Gont bitumiczny',
    'Łupek',
    'Płyty włókno-cementowe',
    'Drewno (gont)',
    'Strzecha',
    'Szkło',
    'Dach zielony',
    'Płyty warstwowe',
    'Tworzywo sztuczne',
    'Materiał mieszany',
    'Inny materiał',
    'Nieznany materiał'
] as const;

export const KDF_MATERIAL_OKIEN_DRZWI_VALUES = [
    'Drewno',
    'PVC',
    'Aluminium',
    'Stal',
    'Szkło',
    'Drewno-Aluminium',
    'Materiał mieszany',
    'Inny materiał',
    'Nieznany materiał'
] as const;

export const KDF_OBRAMOWANIE_OKIEN_VALUES = [
    'Kamień',
    'Sztukateria gipsowa',
    'Sztukateria styropianowa',
    'Klinkier',
    'Cegła',
    'Drewno',
    'Tynk'
] as const;

export const KDF_KSZTALT_DRZWI_VALUES = [
    'Prostokątne',
    'Sklepione',
    'Inne'
] as const;

export const KDF_BRAMA_VALUES = [
    'Brak',
    'Na dziedziniec',
    'Do garażu'
] as const;

export const KDF_DETALE_VALUES = [
    'Gzyms',
    'Attyka',
    'Balkon',
    'Loggia',
    'Wykusz',
    'Ryzalit',
    'Pilaster',
    'Portal',
    'Obramowania okienne',
    'Szprosy',
    'Okiennice',
    'Lukarna',
    'Balustrada',
    'Krata ozdobna',
    'Ornament elewacyjny',
    'Detale metalowe',
    'Detale kamienne',
    'Brak detali',
    'Inny',
    'Nieznany'
] as const;

export const KDF_TYP_DACHU_VALUES = [
    'Dach płaski',
    'Dach skośny'
] as const;

export const HISTORIA_OKRES_VALUES = [
    '700-1250 (Budownictwo wczesnodziejowe)',
    '1250-1450 (Gotyk)',
    '1450-1550 (Transformacja)',
    '1550-1640 (Manieryzm)',
    '1640-1795 (Barok)',
    '1780-1870 (Romantyzm)',
    '1870-1895 (Eklektyzm, historyzm)',
    '1895-1914 (Secesja)',
    '1914-1980 (Modernizm)',
    '1980-1999 (Późny XX wiek)',
    '2000-2025 (Wczesny XXI wiek)'
] as const;

export const PLANOWANIE_TYP_KRAJOBRAZU_VALUES = [
    '2. Bagienno-łąkowe - głównie bezleśne',
    '3. Leśne',
    '6. Wiejskie',
    '7. Mozaikowe',
    '8. Podmiejskie i osadnicze',
    '9. Miejskie',
    '11. Wodnogospodarcze',
    '12. Przemysłowe i energetyczne',
    '14. Komunikacyjne'
] as const;

export const ZA_BARIERY_VALUES = [
    'Brak windy',
    'Brak podjazdu',
    'Schody bez alternatywy',
    'Zbyt wąskie drzwi',
    'Próg utrudniający dostęp',
    'Brak drzwi automatycznych',
    'Brak platformy/podnośnika',
    'Brak toalety dostępnej',
    'Brak oznaczeń dla niewidomych',
    'Brak kontrastu wizualnego',
    'Brak informacji głosowej',
    'Brak miejsca parkingowego dla osób z niepełnosprawnościami',
    'Niedostępne korytarze',
    'Brak dostępnej recepcji/domofonu',
    'Inna bariera',
    'Brak barier',
    'Nieznane bariery'
] as const;

const nullableIntRange = (minimum: number, maximum: number): SomeJSONSchema => ({
    type: 'integer',
    minimum,
    maximum,
    nullable: true
});

const nullableNumberRange = (minimum: number, maximum: number): SomeJSONSchema => ({
    type: 'number',
    minimum,
    maximum,
    nullable: true
});

const nullableBoolean: SomeJSONSchema = {
    type: 'boolean',
    nullable: true
};

const nullableString = (maxLength: number = 255): SomeJSONSchema => ({
    type: 'string',
    maxLength,
    nullable: true
});

const nullableEnum = (values: readonly string[]): SomeJSONSchema => ({
    type: 'string',
    enum: [...values, null],
    nullable: true
});

const nullableEnumArray = (values: readonly string[]): SomeJSONSchema => ({
    type: 'array',
    items: {
        type: 'string' as const,
        enum: [...values]
    },
    uniqueItems: true,
    maxItems: values.length,
    nullable: true
} as SomeJSONSchema);

const nullableScale1To5: SomeJSONSchema = nullableIntRange(1, 5);

export const fieldSchemaConfig: { [key in keyof typeof allAttributesConfig]: SomeJSONSchema } = { /*eslint-disable @typescript-eslint/camelcase */
    // Location (read-only open data; schemas still enforce verification payload integrity)
    lokalizacja_id_gml: nullableString(128),
    lokalizacja_lat: nullableNumberRange(-90, 90),
    lokalizacja_lon: nullableNumberRange(-180, 180),
    lokalizacja_crs: nullableString(64),
    lokalizacja_wysokosc_npm: nullableNumberRange(-500, 9000),
    lokalizacja_ulica: nullableString(255),
    lokalizacja_numer: nullableString(64),
    lokalizacja_kod_pocztowy: nullableString(32),

    // Land use
    uzytkowanie_status: nullableEnum(UZYTKOWANIE_STATUS_VALUES),
    uzytkowanie_funkcja_ogolna: nullableEnum(UZYTKOWANIE_FUNKCJA_OGOLNA_VALUES),
    uzytkowanie_funkcja_szczegolowa: nullableIntRange(0, 10000),

    // Typology & size
    typologia_uklad_zabudowy: nullableEnum(TYPOLOGIA_UKLAD_ZABUDOWY_VALUES),
    typologia_intensywnosc: nullableEnum(TYPOLOGIA_INTENSYWNOSC_VALUES),
    typologia_typ_zabudowy: nullableEnum(TYPOLOGIA_TYP_ZABUDOWY_VALUES),
    typologia_kat_srodkowy: nullableNumberRange(0, 90),
    typologia_dominanta: nullableBoolean,
    typologia_rodzaj_dominanty: nullableEnum(TYPOLOGIA_RODZAJ_DOMINANTY_VALUES),
    typologia_aktywny_parter: nullableScale1To5,
    typologia_ilosc_kondygnacji: nullableIntRange(1, 200),
    typologia_powierzchnia_parteru: nullableNumberRange(0, 500000),
    typologia_wysokosc_maksymalna: nullableNumberRange(0, 1000),
    typologia_zwartosc_zabudowy: nullableNumberRange(0, 10000),

    // Construction, detail, form
    konstrukcja_detal_forma_material_elewacji: nullableEnum(KDF_MATERIAL_ELEWACJI_VALUES),
    konstrukcja_detal_forma_material_dachu: nullableEnum(KDF_MATERIAL_DACHU_VALUES),
    konstrukcja_detal_forma_material_okien: nullableEnum(KDF_MATERIAL_OKIEN_DRZWI_VALUES),
    konstrukcja_detal_forma_okapnik: nullableBoolean,
    konstrukcja_detal_forma_obramowanie_okien: nullableEnum(KDF_OBRAMOWANIE_OKIEN_VALUES),
    konstrukcja_detal_forma_okiennice: nullableBoolean,
    konstrukcja_detal_forma_material_drzwi: nullableEnum(KDF_MATERIAL_OKIEN_DRZWI_VALUES),
    konstrukcja_detal_forma_ksztalt_drzwi: nullableEnum(KDF_KSZTALT_DRZWI_VALUES),
    konstrukcja_detal_forma_portal: nullableBoolean,
    konstrukcja_detal_forma_brama: nullableEnum(KDF_BRAMA_VALUES),
    konstrukcja_detal_forma_detale: nullableEnumArray(KDF_DETALE_VALUES),
    konstrukcja_detal_forma_nachylenie_dachu: nullableIntRange(0, 90),
    konstrukcja_detal_forma_kolor_dachu_rgb: {
        type: 'string',
        pattern: '^#[0-9A-Fa-f]{6}$',
        nullable: true
    },
    konstrukcja_detal_forma_typ_dachu: nullableEnum(KDF_TYP_DACHU_VALUES),

    // History
    historia_okres: nullableEnum(HISTORIA_OKRES_VALUES),

    // Planning
    planowanie_typ_krajobrazu: nullableEnum(PLANOWANIE_TYP_KRAJOBRAZU_VALUES),
    planowanie_krajobraz_priorytetowy: nullableBoolean,

    // Sustainable adaptability
    zrownowazona_adaptacyjnosc_dostepnosc_niepelnosprawni: nullableBoolean,
    zrownowazona_adaptacyjnosc_bariery_architektoniczne: nullableEnumArray(ZA_BARIERY_VALUES),
    zrownowazona_adaptacyjnosc_komunikacja_publiczna_odleglosc: nullableIntRange(0, 100000),

    // Community
    spoleczenstwo_bezpieczenstwo: nullableScale1To5,
    spoleczenstwo_identyfikacja_miejsce: nullableScale1To5,
    spoleczenstwo_percepcja_rozpoznawalnosc: nullableScale1To5,
    spoleczenstwo_percepcja_obrazowosc: nullableScale1To5,
    spoleczenstwo_percepcja_atrakcyjnosc: nullableScale1To5,
    spoleczenstwo_percepcja_czytelnosc: nullableScale1To5,
    spoleczenstwo_inicjatywa_spoleczna: nullableBoolean
};
