import React, { Fragment, useCallback } from 'react';
import { VerifyIcon } from '../../../components/icons';
import { useTranslation } from '../../../i18n';

import './verification.css';

export interface VerificationProps {
    slug: string;
    onVerify: (slug: string, verify: boolean, x: number, y: number) => void;
    user_verified: boolean;
    user_verified_as: string | boolean | string[];
    verified_count: number;
    allow_verify: boolean;
}

export const Verification: React.FC<VerificationProps> = ({
    slug,
    onVerify,
    user_verified,
    user_verified_as,
    verified_count,
    allow_verify,
}) => {
    const { t } = useTranslation();

    const handleClick = useCallback((verify: boolean) => (e: React.MouseEvent) => {
        e.preventDefault();
        const x = e.clientX / document.body.clientWidth;
        const y = e.clientY / document.body.clientHeight;
        onVerify(slug, verify, x, y);
    }, [slug, onVerify]);

    let displayVerifiedAs: string;
    if (typeof user_verified_as === 'boolean') {
        displayVerifiedAs = user_verified_as ? t('common.actions.yes') : t('common.actions.no');
    } else if (Array.isArray(user_verified_as)) {
        displayVerifiedAs = user_verified_as.join(', ');
    } else {
        displayVerifiedAs = user_verified_as ?? '';
    }

    const verifiedTitle = verified_count === 1
        ? t('buildings.verification.verifiedBySingular')
        : t('buildings.verification.verifiedByPlural', { count: verified_count || 0 });

    return (
        <div className="verification-container">
            <span
                className="verification-status"
                title={verifiedTitle}
            >
                <VerifyIcon />
                {verified_count || 0}
            </span>
            {user_verified ? (
                <Fragment>
                    {t('buildings.verification.verifiedAs')}{' '}
                    &bdquo;<span>{displayVerifiedAs}</span>&rdquo;
                    <button
                        className="btn btn-danger"
                        title={t('buildings.verification.removeTitle')}
                        disabled={!allow_verify}
                        onClick={handleClick(false)}
                    >
                        {t('common.actions.remove')}
                    </button>
                </Fragment>
            ) : (
                <Fragment>
                    <button
                        className="btn btn-success"
                        title={t('buildings.verification.verifyTitle')}
                        disabled={!allow_verify}
                        onClick={handleClick(true)}
                    >
                        {t('common.actions.verify')}
                    </button>
                </Fragment>
            )}
        </div>
    );
};

export default Verification;
