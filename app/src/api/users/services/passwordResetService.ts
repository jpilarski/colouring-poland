import type { SendMailOptions } from 'nodemailer';
import url, { URL } from 'url';

import { assertPasswordNotCompromised } from '../../common/passwordLeakCheck';
import { generatePasswordResetToken, hashTokenSha256 } from '../../common/tokens';
import { validatePassword } from '../../common/validation';
import { TokenVerificationError, ValidationError } from '../../errors';
import { transporter } from './emailService';
import * as userService from './userService';
import {
    hasRecentPasswordResetToken,
    invalidateUserPasswordResetTokens,
    insertPasswordResetToken,
    isPasswordInHistory,
    peekPasswordResetTokenUserId,
    consumePasswordResetToken,
    purgeExpiredPasswordResetTokens,
    revokeAllUserSessions,
    updateUserPassword
} from '../../dataAccess/user';
import { ccConfig as config } from '../../../config';
import {
    getEmailCooldownSeconds,
    getPasswordPolicy,
    getPasswordResetTokenRetentionHours,
    getPasswordResetTokenTtlHours
} from '../../config/runtimeConfig';

async function sendPasswordResetToken(email: string, siteOrigin: string): Promise<void> {
    if (typeof email !== 'string' || email.trim().length === 0) {
        return;
    }

    await purgeExpiredPasswordResetTokens(getPasswordResetTokenRetentionHours()).catch(err => {
        console.error('Error purging expired reset tokens:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
    });

    const user = await userService.getUserByEmail(email.trim());
    if (user == undefined) return;

    const ttlHours = getPasswordResetTokenTtlHours();
    const cooldownSeconds = getEmailCooldownSeconds();
    if (cooldownSeconds > 0) {
        const recentlySent = await hasRecentPasswordResetToken(user.user_id, ttlHours, cooldownSeconds);
        if (recentlySent) {
            return;
        }
    }

    await invalidateUserPasswordResetTokens(user.user_id);

    const rawToken = generatePasswordResetToken();
    await insertPasswordResetToken(user.user_id, hashTokenSha256(rawToken), ttlHours);
    const isInactivityBlocked = user.blocked_reason === 'inactivity_over_1_year';
    await transporter.sendMail(
        getPasswordResetEmail(user.email, rawToken, siteOrigin, ttlHours, user.username, isInactivityBlocked)
    );
}

async function resetPassword(passwordResetToken: string, newPassword: string): Promise<string> {
    if (typeof newPassword !== 'string') {
        validatePassword('');
    }
    validatePassword(newPassword);
    if (typeof passwordResetToken !== 'string' || passwordResetToken.trim().length === 0) {
        throw new TokenVerificationError('Password reset token could not be verified');
    }
    await assertPasswordNotCompromised(newPassword);

    const tokenHash = hashTokenSha256(passwordResetToken.trim());
    const policy = getPasswordPolicy();
    if (policy.historyCount > 0 && typeof peekPasswordResetTokenUserId === 'function') {
        const candidateUserId = await peekPasswordResetTokenUserId(tokenHash);
        if (candidateUserId != undefined) {
            const reused = await isPasswordInHistory(candidateUserId, newPassword, policy.historyCount);
            if (reused) {
                throw new ValidationError(
                    `Nowe hasło nie może być takie samo jak żadne z ostatnich ${policy.historyCount} używanych haseł.`
                );
            }
        }
    }

    const userId = await consumePasswordResetToken(tokenHash);
    if (userId != undefined) {
        await updateUserPassword(userId, newPassword, policy.historyCount);
        await revokeAllUserSessions(userId);
        await purgeExpiredPasswordResetTokens(getPasswordResetTokenRetentionHours()).catch(err => {
            console.error('Error purging expired reset tokens:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        });
        return userId;
    } else {
        throw new TokenVerificationError('Password reset token could not be verified');
    }
}

async function cleanupExpiredPasswordResetTokens(retentionHours: number = getPasswordResetTokenRetentionHours()): Promise<number> {
    return purgeExpiredPasswordResetTokens(retentionHours);
}

function getPasswordResetEmail(
    email: string,
    token: string,
    siteOrigin: string,
    ttlHours: number = getPasswordResetTokenTtlHours(),
    username?: string,
    isInactivityBlocked: boolean = false
): SendMailOptions {
    const linkUrl = new URL(siteOrigin);
    linkUrl.pathname = '/password-reset.html';
    linkUrl.search = `?token=${encodeURIComponent(token)}`;
    const linkString = url.format(linkUrl);

    const fromAddress = process.env.MAIL_FROM?.trim();
    if (!fromAddress || fromAddress === 'tbd') {
        throw new Error('MAIL_FROM is not configured');
    }

    const loginLine = username ? `Twój login (nazwa użytkownika): ${username}\n\n` : '';
    const extraGuidance = isInactivityBlocked
        ? 'Twoje konto zostało tymczasowo zablokowane z powodu długiej nieaktywności. Aby je odblokować, musisz dokończyć ustawienie nowego hasła przez powyższy link.\n\n'
        : 'Jeśli zapomniałeś/aś wyłącznie swojego loginu, nie musisz zmieniać hasła — możesz zalogować się używając powyższej nazwy użytkownika.\n\n';

    const messageBody = `Witaj,

Otrzymaliśmy prośbę o odzyskanie loginu lub zresetowanie hasła do konta Colouring ${config.cityName} powiązanego z tym adresem e-mail.

${loginLine}Aby ustawić nowe hasło, kliknij poniższy link w ciągu ${ttlHours} godz.:

${linkString}

${extraGuidance}Jeśli to nie Ty wysłałeś/aś tę prośbę, zignoruj tę wiadomość.
`;

    return {
        text: messageBody,
        subject: `Odzyskiwanie loginu / reset hasła – Colouring ${config.cityName}`,
        to: email,
        from: fromAddress
    };
}

export {
    sendPasswordResetToken,
    resetPassword,
    cleanupExpiredPasswordResetTokens,
    TokenVerificationError
};
