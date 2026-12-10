import React, { useState, useEffect, FormEvent } from 'react';
import { Redirect, RouteComponentProps } from 'react-router';
import { Link } from 'react-router-dom';

import ErrorBox from '../../../components/error-box';
import { PasswordChecklist, isPasswordValid } from '../components/password-checklist';
import { authApi } from '../../../api';
import { translate, useTranslation } from '../../../i18n';

const TOKEN_MISSING_MESSAGE = translate('auth.passwordReset.tokenMissing');

export const PasswordReset: React.FC<RouteComponentProps> & { tokenMissingMessage?: string } = (props) => {
    const { t } = useTranslation();
    const [token, setToken] = useState<string | null>(null);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState<string | undefined>(undefined);
    const [success, setSuccess] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const queryParams = new URLSearchParams(props.location.search);
        const queryToken = queryParams.get('token');
        if (!queryToken) {
            setError(t('auth.passwordReset.tokenMissing'));
        } else {
            setToken(queryToken);
            if (typeof window !== 'undefined' && window.history?.replaceState) {
                window.history.replaceState(null, '', window.location.pathname);
            }
        }
    }, [props.location.search, t]);

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(undefined);

        if (!token) {
            setError(t('auth.passwordReset.tokenMissing'));
            return;
        }

        if (!isPasswordValid(password)) {
            setError(t('auth.passwordReset.invalidPassword'));
            return;
        }

        if (password !== confirmPassword) {
            setError(t('auth.passwordReset.passwordMismatch'));
            return;
        }

        setIsLoading(true);

        try {
            const data = await authApi.resetPassword({
                token,
                password,
            });

            if (data.error != undefined) {
                setError(data.error);
            } else if (data.success === true) {
                setSuccess(true);
            } else {
                setError(t('common.errors.unexpected'));
            }
        } catch (err: any) {
            const msg = err?.data?.error || err?.message || t('common.errors.somethingWentWrong');
            setError(msg);
        } finally {
            setIsLoading(false);
        }
    };

    if (success) {
        return <Redirect to="/login.html?password_reset=1" />;
    }

    const validPassword = isPasswordValid(password);

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">{t('auth.passwordReset.title')}</h1>
                <p>
                    {t('auth.passwordReset.introPrefix')}{' '}
                    <Link to="/forgotten-password.html">{t('auth.passwordReset.introLink')}</Link>
                    {t('auth.passwordReset.introSuffix')}
                </p>
                {error && <ErrorBox msg={error} />}
                <form onSubmit={handleSubmit}>
                    <label htmlFor="password">{t('auth.passwordReset.newPasswordLabel')}</label>
                    <input
                        name="password"
                        id="password"
                        className="form-control"
                        type="password"
                        placeholder={t('auth.passwordReset.newPasswordPlaceholder')}
                        required
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                    />

                    <PasswordChecklist password={password} />

                    <label htmlFor="confirmPassword">{t('auth.passwordReset.confirmPasswordLabel')}</label>
                    <input
                        name="confirmPassword"
                        id="confirmPassword"
                        className="form-control"
                        type="password"
                        placeholder={t('auth.passwordReset.confirmPasswordPlaceholder')}
                        required
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                    />

                    <input name="token" id="token" type="hidden" value={token || ''} />

                    <div className="buttons-container">
                        <input
                            type="submit"
                            value={t('auth.passwordReset.submit')}
                            className="btn btn-primary"
                            disabled={isLoading || !validPassword || !token}
                        />
                    </div>
                </form>
            </section>
        </article>
    );
};

PasswordReset.tokenMissingMessage = TOKEN_MISSING_MESSAGE;

export default PasswordReset;
