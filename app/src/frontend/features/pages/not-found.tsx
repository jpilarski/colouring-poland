import React from 'react';
import { Link, RouteComponentProps } from 'react-router-dom';
import { useTranslation } from '../../i18n';

interface StaticContextWithStatus {
    status?: number;
}

/**
 * Component to fall back on in case of 404 or no other match
 */
export const NotFound: React.FC<Partial<RouteComponentProps>> = ({ staticContext }) => {
    const { t } = useTranslation();

    if (staticContext) {
        (staticContext as StaticContextWithStatus).status = 404;
    }

    return (
        <article>
            <section className="main-col">
                <h1 className="h1">{t('pages.notFound.title')}</h1>
                <p className="lead">
                    {t('pages.notFound.lead')}
                </p>
                <Link className="btn btn-outline-dark" to="/">{t('pages.notFound.backHome')}</Link>
            </section>
        </article>
    );
};
