import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../auth-context';
import { useQuery } from '../../../hooks';
import ErrorBox from '../../../components/error-box';
import { SpinnerIcon } from '../../../components/icons';
import InfoBox from '../../../components/info-box';
import SupporterLogos from '../../../components/supporter-logos';
import { ccConfig as config } from '../../../config/ccConfig';
import { useTranslation } from '../../../i18n';

export const Login: React.FC = () => {
    const { isLoading, login } = useAuth();
    const { t } = useTranslation();
    const query = useQuery();

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [error, setError] = useState(undefined);

    const registeredSuccess = query.registered === '1';
    const activationSuccess = query.activated === '1';
    const activationError = query.activation_error === '1';
    const passwordResetSuccess = query.password_reset === '1';
    const accountDeletedSuccess = query.account_deleted === '1';

    const onSubmit = useCallback((e) => {
        e.preventDefault();
        setError(undefined);

        login({ username, password }, setError);
    }, [username, password, login]);

    const msgText = t('auth.login.welcome', { cityName: config.cityName });
    const issuesURL = config.githubURL + "/issues";
    const discussURL = config.githubURL + "/discussions";

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">{t('auth.login.title')}</h1>
                <InfoBox msg={msgText}>
                    <br />{t('auth.login.feedbackPrefix')}{' '}
                    <a href={discussURL}>{t('auth.login.discussLink')}</a>{' '}
                    {t('auth.login.feedbackAnd')}{' '}
                    <a href={issuesURL}>{t('auth.login.issuesLink')}</a>.
                </InfoBox>
                {registeredSuccess && (
                    <InfoBox msg={t('auth.login.registeredSuccess')} />
                )}
                {activationSuccess && (
                    <InfoBox msg={t('auth.login.activationSuccess')} />
                )}
                {activationError && (
                    <ErrorBox msg={t('auth.login.activationError')} />
                )}
                {passwordResetSuccess && (
                    <InfoBox msg={t('auth.login.passwordResetSuccess')} />
                )}
                {accountDeletedSuccess && (
                    <InfoBox msg={t('auth.login.accountDeletedSuccess')} />
                )}
                {error && <ErrorBox msg={error} />}
                <form onSubmit={onSubmit}>
                    <label htmlFor="username">{t('auth.login.usernameLabel')}</label>
                    <input name="username" id="username"
                        className="form-control" type="text"
                        value={username} onChange={e => setUsername(e.target.value)}
                        placeholder={t('auth.login.usernamePlaceholder')} required
                    />

                    <label htmlFor="password">{t('auth.login.passwordLabel')}</label>
                    <input name="password" id="password"
                        className="form-control"
                        type={showPassword ? 'text' : 'password'}
                        value={password} onChange={e => setPassword(e.target.value)}
                        required
                    />

                    <div className="form-check">
                        <input id="show_password" name="show_password"
                            className="form-check-input" type="checkbox"
                            checked={showPassword}
                            onChange={e => setShowPassword(e.target.checked)}
                        />
                        <label htmlFor="show_password" className="form-check-label">{t('auth.login.showPassword')}</label>
                    </div>

                    <Link to="/forgotten-password.html">{t('auth.login.forgotLink')}</Link>

                    <div className="buttons-container with-space">
                        <input type="submit" disabled={isLoading} value={t('auth.login.submit')} className="btn btn-primary" />
                        {isLoading && <span><SpinnerIcon />{t('auth.login.submitting')}</span>}
                    </div>

                    {t('auth.login.noAccountPrompt')}

                    <div className="buttons-container with-space">
                        <Link to="sign-up.html" className="btn btn-outline-dark">{t('auth.login.signUpButton')}</Link>
                    </div>
                </form>
            </section>
            <hr />
            <section className="main-col">
                <SupporterLogos />
            </section>
        </article>
    );

};
