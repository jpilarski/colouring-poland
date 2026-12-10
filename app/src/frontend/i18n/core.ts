import plAuth from './locales/pl/auth.json';
import plBuildings from './locales/pl/buildings.json';
import plCommon from './locales/pl/common.json';
import plMap from './locales/pl/map.json';
import plPages from './locales/pl/pages.json';

export type SupportedLanguage = 'pl' | 'en';

export const DEFAULT_LANGUAGE: SupportedLanguage = 'pl';
export const LANG_COOKIE_NAME = 'cp.lang';

const plDictionary = {
    ...plCommon,
    ...plAuth,
    ...plBuildings,
    ...plMap,
    ...plPages,
} as const;

export type TranslationKey = keyof typeof plDictionary;
export type TranslationParams = Record<string, string | number>;

const dictionaries: Record<SupportedLanguage, Partial<Record<TranslationKey, string>>> = {
    pl: plDictionary,
    // English dictionary will be populated when bilingual UI mode is enabled.
    en: {},
};

const enumTranslations: Record<SupportedLanguage, Record<string, Record<string, string>>> = {
    pl: {},
    en: {},
};

/**
 * Parse preferred language from an HTTP Cookie header or document.cookie string.
 * Falls back to DEFAULT_LANGUAGE ('pl') when missing or unsupported.
 */
export function parseLangCookie(cookieHeader?: string | null): SupportedLanguage {
    if (!cookieHeader || typeof cookieHeader !== 'string') {
        return DEFAULT_LANGUAGE;
    }

    const parts = cookieHeader.split(';');
    for (const part of parts) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx === -1) continue;
        const name = trimmed.slice(0, eqIdx).trim();
        if (name === LANG_COOKIE_NAME) {
            const rawVal = trimmed.slice(eqIdx + 1).trim().toLowerCase();
            if (rawVal === 'pl' || rawVal === 'en') {
                return rawVal;
            }
        }
    }

    return DEFAULT_LANGUAGE;
}

/**
 * Translate a strongly typed UI key with optional {{param}} interpolation.
 * Always falls back to the Polish dictionary so no empty labels are rendered.
 */
export function translate(
    key: TranslationKey,
    params?: TranslationParams,
    lang: SupportedLanguage = DEFAULT_LANGUAGE
): string {
    const template = dictionaries[lang]?.[key] ?? plDictionary[key] ?? key;
    if (!params) {
        return template;
    }

    return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, paramName: string) => {
        const value = params[paramName];
        return value !== undefined && value !== null ? String(value) : '';
    });
}

/**
 * Translate a database ENUM display value.
 * Database ENUM values are stored in Polish, so Polish mode returns them directly.
 */
export function translateEnum(
    field: string,
    dbValue: string | null | undefined,
    lang: SupportedLanguage = DEFAULT_LANGUAGE
): string {
    if (dbValue === null || dbValue === undefined) {
        return '';
    }
    if (lang === 'pl') {
        return dbValue;
    }
    return enumTranslations[lang]?.[field]?.[dbValue] ?? dbValue;
}
