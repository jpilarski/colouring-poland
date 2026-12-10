import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { authApi } from '../../../api';
import ErrorBox from '../../../components/error-box';
import { SpinnerIcon } from '../../../components/icons';
import InfoBox from '../../../components/info-box';
import SupporterLogos from '../../../components/supporter-logos';
import { ccConfig as config } from '../../../config/ccConfig';
import { useTranslation } from '../../../i18n';

export const SignUp: React.FC = () => {
    const { t } = useTranslation();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const [submittedMessage, setSubmittedMessage] = useState<string | undefined>(undefined);
    const [submittedEmail, setSubmittedEmail] = useState<string>('');

    const [email, setEmail] = useState('');
    const [confirmEmail, setConfirmEmail] = useState('');

    const onSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();
            if (isLoading || submittedMessage) {
                return;
            }
            setError(undefined);
            const normalized = email.trim();
            if (normalized.toLowerCase() !== confirmEmail.trim().toLowerCase()) {
                setError(t('auth.signup.emailMismatch'));
                return;
            }

            setIsLoading(true);
            try {
                const res = await authApi.requestRegistrationEmail({
                    email: normalized,
                    confirmEmail: confirmEmail.trim()
                });
                if (res.error) {
                    setError(res.error);
                } else {
                    setSubmittedEmail(normalized);
                    setSubmittedMessage(res.message || t('auth.signup.defaultSubmitted'));
                }
            } catch (err: any) {
                const msg = err?.data?.error || err?.message || t('common.errors.unexpected');
                setError(msg);
            } finally {
                setIsLoading(false);
            }
        },
        [email, confirmEmail, isLoading, submittedMessage, t]
    );

    const handleRetryEmail = () => {
        setSubmittedMessage(undefined);
        setSubmittedEmail('');
        setError(undefined);
    };

    const msgName = t('auth.signup.welcome', { cityName: config.cityName });
    const issuesURL = `${config.githubURL}/issues`;
    const discussURL = `${config.githubURL}/discussions`;

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">{t('auth.signup.title')}</h1>
                <InfoBox msg={msgName}>
                    <br />{t('auth.login.feedbackPrefix')}{' '}
                    <a href={discussURL}>{t('auth.login.discussLink')}</a>{' '}
                    {t('auth.login.feedbackAnd')}{' '}
                    <a href={issuesURL}>{t('auth.login.issuesLink')}</a>.
                </InfoBox>
                {submittedMessage ? (
                    <div>
                        <h2 className="h4">{t('auth.signup.checkInboxTitle')}</h2>
                        <InfoBox msg={submittedMessage} />
                        <p className="text-muted">
                            {t('auth.signup.sentToPrefix')} <strong>{submittedEmail}</strong>
                        </p>
                        <div className="buttons-container with-space">
                            <Link to="/login.html" className="btn btn-primary">
                                {t('auth.signup.goToLogin')}
                            </Link>
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={handleRetryEmail}
                            >
                                {t('auth.signup.retryEmail')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <p>{t('auth.signup.intro')}</p>
                        {error && <ErrorBox msg={error} />}
                        <form onSubmit={onSubmit}>
                            <label htmlFor="email">{t('auth.signup.emailLabel')}</label>
                            <input
                                name="email"
                                id="email"
                                className="form-control"
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder={t('auth.signup.emailPlaceholder')}
                                required
                                maxLength={254}
                            />
                            <InfoBox msg={t('auth.signup.domainInfo')} />

                            <label htmlFor="confirm_email">{t('auth.signup.confirmEmailLabel')}</label>
                            <input
                                name="confirm_email"
                                id="confirm_email"
                                className="form-control"
                                type="email"
                                value={confirmEmail}
                                onChange={e => setConfirmEmail(e.target.value)}
                                required
                                maxLength={254}
                            />

                            <div className="buttons-container with-space">
                                <input
                                    type="submit"
                                    disabled={isLoading}
                                    value={isLoading ? t('auth.signup.submitting') : t('auth.signup.submit')}
                                    className="btn btn-primary"
                                />
                                {isLoading && <span><SpinnerIcon />{t('auth.signup.submittingSpinner')}</span>}
                            </div>

                            {t('auth.signup.haveAccountPrompt')}

                            <div className="buttons-container with-space">
                                <Link to="/login.html" className="btn btn-outline-dark">{t('auth.signup.loginButton')}</Link>
                            </div>
                        </form>
                    </>
                )}
            </section>
            <hr />
            <section className="main-col">
                <SupporterLogos />
            </section>
        </article>
    );
};
