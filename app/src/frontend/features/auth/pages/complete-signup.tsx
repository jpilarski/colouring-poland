import React, { useEffect, useState, FormEvent } from 'react';
import { RouteComponentProps } from 'react-router';
import { Link } from 'react-router-dom';

import { authApi } from '../../../api';
import ErrorBox from '../../../components/error-box';
import { SpinnerIcon } from '../../../components/icons';
import InfoBox from '../../../components/info-box';
import { PasswordChecklist, isPasswordValid } from '../components/password-checklist';
import { UsernameChecklist, isUsernameValid } from '../components/username-checklist';
import { useTranslation } from '../../../i18n';

export const CompleteSignUp: React.FC<RouteComponentProps> = (props) => {
    const { t } = useTranslation();
    const [token, setToken] = useState<string | null>(null);
    const [tokenStatus, setTokenStatus] = useState<'checking' | 'valid' | 'invalid'>('checking');
    const [tokenError, setTokenError] = useState<string | undefined>(undefined);

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);

    const [error, setError] = useState<string | undefined>(undefined);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        let cancelled = false;
        const queryParams = new URLSearchParams(props.location.search);
        const queryToken = queryParams.get('token');

        if (typeof window !== 'undefined' && window.history?.replaceState && queryToken) {
            window.history.replaceState(null, '', window.location.pathname);
        }

        if (!queryToken) {
            setTokenStatus('invalid');
            setTokenError('Brak tokenu rejestracyjnego. Skorzystaj z linku otrzymanego w wiadomości e-mail.');
            return;
        }

        setToken(queryToken);
        authApi.verifyRegistrationToken(queryToken)
            .then(res => {
                if (cancelled) return;
                if (res.valid) {
                    setTokenStatus('valid');
                } else {
                    setTokenStatus('invalid');
                    setTokenError(res.error || 'Link rejestracyjny jest nieprawidłowy lub wygasł.');
                }
            })
            .catch((err: any) => {
                if (cancelled) return;
                setTokenStatus('invalid');
                setTokenError(err?.data?.error || 'Link rejestracyjny jest nieprawidłowy lub wygasł.');
            });

        return () => {
            cancelled = true;
        };
    }, [props.location.search]);

    const validUsername = isUsernameValid(username);
    const validPassword = isPasswordValid(password);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (isLoading || !token) return;
        setError(undefined);

        if (!validUsername) {
            setError('Nazwa użytkownika nie spełnia wymagań.');
            return;
        }
        if (!validPassword) {
            setError('Hasło nie spełnia wymagań bezpieczeństwa.');
            return;
        }
        if (!acceptedTerms) {
            setError('Musisz zaakceptować regulamin i politykę prywatności.');
            return;
        }

        setIsLoading(true);
        try {
            const res = await authApi.completeRegistration({
                token,
                username,
                password,
                acceptedTerms
            });
            if (res.error) {
                setError(res.error);
                setIsLoading(false);
                return;
            }
            if (typeof window !== 'undefined') {
                window.location.replace('/login.html?registered=1');
            }
        } catch (err: any) {
            const msg = err?.data?.error || err?.message || 'Nie udało się utworzyć konta.';
            setError(msg);
            setIsLoading(false);
        }
    };

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">Dokończ rejestrację</h1>
                {tokenStatus === 'checking' && (
                    <p><SpinnerIcon /> Sprawdzanie ważności linku rejestracyjnego...</p>
                )}
                {tokenStatus === 'invalid' && (
                    <div>
                        <ErrorBox msg={tokenError || 'Link rejestracyjny jest nieprawidłowy lub wygasł.'} />
                        <div className="buttons-container with-space">
                            <Link to="/sign-up.html" className="btn btn-primary">
                                Rozpocznij rejestrację ponownie
                            </Link>
                        </div>
                    </div>
                )}
                {tokenStatus === 'valid' && (
                    <>
                        <p>
                            Adres e-mail został zweryfikowany. Wybierz swój pseudonim oraz hasło, aby utworzyć konto.
                        </p>
                        {error && <ErrorBox msg={error} />}
                        <form onSubmit={handleSubmit}>
                            <label htmlFor="username">{t('auth.completeSignup.usernameLabel')}</label>
                            <input
                                name="username"
                                id="username"
                                className="form-control"
                                type="text"
                                value={username}
                                onChange={e => setUsername(e.target.value)}
                                placeholder="Twój pseudonim w serwisie"
                                required
                                minLength={4}
                                maxLength={30}
                                pattern="\w+"
                                title={t('auth.completeSignup.usernamePatternTitle')}
                            />
                            <UsernameChecklist username={username} />

                            <label htmlFor="password">{t('auth.completeSignup.passwordLabel')}</label>
                            <input
                                name="password"
                                id="password"
                                className="form-control"
                                type={showPassword ? 'text' : 'password'}
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                required
                                minLength={10}
                                maxLength={128}
                            />
                            <PasswordChecklist password={password} />

                            <div className="form-check">
                                <input
                                    id="show_password"
                                    name="show_password"
                                    className="form-check-input"
                                    type="checkbox"
                                    checked={showPassword}
                                    onChange={e => setShowPassword(e.target.checked)}
                                />
                                <label className="form-check-label" htmlFor="show_password">
                                    {t('auth.completeSignup.showPassword')}
                                </label>
                            </div>

                            <div className="form-check">
                                <input
                                    id="confirm_conditions"
                                    name="confirm_conditions"
                                    className="form-check-input"
                                    type="checkbox"
                                    checked={acceptedTerms}
                                    onChange={e => setAcceptedTerms(e.target.checked)}
                                    required
                                />
                                <label className="form-check-label" htmlFor="confirm_conditions">
                                    {t('auth.completeSignup.acceptPrefix')}{' '}
                                    <Link to="/privacy-policy.html">{t('auth.completeSignup.privacyPolicyLink')}</Link>{' '}
                                    {t('auth.completeSignup.acceptAnd')}{' '}
                                    <a href="https://github.com/colouring-cities/manual/wiki/F2.-PROTOCOLS-&-CODES-OF-CONDUCT#ccrp-contributor--data-user-data-accuracy--ethical-use-agreement" target="_blank" rel="noopener noreferrer">
                                        {t('auth.completeSignup.agreementLink')}
                                    </a>.
                                </label>
                            </div>

                            <div className="buttons-container with-space">
                                <input
                                    type="submit"
                                    disabled={isLoading || !validUsername || !validPassword || !acceptedTerms}
                                    value={isLoading ? 'Tworzenie konta...' : 'Utwórz konto'}
                                    className="btn btn-primary"
                                />
                                {isLoading && <span><SpinnerIcon />Tworzenie konta...</span>}
                            </div>

                            <InfoBox msg="">
                                {t('auth.completeSignup.ethicsPrefix')}{' '}
                                <a href="https://github.com/colouring-cities/manual/wiki/ETHICAL-FRAMEWORK#ccrp-data-ethics-policies" target="_blank" rel="noopener noreferrer">
                                    {t('auth.completeSignup.ethicsLink')}
                                </a>{t('auth.completeSignup.ethicsSuffix')}
                            </InfoBox>
                        </form>
                    </>
                )}
            </section>
        </article>
    );
};

export default CompleteSignUp;
