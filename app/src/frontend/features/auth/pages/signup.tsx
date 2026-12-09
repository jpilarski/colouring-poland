import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { authApi } from '../../../api';
import ErrorBox from '../../../components/error-box';
import { SpinnerIcon } from '../../../components/icons';
import InfoBox from '../../../components/info-box';
import SupporterLogos from '../../../components/supporter-logos';
import { ccConfig as config } from '../../../config/ccConfig';

export const SignUp: React.FC = () => {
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
                setError('Podane adresy e-mail nie są identyczne.');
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
                    setSubmittedMessage(
                        res.message ||
                        'Jeśli podany adres e-mail może zostać użyty do rejestracji, wysłaliśmy na niego wiadomość z dalszymi instrukcjami.'
                    );
                }
            } catch (err: any) {
                const msg = err?.data?.error || err?.message || 'Wystąpił nieoczekiwany błąd.';
                setError(msg);
            } finally {
                setIsLoading(false);
            }
        },
        [email, confirmEmail, isLoading, submittedMessage]
    );

    const handleRetryEmail = () => {
        setSubmittedMessage(undefined);
        setSubmittedEmail('');
        setError(undefined);
    };

    const msgName = `Welcome to Colouring ${config.cityName}. You're one of the first people to sign up!`;
    const issuesURL = `${config.githubURL}/issues`;
    const discussURL = `${config.githubURL}/discussions`;

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">Sign up</h1>
                <InfoBox msg={msgName}>
                    <br />Please <a href={discussURL}>discuss suggestions for improvements</a> and {' '}
                    <a href={issuesURL}>report issues or problems</a>.
                </InfoBox>
                {submittedMessage ? (
                    <div>
                        <h2 className="h4">Sprawdź swoją skrzynkę e-mail</h2>
                        <InfoBox msg={submittedMessage} />
                        <p className="text-muted">
                            Wysłano dla adresu: <strong>{submittedEmail}</strong>
                        </p>
                        <div className="buttons-container with-space">
                            <Link to="/login.html" className="btn btn-primary">
                                Przejdź do logowania
                            </Link>
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={handleRetryEmail}
                            >
                                Literówka w adresie? Popraw
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <p>
                            Podaj swój adres e-mail. Wyślemy na niego jednorazowy link, dzięki któremu wybierzesz pseudonim i hasło oraz utworzysz konto.
                        </p>
                        {error && <ErrorBox msg={error} />}
                        <form onSubmit={onSubmit}>
                            <label htmlFor="email">Email*</label>
                            <input
                                name="email"
                                id="email"
                                className="form-control"
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="user@example.org"
                                required
                                maxLength={254}
                            />
                            <InfoBox msg="Rejestracja wymaga adresu e-mail w jednej z dozwolonych domen instytucjonalnych. Link rejestracyjny jest ważny przez 2 godziny." />

                            <label htmlFor="confirm_email">Confirm email*</label>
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
                                    value={isLoading ? 'Wysyłanie...' : 'Wyślij link rejestracyjny'}
                                    className="btn btn-primary"
                                />
                                {isLoading && <span><SpinnerIcon />Wysyłanie wiadomości...</span>}
                            </div>

                            Do you already have an account?

                            <div className="buttons-container with-space">
                                <Link to="/login.html" className="btn btn-outline-dark">Log in</Link>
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
