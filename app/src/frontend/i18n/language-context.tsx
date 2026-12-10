import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
    DEFAULT_LANGUAGE,
    LANG_COOKIE_NAME,
    SupportedLanguage,
    TranslationKey,
    TranslationParams,
    translate,
    translateEnum,
} from './core';

export interface LanguageContextValue {
    lang: SupportedLanguage;
    setLang: (nextLang: SupportedLanguage) => void;
    t: (key: TranslationKey, params?: TranslationParams) => string;
    tEnum: (field: string, dbValue: string | null | undefined) => string;
}

const defaultContextValue: LanguageContextValue = {
    lang: DEFAULT_LANGUAGE,
    setLang: () => undefined,
    t: (key, params) => translate(key, params, DEFAULT_LANGUAGE),
    tEnum: (field, dbValue) => translateEnum(field, dbValue, DEFAULT_LANGUAGE),
};

export const LanguageContext = createContext<LanguageContextValue>(defaultContextValue);

interface LanguageProviderProps {
    initialLang?: SupportedLanguage;
    children?: React.ReactNode;
}

export const LanguageProvider: React.FC<LanguageProviderProps> = ({
    initialLang = DEFAULT_LANGUAGE,
    children,
}) => {
    const [lang, setLangState] = useState<SupportedLanguage>(initialLang);

    const setLang = useCallback((nextLang: SupportedLanguage) => {
        setLangState(nextLang);
        if (typeof document !== 'undefined') {
            document.cookie = `${LANG_COOKIE_NAME}=${nextLang}; path=/; max-age=31536000; SameSite=Lax`;
            document.documentElement.lang = nextLang;
        }
    }, []);

    useEffect(() => {
        if (typeof document !== 'undefined') {
            document.documentElement.lang = lang;
        }
    }, [lang]);

    const t = useCallback(
        (key: TranslationKey, params?: TranslationParams) => translate(key, params, lang),
        [lang]
    );

    const tEnum = useCallback(
        (field: string, dbValue: string | null | undefined) => translateEnum(field, dbValue, lang),
        [lang]
    );

    const value = useMemo<LanguageContextValue>(
        () => ({ lang, setLang, t, tEnum }),
        [lang, setLang, t, tEnum]
    );

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
};

export function useTranslation(): LanguageContextValue {
    return useContext(LanguageContext);
}
