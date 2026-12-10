import nodemailer from 'nodemailer';
import url, { URL } from 'url';

import {
    generateActivationToken,
    generateApiKey,
    hashTokenSha256
} from '../../common/tokens';
import { assertPasswordNotCompromised } from '../../common/passwordLeakCheck';
import {
    validateAcceptedTerms,
    validateEmail,
    validatePassword,
    validateUsername
} from '../../common/validation';
import {
    getAuthLockoutMinutes,
    getAuthMaxFailedAttempts,
    getEmailCooldownSeconds,
    getEmailDailyLimitPerAddress,
    getPasswordPolicy,
    getRegistrationTokenTtlHours
} from '../../config/runtimeConfig';
import {
    clearUserAPIKey,
    consumeRegistrationTokenAndInsertUser,
    countRecentRegistrationTokensByEmail,
    deleteRegistrationTokenByHash,
    existsNonDeletedUserByEmail,
    insertRegistrationToken,
    invalidateUserPasswordResetTokens,
    isPasswordInHistory,
    isUserActiveAndNotBlocked,
    purgeExpiredRegistrationTokens,
    recordFailedLoginAttempt,
    recordSuccessfulLogin,
    revokeAllUserSessions,
    revokeOtherUserSessions,
    selectUserAuthData,
    selectUserByEmail,
    selectUserById,
    selectUserExportData,
    UserExportData,
    selectUserIdByAPIKey,
    selectUserPasswordLastChanged,
    softDeleteUserById,
    updateUserAPIKey,
    updateUserPassword,
    UserEmailRow,
    UserProfileRow,
    verifyDummyPassword,
    verifyRegistrationToken,
    verifyUserPasswordById
} from '../../dataAccess/user';
import { ccConfig as config } from '../../../config';
import { transporter } from './emailService';

const MAX_FAILED_LOGIN_ATTEMPTS = getAuthMaxFailedAttempts();
const ACCOUNT_LOCKOUT_MINUTES = getAuthLockoutMinutes();
const REGISTRATION_TOKEN_EXPIRY_HOURS = getRegistrationTokenTtlHours();
const INVALID_CREDENTIALS_ERROR = 'Nieprawidłowa nazwa użytkownika lub hasło.';
const ACCOUNT_NOT_ACTIVATED_ERROR =
    'Konto nie zostało jeszcze aktywowane. Sprawdź swoją skrzynkę e-mail i kliknij link aktywacyjny.';
const INVALID_REGISTRATION_TOKEN_ERROR = 'Link rejestracyjny jest nieprawidłowy lub wygasł.';
const REGISTRATION_EMAIL_SENT_MESSAGE =
    'Jeśli podany adres e-mail może zostać użyty do rejestracji, wysłaliśmy na niego wiadomość z dalszymi instrukcjami. Sprawdź skrzynkę odbiorczą (oraz folder Spam).';

// In-memory rate tracker for addresses that already have accounts (no registration_tokens rows created)
const existingEmailSendTimestamps = new Map<string, number[]>();

function isWithinExistingEmailRateLimit(email: string, cooldownSeconds: number, dailyLimit: number): boolean {
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const prev = (existingEmailSendTimestamps.get(email) || []).filter(ts => ts > dayAgo);
    if (prev.length === 0) {
        existingEmailSendTimestamps.delete(email);
    } else {
        existingEmailSendTimestamps.set(email, prev);
    }
    if (dailyLimit > 0 && prev.length >= dailyLimit) {
        return false;
    }
    if (cooldownSeconds > 0 && prev.some(ts => ts > now - cooldownSeconds * 1000)) {
        return false;
    }
    prev.push(now);
    existingEmailSendTimestamps.set(email, prev);
    return true;
}

function resetExistingEmailRateTracker(): void {
    existingEmailSendTimestamps.clear();
}

export interface AuthUserResult {
    user_id?: string;
    error?: string;
    statusCode?: number;
    retryAfterSeconds?: number;
    passwordExpired?: boolean;
    auditEvent?: 'AUTH_LOGIN_FAILED' | 'AUTH_LOGIN_LOCKED' | 'AUTH_ACCOUNT_LOCKED_BRUTEFORCE';
    auditUserId?: string;
    auditDetails?: Record<string, unknown>;
}

export interface CompleteRegistrationInput {
    token: string;
    username: string;
    password: string;
    acceptedTerms: unknown;
}

export interface CompleteRegistrationResult {
    user_id?: string;
    email_domain?: string;
    error?: string;
    statusCode?: number;
    auditReason?: 'invalid_token' | 'duplicate' | 'validation_failed';
}

function getFromAddress(): string {
    const fromAddress = process.env.MAIL_FROM?.trim();
    if (!fromAddress || fromAddress === 'tbd') {
        throw new Error('MAIL_FROM is not configured');
    }
    return fromAddress;
}

function getRegistrationLinkEmail(
    email: string,
    token: string,
    siteOrigin: string,
    ttlHours: number = getRegistrationTokenTtlHours()
): nodemailer.SendMailOptions {
    const linkUrl = new URL(siteOrigin);
    linkUrl.pathname = '/complete-signup.html';
    linkUrl.search = `?token=${encodeURIComponent(token)}`;
    const linkString = url.format(linkUrl);

    const messageBody = `Witaj,

Otrzymaliśmy prośbę o rejestrację konta w serwisie Colouring ${config.cityName} dla tego adresu e-mail.
Aby dokończyć rejestrację i wybrać swoją nazwę użytkownika oraz hasło, kliknij poniższy link w ciągu ${ttlHours} godz.:

${linkString}

Jeśli to nie Ty rozpoczynałeś/aś rejestrację, zignoruj tę wiadomość — żadne konto nie zostało jeszcze utworzone.
`;

    return {
        text: messageBody,
        subject: `Dokończ rejestrację – Colouring ${config.cityName}`,
        to: email,
        from: getFromAddress()
    };
}

function getExistingAccountNoticeEmail(
    email: string,
    siteOrigin: string
): nodemailer.SendMailOptions {
    const resetUrl = new URL(siteOrigin);
    resetUrl.pathname = '/forgotten-password.html';
    const resetLink = url.format(resetUrl);

    const messageBody = `Witaj,

Ktoś (prawdopodobnie Ty) próbował zarejestrować nowe konto w serwisie Colouring ${config.cityName} przy użyciu tego adresu e-mail, ale konto dla tego adresu już istnieje.

Jeśli nie pamiętasz swojego loginu lub hasła, możesz odzyskać dostęp pod poniższym linkiem:

${resetLink}

Jeśli to nie Ty wysłałeś/aś tę prośbę, możesz bezpiecznie zignorować tę wiadomość.
`;

    return {
        text: messageBody,
        subject: `Informacja o koncie – Colouring ${config.cityName}`,
        to: email,
        from: getFromAddress()
    };
}

async function requestRegistrationEmail(
    rawEmail: string,
    siteOrigin: string
): Promise<{ success: true; message: string }> {
    const normalizedEmail = validateEmail(rawEmail);

    await Promise.resolve(purgeExpiredRegistrationTokens(24)).catch(err => {
        console.error(
            'Error purging expired registration tokens:',
            err?.code || 'UNKNOWN',
            err?.message || 'Unexpected error'
        );
    });

    const cooldownSeconds = getEmailCooldownSeconds();
    const dailyLimit = getEmailDailyLimitPerAddress();
    const accountExists = await existsNonDeletedUserByEmail(normalizedEmail);

    if (accountExists) {
        if (isWithinExistingEmailRateLimit(normalizedEmail, cooldownSeconds, dailyLimit)) {
            void Promise.resolve()
                .then(() => transporter.sendMail(getExistingAccountNoticeEmail(normalizedEmail, siteOrigin)))
                .catch(err => {
                    console.error(
                        'Error sending existing-account registration notice:',
                        err?.code || 'UNKNOWN',
                        err?.message || 'Unexpected error'
                    );
                });
        }
        return { success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE };
    }

    if (cooldownSeconds > 0) {
        const recentCount = await countRecentRegistrationTokensByEmail(normalizedEmail, cooldownSeconds);
        if (recentCount > 0) {
            return { success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE };
        }
    }
    if (dailyLimit > 0) {
        const dailyCount = await countRecentRegistrationTokensByEmail(normalizedEmail, 24 * 60 * 60);
        if (dailyCount >= dailyLimit) {
            return { success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE };
        }
    }

    const rawToken = generateActivationToken();
    const tokenHash = hashTokenSha256(rawToken);
    const ttlHours = getRegistrationTokenTtlHours();
    await insertRegistrationToken(normalizedEmail, tokenHash, ttlHours);

    void Promise.resolve()
        .then(() => transporter.sendMail(getRegistrationLinkEmail(normalizedEmail, rawToken, siteOrigin, ttlHours)))
        .catch(async err => {
            console.error(
                'Error sending registration link email:',
                err?.code || 'UNKNOWN',
                err?.message || 'Unexpected error'
            );
            await Promise.resolve(deleteRegistrationTokenByHash(tokenHash)).catch(() => undefined);
        });

    return { success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE };
}

async function verifyRegistrationLinkToken(rawToken: string): Promise<{ valid: boolean; error?: string }> {
    if (typeof rawToken !== 'string' || rawToken.trim().length === 0) {
        return { valid: false, error: INVALID_REGISTRATION_TOKEN_ERROR };
    }
    const tokenHash = hashTokenSha256(rawToken.trim());
    const row = await verifyRegistrationToken(tokenHash);
    if (!row) {
        return { valid: false, error: INVALID_REGISTRATION_TOKEN_ERROR };
    }
    return { valid: true };
}

async function completeRegistration(input: CompleteRegistrationInput): Promise<CompleteRegistrationResult> {
    if (typeof input.token !== 'string' || input.token.trim().length === 0) {
        return { error: INVALID_REGISTRATION_TOKEN_ERROR, statusCode: 400, auditReason: 'invalid_token' };
    }
    validateAcceptedTerms(input.acceptedTerms);
    validateUsername(input.username);
    validatePassword(input.password);
    await assertPasswordNotCompromised(input.password);

    const tokenHash = hashTokenSha256(input.token.trim());
    const result = await consumeRegistrationTokenAndInsertUser(tokenHash, input.username, input.password);
    if (result.invalidToken) {
        return { error: INVALID_REGISTRATION_TOKEN_ERROR, statusCode: 400, auditReason: 'invalid_token' };
    }
    if (result.conflict) {
        return { error: result.error, statusCode: 409, auditReason: 'duplicate' };
    }
    if (result.error || !result.user_id) {
        return { error: result.error || 'Database error', statusCode: 500 };
    }
    return { user_id: result.user_id, email_domain: result.email_domain };
}

async function authUser(username: string, password: string): Promise<AuthUserResult> {
    if (
        typeof username !== 'string' ||
        typeof password !== 'string' ||
        username.length === 0 ||
        password.length === 0 ||
        password.length > getPasswordPolicy().maxLength
    ) {
        return {
            error: INVALID_CREDENTIALS_ERROR,
            statusCode: 401,
            auditEvent: 'AUTH_LOGIN_FAILED',
            auditDetails: { reason: 'invalid_credentials' }
        };
    }
    const user = await selectUserAuthData(username, password);
    if (user == undefined) {
        await verifyDummyPassword(password);
        return {
            error: INVALID_CREDENTIALS_ERROR,
            statusCode: 401,
            auditEvent: 'AUTH_LOGIN_FAILED',
            auditDetails: { reason: 'invalid_credentials' }
        };
    }
    if (user.lockout_until != null) {
        const lockoutExpiresAt = new Date(user.lockout_until).getTime();
        const nowMs = Date.now();
        if (lockoutExpiresAt > nowMs) {
            const remainingSeconds = Math.max(1, Math.ceil((lockoutExpiresAt - nowMs) / 1000));
            const remainingMinutes = Math.max(1, Math.ceil((lockoutExpiresAt - nowMs) / 60000));
            return {
                error: `Konto zostało tymczasowo zablokowane z powodu zbyt wielu nieudanych prób logowania. Spróbuj ponownie za ${remainingMinutes} min.`,
                statusCode: 429,
                retryAfterSeconds: remainingSeconds,
                auditEvent: 'AUTH_LOGIN_LOCKED',
                auditUserId: user.user_id,
                auditDetails: { reason: 'lockout' }
            };
        }
    }
    if (!user.auth_ok) {
        console.error('Authentication failed for account');
        const maxAttempts = getAuthMaxFailedAttempts();
        const lockoutMinutes = getAuthLockoutMinutes();
        const attemptState = await recordFailedLoginAttempt(user.user_id, maxAttempts, lockoutMinutes);
        if (attemptState.lockout_until != null && new Date(attemptState.lockout_until).getTime() > Date.now()) {
            await revokeAllUserSessions(user.user_id);
            return {
                error: `Przekroczono limit ${maxAttempts} nieudanych prób logowania. Konto zostało zablokowane na ${lockoutMinutes} minut.`,
                statusCode: 429,
                retryAfterSeconds: lockoutMinutes * 60,
                auditEvent: 'AUTH_ACCOUNT_LOCKED_BRUTEFORCE',
                auditUserId: user.user_id,
                auditDetails: { attempts: attemptState.failed_login_attempts, lockout_minutes: lockoutMinutes }
            };
        }
        return {
            error: INVALID_CREDENTIALS_ERROR,
            statusCode: 401,
            auditEvent: 'AUTH_LOGIN_FAILED',
            auditUserId: user.user_id,
            auditDetails: { reason: 'invalid_password', attempts: attemptState.failed_login_attempts }
        };
    }
    if (!user.is_active) {
        return {
            error: ACCOUNT_NOT_ACTIVATED_ERROR,
            statusCode: 403,
            auditEvent: 'AUTH_LOGIN_LOCKED',
            auditUserId: user.user_id,
            auditDetails: { reason: 'inactive' }
        };
    }
    if (user.is_blocked) {
        await revokeAllUserSessions(user.user_id);
        return {
            error: `Account temporarily blocked.${user.blocked_reason == undefined ? '' : ' Reason: ' + user.blocked_reason}`,
            statusCode: 403,
            auditEvent: 'AUTH_LOGIN_LOCKED',
            auditUserId: user.user_id,
            auditDetails: { reason: 'blocked', blocked_reason: user.blocked_reason ?? null }
        };
    }
    const maxAgeDays = getPasswordPolicy().maxAgeDays;
    if (maxAgeDays > 0 && user.password_last_changed != null) {
        const lastChangedMs = new Date(user.password_last_changed).getTime();
        if (Number.isFinite(lastChangedMs) && Date.now() - lastChangedMs >= maxAgeDays * 24 * 60 * 60 * 1000) {
            return {
                error: `Twoje hasło wygasło (minęło ponad ${maxAgeDays} dni). Użyj opcji „Nie pamiętasz loginu lub hasła?”, aby ustawić nowe hasło.`,
                statusCode: 403,
                passwordExpired: true,
                auditEvent: 'AUTH_LOGIN_FAILED',
                auditUserId: user.user_id,
                auditDetails: { reason: 'password_expired' }
            };
        }
    }
    await recordSuccessfulLogin(user.user_id);
    await Promise.resolve(invalidateUserPasswordResetTokens(user.user_id)).catch(err => {
        console.error(
            'Error invalidating password reset tokens on login:',
            err?.code || 'UNKNOWN',
            err?.message || 'Unexpected error'
        );
    });
    return { user_id: user.user_id };
}

async function getUserById(id: string): Promise<UserProfileRow | undefined> {
    return selectUserById(id);
}

async function exportUserData(id: string): Promise<UserExportData | undefined> {
    return selectUserExportData(id);
}

async function getUserByEmail(email: string): Promise<UserEmailRow | undefined> {
    return selectUserByEmail(email);
}

async function getNewUserAPIKey(id: string): Promise<{ api_key?: string; error?: string }> {
    const rawApiKey = generateApiKey();
    const apiKeyHash = hashTokenSha256(rawApiKey);
    const updated = await updateUserAPIKey(id, apiKeyHash);
    if (updated.error) {
        return { error: updated.error };
    }
    return { api_key: rawApiKey };
}

async function isActiveSessionUser(userId: string): Promise<boolean> {
    if (typeof userId !== 'string' || userId.trim().length === 0) {
        return false;
    }
    return isUserActiveAndNotBlocked(userId);
}

async function authAPIUser(apiKey: string): Promise<string | undefined> {
    if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
        return undefined;
    }
    return selectUserIdByAPIKey(hashTokenSha256(apiKey.trim()));
}

async function logout(session: any): Promise<void> {
    return new Promise((resolve, reject) => {
        session.destroy((err: any) => {
            if (err) {
                console.error('Failed to destroy session:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
                return reject(err);
            }
            resolve();
        });
    });
}

async function deleteUser(id: string): Promise<{ success?: boolean; error?: string }> {
    return softDeleteUserById(id);
}

async function verifyUserPassword(userId: string, password: string): Promise<boolean> {
    if (typeof password !== 'string' || password.length === 0 || password.length > getPasswordPolicy().maxLength) {
        return false;
    }
    return verifyUserPasswordById(userId, password);
}

async function revokeUserSessions(userId: string): Promise<number> {
    return revokeAllUserSessions(userId);
}

async function revokeUserAPIKey(userId: string): Promise<{ success?: boolean; error?: string }> {
    return clearUserAPIKey(userId);
}

async function changeUserPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    keepSessionId?: string
): Promise<{ success?: boolean; error?: string; statusCode?: number }> {
    if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
        return { error: 'Podaj obecne hasło.', statusCode: 400 };
    }
    validatePassword(newPassword);

    const currentValid = await verifyUserPassword(userId, currentPassword);
    if (!currentValid) {
        return { error: 'Obecne hasło jest nieprawidłowe.', statusCode: 401 };
    }

    const policy = getPasswordPolicy();
    if (policy.minAgeHours > 0) {
        const lastChanged = await selectUserPasswordLastChanged(userId);
        if (lastChanged != null) {
            const elapsedMs = Date.now() - new Date(lastChanged).getTime();
            const minAgeMs = policy.minAgeHours * 60 * 60 * 1000;
            if (Number.isFinite(elapsedMs) && elapsedMs < minAgeMs) {
                const remainingHours = Math.max(1, Math.ceil((minAgeMs - elapsedMs) / (60 * 60 * 1000)));
                return {
                    error: `Hasło można zmieniać nie częściej niż co ${policy.minAgeHours} godz. Spróbuj ponownie za ok. ${remainingHours} godz.`,
                    statusCode: 429
                };
            }
        }
    }

    await assertPasswordNotCompromised(newPassword);

    if (policy.historyCount > 0) {
        const reused = await isPasswordInHistory(userId, newPassword, policy.historyCount);
        if (reused) {
            return {
                error: `Nowe hasło nie może być takie samo jak żadne z ostatnich ${policy.historyCount} używanych haseł.`,
                statusCode: 400
            };
        }
    }

    await updateUserPassword(userId, newPassword, policy.historyCount);
    await revokeOtherUserSessions(userId, keepSessionId);
    await Promise.resolve(invalidateUserPasswordResetTokens(userId)).catch(err => {
        console.error(
            'Error invalidating reset tokens after password change:',
            err?.code || 'UNKNOWN',
            err?.message || 'Unexpected error'
        );
    });

    return { success: true };
}

export {
    MAX_FAILED_LOGIN_ATTEMPTS,
    ACCOUNT_LOCKOUT_MINUTES,
    REGISTRATION_TOKEN_EXPIRY_HOURS,
    INVALID_CREDENTIALS_ERROR,
    ACCOUNT_NOT_ACTIVATED_ERROR,
    INVALID_REGISTRATION_TOKEN_ERROR,
    REGISTRATION_EMAIL_SENT_MESSAGE,
    resetExistingEmailRateTracker,
    requestRegistrationEmail,
    verifyRegistrationLinkToken,
    completeRegistration,
    authUser,
    getUserById,
    exportUserData,
    getUserByEmail,
    getNewUserAPIKey,
    revokeUserAPIKey,
    revokeUserSessions,
    changeUserPassword,
    verifyUserPassword,
    isActiveSessionUser,
    authAPIUser,
    logout,
    deleteUser
};
