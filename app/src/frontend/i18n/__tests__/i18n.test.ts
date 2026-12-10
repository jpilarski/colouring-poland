import React from 'react';
import { renderToString } from 'react-dom/server';

import {
    DEFAULT_LANGUAGE,
    LanguageProvider,
    parseLangCookie,
    translate,
    translateEnum,
    useTranslation,
} from '../index';
import { Verification } from '../../features/buildings/inputs/verification';

describe('i18n engine', () => {
    it('translates Polish keys and interpolates parameters', () => {
        expect(translate('common.nav.logIn')).toBe('Zaloguj się');
        expect(translate('common.nav.account', { username: 'test_user' })).toBe('Konto (test_user)');
        expect(translate('buildings.verification.verifiedByPlural', { count: 4 })).toBe('Zweryfikowane przez 4 os.');
    });

    it('falls back to Polish dictionary when English key is not yet populated', () => {
        expect(translate('common.nav.viewMaps', undefined, 'en')).toBe('Przeglądaj mapę');
    });

    it('returns database ENUM values directly in Polish and handles nullish inputs', () => {
        expect(translateEnum('konstrukcja_detal_forma_detale', 'Gzyms', 'pl')).toBe('Gzyms');
        expect(translateEnum('konstrukcja_detal_forma_detale', null, 'pl')).toBe('');
        expect(translateEnum('konstrukcja_detal_forma_detale', undefined, 'en')).toBe('');
    });

    it('parses cp.lang cookie safely and defaults to pl', () => {
        expect(parseLangCookie(undefined)).toBe(DEFAULT_LANGUAGE);
        expect(parseLangCookie('')).toBe('pl');
        expect(parseLangCookie('cp.lang=pl')).toBe('pl');
        expect(parseLangCookie('cp.lang=en')).toBe('en');
        expect(parseLangCookie('cp.session=xyz; cp.lang=EN; theme=dark')).toBe('en');
        expect(parseLangCookie('cp.lang=de')).toBe('pl');
    });

    it('renders translated text via LanguageProvider during SSR', () => {
        const Sample: React.FC = () => {
            const { t, lang } = useTranslation();
            return React.createElement('span', null, `${lang}:${t('pages.notFound.title')}`);
        };
        const html = renderToString(
            React.createElement(
                LanguageProvider,
                { initialLang: 'pl' },
                React.createElement(Sample)
            )
        );
        expect(html).toContain('pl:Nie znaleziono strony');
    });

    it('formats array values with comma separator in Verification badge', () => {
        const html = renderToString(
            React.createElement(
                LanguageProvider,
                { initialLang: 'pl' },
                React.createElement(Verification, {
                    slug: 'konstrukcja_detal_forma_detale',
                    onVerify: () => undefined,
                    user_verified: true,
                    user_verified_as: ['Gzyms', 'Obramowania okienne'],
                    verified_count: 1,
                    allow_verify: true,
                })
            )
        );
        expect(html).toContain('Zweryfikowano jako');
        expect(html).toContain('Gzyms, Obramowania okienne');
        expect(html).not.toContain('GzymsObramowania');
    });
});
