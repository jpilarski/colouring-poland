import React, { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { authApi } from '../../../api';
import { useAuth } from '../auth-context';
import ConfirmationModal from '../../../components/confirmation-modal';
import ErrorBox from '../../../components/error-box';
import InfoBox from '../../../components/info-box';
import { SpinnerIcon } from '../../../components/icons';
import { ccConfig as config } from '../../../config/ccConfig';
import { PasswordChecklist, isPasswordValid } from '../components/password-checklist';
import { useTranslation } from '../../../i18n';

function formatDateTime(value?: Date | string | null): string {
    if (!value) return '-';
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) {
        return String(value);
    }
    return dt.toLocaleString('pl-PL', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

export const MyAccountPage: React.FC = () => {
    const { t } = useTranslation();
    const { isLoading, user, userError, logout, logoutAll, generateApiKey, revokeApiKey, deleteAccount } = useAuth();

    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [generatedApiKey, setGeneratedApiKey] = useState<string | undefined>(undefined);
    const [copiedApiKey, setCopiedApiKey] = useState(false);
    const [error, setError] = useState<string | undefined>(undefined);

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [showPasswords, setShowPasswords] = useState(false);
    const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);
    const [passwordChangeError, setPasswordChangeError] = useState<string | undefined>(undefined);
    const [passwordChangeSuccess, setPasswordChangeSuccess] = useState<string | undefined>(undefined);

    const copyResetTimerRef = useRef<number | undefined>(undefined);

    useEffect(() => {
        return () => {
            if (copyResetTimerRef.current !== undefined) {
                window.clearTimeout(copyResetTimerRef.current);
            }
        };
    }, []);

    const handleLogout = useCallback((e) => {
        e.preventDefault();
        logout(setError);
    }, [logout]);

    const handleLogoutAll = useCallback((e) => {
        e.preventDefault();
        setError(undefined);
        logoutAll(setError);
    }, [logoutAll]);

    const handleRevokeKey = useCallback(async () => {
        setError(undefined);
        const ok = await revokeApiKey(setError);
        if (ok) {
            setGeneratedApiKey(undefined);
            setCopiedApiKey(false);
        }
    }, [revokeApiKey]);

    const handleGenerateKey = useCallback(async (e) => {
        e.preventDefault();
        setError(undefined);
        setCopiedApiKey(false);
        const newKey = await generateApiKey(setError);
        if (newKey) {
            setGeneratedApiKey(newKey);
        }
    }, [generateApiKey]);

    const handleCopyApiKey = useCallback(async () => {
        if (!generatedApiKey) return;
        let copied = false;
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                await navigator.clipboard.writeText(generatedApiKey);
                copied = true;
            }
        } catch {
            copied = false;
        }
        if (!copied) {
            try {
                const textarea = document.createElement('textarea');
                textarea.value = generatedApiKey;
                textarea.setAttribute('readonly', '');
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                copied = document.execCommand('copy');
                document.body.removeChild(textarea);
            } catch {
                copied = false;
            }
        }
        if (copied) {
            setCopiedApiKey(true);
            if (copyResetTimerRef.current !== undefined) {
                window.clearTimeout(copyResetTimerRef.current);
            }
            copyResetTimerRef.current = window.setTimeout(() => {
                setCopiedApiKey(false);
            }, 2500);
        }
    }, [generatedApiKey]);

    const handleChangePassword = useCallback(async (e: FormEvent) => {
        e.preventDefault();
        if (passwordChangeLoading) return;
        setPasswordChangeError(undefined);
        setPasswordChangeSuccess(undefined);

        if (!isPasswordValid(newPassword)) {
            setPasswordChangeError('Nowe hasło nie spełnia wszystkich wymagań bezpieczeństwa.');
            return;
        }
        if (newPassword !== confirmNewPassword) {
            setPasswordChangeError('Podane nowe hasła nie są identyczne.');
            return;
        }

        setPasswordChangeLoading(true);
        try {
            const res = await authApi.changePassword({
                currentPassword,
                newPassword
            });
            if (res.error) {
                setPasswordChangeError(res.error);
            } else {
                setPasswordChangeSuccess(res.message || 'Hasło zostało zmienione.');
                setCurrentPassword('');
                setNewPassword('');
                setConfirmNewPassword('');
            }
        } catch (err: any) {
            const msg = err?.data?.error || err?.message || 'Nie udało się zmienić hasła.';
            setPasswordChangeError(msg);
        } finally {
            setPasswordChangeLoading(false);
        }
    }, [currentPassword, newPassword, confirmNewPassword, passwordChangeLoading]);

    const handleDeleteAccount = useCallback(() => {
        setError(undefined);
        setShowDeleteConfirm(false);
        const pwd = deletePassword;
        setDeletePassword('');
        deleteAccount(pwd, setError, () => {
            window.location.replace('/login.html?account_deleted=1');
        });
    }, [deleteAccount, deletePassword]);

    if (!user && isLoading) {
        return (
            <article>
                <section className="main-col">
                    <SpinnerIcon spin={true} /> {t('auth.myAccount.loading')}
                </section>
            </article>
        );
    }

    const issuesURL = config.githubURL + "/issues";
    const discussURL = config.githubURL + "/discussions";
    const validNewPassword = isPasswordValid(newPassword);

    return (
        <article>
            <section className="main-col">
                {!isLoading && userError && <ErrorBox msg={userError} />}
                {!userError && (<>
                    <h1 className="h1">{t('auth.myAccount.welcome', { username: user.username })}</h1>
                    <p>
                        {t('auth.myAccount.devPrefix', { cityName: config.cityName })}{' '}
                        <a href={discussURL}>{t('auth.login.discussLink')}</a>{' '}
                        {t('auth.login.feedbackAnd')}{' '}
                        <a href={issuesURL}>{t('auth.login.issuesLink')}</a>.
                    </p>
                    <p>
                        {t('auth.myAccount.docsPrefix')}{' '}
                        <Link to="/privacy-policy.html">{t('auth.completeSignup.privacyPolicyLink')}</Link>{' '}
                        {t('auth.completeSignup.acceptAnd')}{' '}
                        <a href="https://github.com/colouring-cities/manual/wiki/F2.-PROTOCOLS-&-CODES-OF-CONDUCT#ccrp-contributor--data-user-data-accuracy--ethical-use-agreement" target="_blank" rel="noopener noreferrer">
                            {t('auth.completeSignup.agreementLink')}
                        </a>.
                    </p>
                    {error && <ErrorBox msg={error} />}
                    <form onSubmit={handleLogout}>
                        <div className="buttons-container">
                            <Link to="/edit/typology-size" className="btn btn-warning"><h1>{t('auth.myAccount.startColouring')}</h1></Link>
                            <input className="btn btn-secondary" type="submit" value={t('auth.myAccount.logOut')} />
                            <button type="button" className="btn btn-outline-secondary" onClick={handleLogoutAll}>
                                Wyloguj ze wszystkich urządzeń
                            </button>
                        </div>
                    </form>

                    <hr />
                    <h2 className="h2">{t('auth.myAccount.detailsHeading')}</h2>
                    <h3 className="h3">{t('auth.myAccount.username')}</h3>
                    <p>{user.username}</p>
                    <h3 className="h3">{t('auth.myAccount.email')}</h3>
                    <p>{user.email || '-'}</p>
                    <h3 className="h3">{t('auth.myAccount.registered')}</h3>
                    <p>{user.registered ? formatDateTime(user.registered) : '-'}</p>
                    <h3 className="h3">Ostatnie logowanie</h3>
                    <p>{formatDateTime(user.last_login_at)}</p>
                    <h3 className="h3">Ważność hasła</h3>
                    <p>
                        {user.password_expires_at
                            ? `Wygasa: ${formatDateTime(user.password_expires_at)}`
                            : 'Bezterminowe'}
                    </p>

                    <hr />
                    <h2 className="h2">Zmień hasło</h2>
                    {passwordChangeError && <ErrorBox msg={passwordChangeError} />}
                    {passwordChangeSuccess && <InfoBox msg={passwordChangeSuccess} />}
                    <form onSubmit={handleChangePassword}>
                        <label htmlFor="current_password">Obecne hasło</label>
                        <input
                            id="current_password"
                            name="current_password"
                            type={showPasswords ? 'text' : 'password'}
                            className="form-control"
                            autoComplete="current-password"
                            required
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                        />

                        <label htmlFor="new_password">Nowe hasło</label>
                        <input
                            id="new_password"
                            name="new_password"
                            type={showPasswords ? 'text' : 'password'}
                            className="form-control"
                            autoComplete="new-password"
                            required
                            minLength={10}
                            maxLength={128}
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                        />
                        <PasswordChecklist password={newPassword} />

                        <label htmlFor="confirm_new_password">Potwierdź nowe hasło</label>
                        <input
                            id="confirm_new_password"
                            name="confirm_new_password"
                            type={showPasswords ? 'text' : 'password'}
                            className="form-control"
                            autoComplete="new-password"
                            required
                            minLength={10}
                            maxLength={128}
                            value={confirmNewPassword}
                            onChange={e => setConfirmNewPassword(e.target.value)}
                        />

                        <div className="form-check mt-2">
                            <input
                                id="show_change_passwords"
                                type="checkbox"
                                className="form-check-input"
                                checked={showPasswords}
                                onChange={e => setShowPasswords(e.target.checked)}
                            />
                            <label htmlFor="show_change_passwords" className="form-check-label">
                                Pokaż hasła
                            </label>
                        </div>

                        <div className="buttons-container with-space">
                            <input
                                type="submit"
                                className="btn btn-primary"
                                value={passwordChangeLoading ? 'Zapisywanie...' : 'Zmień hasło'}
                                disabled={
                                    passwordChangeLoading ||
                                    !currentPassword ||
                                    !validNewPassword ||
                                    newPassword !== confirmNewPassword
                                }
                            />
                        </div>
                    </form>

                    <hr />

                    <h2 className="h2">{t('auth.myAccount.technicalHeading')}</h2>
                    <p>{t('auth.myAccount.technicalIntro')}</p>
                    <h3 className="h3">{t('auth.myAccount.apiKeyHeading')}</h3>
                    {generatedApiKey ? (
                        <div className="alert alert-warning" role="alert">
                            <strong>Skopiuj klucz API teraz – jest wyświetlany tylko jeden raz:</strong>
                            <div className="mt-2 d-flex flex-wrap align-items-center gap-2">
                                <code style={{ wordBreak: 'break-all' }}>{generatedApiKey}</code>
                                <button
                                    type="button"
                                    className="btn btn-sm btn-outline-dark"
                                    onClick={handleCopyApiKey}
                                >
                                    {copiedApiKey ? 'Skopiowano ✓' : 'Kopiuj klucz'}
                                </button>
                            </div>
                            <small className="d-block mt-2">
                                Ze względów bezpieczeństwa w bazie przechowywany jest wyłącznie skrót kryptograficzny (SHA-256). Po opuszczeniu lub odświeżeniu strony klucz nie będzie już widoczny.
                            </small>
                        </div>
                    ) : (
                        <p>
                            {user.has_api_key
                                ? 'Klucz API jest aktywny (ukryty ze względów bezpieczeństwa). Wygenerowanie nowego klucza unieważni poprzedni.'
                                : '-'}
                        </p>
                    )}
                    <form onSubmit={handleGenerateKey} className="form-group mb-3 d-flex flex-wrap gap-2">
                        <input
                            className="btn btn-secondary"
                            type="submit"
                            value={user.has_api_key || generatedApiKey ? t('auth.myAccount.apiKeyRegenerate') : t('auth.myAccount.apiKeyGenerate')}
                        />
                        {(user.has_api_key || generatedApiKey) && (
                            <button type="button" className="btn btn-outline-danger" onClick={handleRevokeKey}>
                                Usuń klucz API
                            </button>
                        )}
                    </form>

                    <h3 className="h3">{t('auth.myAccount.openSourceHeading')}</h3>
                    {t('auth.myAccount.openSourcePrefix', { cityName: config.cityName })} <a href={config.githubURL} target="_blank" rel="noopener noreferrer">colouring-poland</a> {t('auth.myAccount.openSourceSuffix')}

                    <hr />

                    <h2 className="h2">{t('auth.myAccount.actionsHeading')}</h2>
                    <div className="mb-3">
                        <a
                            href="/api/users/me/export"
                            download="colouring-poland-moje-dane.json"
                            className="btn btn-outline-primary"
                        >
                            Pobierz moje dane (JSON)
                        </a>
                    </div>
                    <form
                        onSubmit={e => {
                            e.preventDefault();
                            setShowDeleteConfirm(true);
                        }}
                        className="form-group mb-3"
                    >
                        <input className="btn btn-danger" type="submit" value={t('auth.myAccount.deleteAccount')} />
                    </form>

                    <ConfirmationModal
                        show={showDeleteConfirm}
                        title={t('auth.myAccount.deleteModalTitle')}
                        description={t('auth.myAccount.deleteModalDesc')}
                        confirmButtonText={t('auth.myAccount.deleteAccount')}
                        confirmButtonClass="btn-danger"
                        confirmDisabled={deletePassword.length === 0}
                        onConfirm={() => handleDeleteAccount()}
                        onCancel={() => {
                            setShowDeleteConfirm(false);
                            setDeletePassword('');
                        }}
                    >
                        <label htmlFor="delete-account-password" className="form-label">{t('auth.myAccount.deletePasswordLabel')}</label>
                        <input
                            id="delete-account-password"
                            type="password"
                            className="form-control"
                            autoComplete="current-password"
                            value={deletePassword}
                            onChange={e => setDeletePassword(e.target.value)}
                        />
                    </ConfirmationModal>
                </>)}
            </section>
        </article>
    );
};
