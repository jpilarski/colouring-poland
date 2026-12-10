import React, { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';

import ErrorBox from '../../../components/error-box';
import InfoBox from '../../../components/info-box';
import { authApi } from '../../../api';
import { ccConfig as config } from '../../../config/ccConfig';
import { useTranslation } from '../../../i18n';

export const ForgottenPassword: React.FC = () => {
    const { t } = useTranslation();
    const [email, setEmail] = useState('');
    const [emailUsed, setEmailUsed] = useState('');
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (isLoading || success) {
            return;
        }
        setError(undefined);
        setIsLoading(true);

        const emailSent = email.trim();
        try {
            const data = await authApi.requestPasswordReset(emailSent);

            if (data.error != undefined) {
                setError(data.error);
            } else if (data.success === true) {
                setSuccess(true);
                setEmailUsed(emailSent);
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

    const handleResetForm = () => {
        setSuccess(false);
        setError(undefined);
        setEmail('');
        setEmailUsed('');
    };

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">Nie pamiętasz loginu lub hasła?</h1>
                {error && <ErrorBox msg={error} />}
                {success ? (
                    <div>
                        <InfoBox
                            msg={`Jeśli adres ${emailUsed} jest powiązany z aktywnym kontem w Colouring ${config.cityName}, wysłaliśmy na niego wiadomość z przypomnieniem loginu oraz linkiem do ustawienia nowego hasła. Sprawdź skrzynkę odbiorczą (oraz folder Spam).`}
                        />
                        <div className="buttons-container with-space">
                            <Link to="/login.html" className="btn btn-primary">
                                Powrót do logowania
                            </Link>
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                onClick={handleResetForm}
                            >
                                Literówka w adresie? Spróbuj ponownie
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <p>
                            Podaj adres e-mail powiązany z Twoim kontem. Wyślemy na niego przypomnienie Twojego loginu oraz link do ustawienia nowego hasła.
                        </p>
                        <form onSubmit={handleSubmit}>
                            <label htmlFor="email">E-mail</label>
                            <input
                                name="email"
                                id="email"
                                className="form-control"
                                type="email"
                                placeholder="Twój adres e-mail"
                                required
                                maxLength={254}
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                            />

                            <div className="buttons-container">
                                <input
                                    type="submit"
                                    value={isLoading ? 'Wysyłanie...' : 'Wyślij link i przypomnienie loginu'}
                                    className="btn btn-primary"
                                    disabled={isLoading}
                                />
                            </div>
                        </form>
                    </>
                )}
            </section>
        </article>
    );
};

export default ForgottenPassword;
