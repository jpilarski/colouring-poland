import React, { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../auth-context';
import { useQuery } from '../../../hooks';
import ErrorBox from '../../../components/error-box';
import { SpinnerIcon } from '../../../components/icons';
import InfoBox from '../../../components/info-box';
import SupporterLogos from '../../../components/supporter-logos';
import { ccConfig as config } from '../../../config/ccConfig';

export const Login: React.FC = () => {
    const { isLoading, login } = useAuth();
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

    const msgText = `Welcome to Colouring ${config.cityName}. You're one of the first people to use the site!`;
    const issuesURL = config.githubURL + "/issues";
    const discussURL = config.githubURL + "/discussions";

    return (
        <article>
            <section className="main-col">
                <h1 className="h2">Log in</h1>
                <InfoBox msg={msgText}>
                    <br />Please <a href={discussURL}>discuss suggestions for improvements</a> and {' '}
                    <a href={issuesURL}>report issues or problems</a>.
                </InfoBox>
                {registeredSuccess && (
                    <InfoBox msg="Konto zostało utworzone. Możesz się teraz zalogować." />
                )}
                {activationSuccess && (
                    <InfoBox msg="Konto zostało aktywowane. Możesz się teraz zalogować." />
                )}
                {activationError && (
                    <ErrorBox msg="Link aktywacyjny jest nieprawidłowy lub wygasł." />
                )}
                {passwordResetSuccess && (
                    <InfoBox msg="Hasło zostało zmienione. Możesz się teraz zalogować nowym hasłem." />
                )}
                {accountDeletedSuccess && (
                    <InfoBox msg="Konto zostało usunięte." />
                )}
                {error && <ErrorBox msg={error} />}
                <form onSubmit={onSubmit}>
                    <label htmlFor="username">Username*</label>
                    <input name="username" id="username"
                        className="form-control" type="text"
                        value={username} onChange={e => setUsername(e.target.value)}
                        placeholder="Twój pseudonim w serwisie" required
                    />

                    <label htmlFor="password">Password</label>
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
                        <label htmlFor="show_password" className="form-check-label">Show password?</label>
                    </div>

                    <Link to="/forgotten-password.html">Nie pamiętasz loginu lub hasła?</Link>

                    <div className="buttons-container with-space">
                        <input type="submit" disabled={isLoading} value="Log In" className="btn btn-primary" />
                        {isLoading && <span><SpinnerIcon />Logging in...</span>}
                    </div>

                    Would you like to create an account instead?

                    <div className="buttons-container with-space">
                        <Link to="sign-up.html" className="btn btn-outline-dark">Sign Up</Link>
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
