import express from 'express';

import asyncController from '../common/asyncController';
import { setNoStoreHeaders } from '../common/securityHeadersConfig';
import {
    createSessionCookieClearOptions,
    isProductionEnvironment,
    SESSION_COOKIE_NAME
} from '../common/sessionConfig';
import { normalizeEmail } from '../common/validation';
import { getPasswordPolicy, getWebAppOrigin } from '../config/runtimeConfig';
import { TokenVerificationError, ValidationError } from '../errors';
import * as passwordResetService from './services/passwordResetService';
import * as userService from './services/userService';

const requestRegistrationEmail = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (req.session.user_id) {
        return res.status(400).send({ error: 'Already signed in' });
    }

    const email = req.body?.email;
    const confirmEmail = req.body?.confirm_email;

    if (typeof email !== 'string' || email.trim().length === 0) {
        return res.status(400).send({ error: 'Adres e-mail jest wymagany.' });
    }

    if (
        typeof confirmEmail !== 'string' ||
        normalizeEmail(email) !== normalizeEmail(confirmEmail)
    ) {
        return res.status(400).send({ error: 'Podane adresy e-mail nie są identyczne.' });
    }

    try {
        const origin = getWebAppOrigin();
        const result = await userService.requestRegistrationEmail(email, origin);
        return res.status(202).send(result);
    } catch (err: any) {
        if (err instanceof ValidationError) {
            return res.status(400).send({ error: err.message });
        }
        console.error('Error in requestRegistrationEmail:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        return res.status(500).send({ error: 'Failed to process registration request.' });
    }
});

const verifyRegistrationToken = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    res.setHeader('Referrer-Policy', 'no-referrer');
    const rawToken = typeof req.body?.token === 'string' ? req.body.token : '';
    const result = await userService.verifyRegistrationLinkToken(rawToken);
    if (!result.valid) {
        return res.status(400).send({ valid: false, error: result.error });
    }
    return res.status(200).send({ valid: true });
});

const completeRegistration = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.session.user_id) {
        return res.status(400).send({ error: 'Already signed in' });
    }

    try {
        const result = await userService.completeRegistration({
            token: req.body?.token,
            username: req.body?.username,
            password: req.body?.password,
            acceptedTerms: req.body?.accepted_terms
        });

        if (result.error) {
            return res.status(result.statusCode ?? 400).send({ error: result.error });
        }
        return res.status(201).send({
            success: true,
            message: 'Konto zostało utworzone. Możesz się teraz zalogować.'
        });
    } catch (err: any) {
        if (err instanceof ValidationError) {
            return res.status(400).send({ error: err.message });
        }
        console.error('Error in completeRegistration:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        return res.status(500).send({ error: 'Failed to complete registration.' });
    }
});

const getCurrentUser = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (!req.session.user_id) {
        return res.status(401).send({ error: 'Must be logged in' });
    }

    try {
        const user = await userService.getUserById(req.session.user_id);
        if (!user) {
            await userService.logout(req.session).catch(err => {
                console.error(
                    'Error clearing stale session in getCurrentUser:',
                    err?.code || 'UNKNOWN',
                    err?.message || 'Unexpected error'
                );
            });
            res.clearCookie(
                SESSION_COOKIE_NAME,
                createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
            );
            return res.status(401).send({ error: 'Must be logged in' });
        }
        const maxAgeDays = getPasswordPolicy().maxAgeDays;
        let password_expires_at: string | null = null;
        if (maxAgeDays > 0 && user.password_last_changed) {
            const changedMs = new Date(user.password_last_changed).getTime();
            if (Number.isFinite(changedMs)) {
                password_expires_at = new Date(changedMs + maxAgeDays * 24 * 60 * 60 * 1000).toISOString();
            }
        }
        res.status(200).send({
            ...user,
            password_expires_at
        });
    } catch (error: any) {
        console.error('Error in getCurrentUser:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        res.status(500).send({ error: 'Server error' });
    }
});

const deleteCurrentUser = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (!req.session.user_id) {
        return res.status(401).send({ error: 'Must be logged in' });
    }
    const password = req.body?.password;
    if (typeof password !== 'string' || password.length === 0) {
        return res.status(400).send({ error: 'Aby usunąć konto, podaj bieżące hasło.' });
    }
    const userId = req.session.user_id;
    const passwordValid = await userService.verifyUserPassword(userId, password);
    if (!passwordValid) {
        return res.status(401).send({ error: 'Niepoprawne hasło.' });
    }
    console.log(`Deleting user ${userId}`);

    try {
        const result = await userService.deleteUser(userId);
        if (result.error) {
            if (result.error === 'User not found or already deleted') {
                await userService.logout(req.session).catch(err => {
                    console.error(
                        'Error clearing stale session in deleteCurrentUser:',
                        err?.code || 'UNKNOWN',
                        err?.message || 'Unexpected error'
                    );
                });
                res.clearCookie(
                    SESSION_COOKIE_NAME,
                    createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
                );
                return res.status(404).send({ error: result.error });
            }
            return res.status(500).send({ error: result.error });
        }

        await userService.logout(req.session);
        res.clearCookie(
            SESSION_COOKIE_NAME,
            createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
        );
        res.status(200).send({ success: true });
    } catch (err: any) {
        console.error('Error in deleteCurrentUser:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        res.status(500).send({ error: 'Failed to delete user account.' });
    }
});

const resetPassword = asyncController(async function (req: express.Request, res: express.Response) {
    setNoStoreHeaders(res);
    if (req.body == undefined || (req.body.email == undefined && req.body.token == undefined)) {
        return res.status(400).send({ error: 'Expected an email address or password reset token in the request body' });
    }

    if (req.body.email != undefined) {
        const origin = getWebAppOrigin();
        void passwordResetService.sendPasswordResetToken(req.body.email, origin).catch(err => {
            console.error(
                'Error sending password reset email:',
                err?.code || 'UNKNOWN',
                err?.message || 'Unexpected error'
            );
        });

        return res.status(202).send({ success: true });
    } else if (req.body.token != undefined) {
        if (req.body.password == undefined) {
            return res.status(400).send({ error: 'Expected a new password' });
        }
        let resetUserId: string;
        try {
            resetUserId = await passwordResetService.resetPassword(req.body.token, req.body.password);
        } catch (err) {
            if (err instanceof TokenVerificationError) {
                return res.status(400).send({ error: 'Could not verify token' });
            } else if (err instanceof ValidationError) {
                return res.status(400).send({ error: err.message });
            }

            throw err;
        }

        if (req.session.user_id && req.session.user_id === resetUserId) {
            await userService.logout(req.session).catch(err => {
                console.error(
                    'Error clearing current session after password reset:',
                    err?.code || 'UNKNOWN',
                    err?.message || 'Unexpected error'
                );
            });
            res.clearCookie(
                SESSION_COOKIE_NAME,
                createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
            );
        }

        return res.status(200).send({ success: true });
    }
});

const logoutAllDevices = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (!req.session.user_id) {
        return res.status(401).send({ error: 'Must be logged in' });
    }
    try {
        const userId = req.session.user_id;
        await userService.revokeUserSessions(userId);
        await userService.logout(req.session);
        res.clearCookie(
            SESSION_COOKIE_NAME,
            createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
        );
        return res.status(200).send({ success: true });
    } catch (err: any) {
        console.error('Error in logoutAllDevices:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        return res.status(500).send({ error: 'Failed to revoke sessions.' });
    }
});

const revokeApiKey = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (!req.session.user_id) {
        return res.status(401).send({ error: 'Must be logged in' });
    }
    try {
        const result = await userService.revokeUserAPIKey(req.session.user_id);
        if (result.error) {
            return res.status(500).send({ error: result.error });
        }
        return res.status(200).send({ success: true });
    } catch (err: any) {
        console.error('Error in revokeApiKey:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        return res.status(500).send({ error: 'Failed to revoke API key.' });
    }
});

function regenerateSessionForUser(req: express.Request, userId: string): Promise<void> {
    if (typeof req.session?.regenerate !== 'function') {
        req.session.user_id = userId;
        req.session.created_at = Date.now();
        return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
        req.session.regenerate(err => {
            if (err) return reject(err);
            req.session.user_id = userId;
            req.session.created_at = Date.now();
            if (typeof req.session.save === 'function') {
                req.session.save(saveErr => (saveErr ? reject(saveErr) : resolve()));
            } else {
                resolve();
            }
        });
    });
}

const changeCurrentUserPassword = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (!req.session.user_id) {
        return res.status(401).send({ error: 'Must be logged in' });
    }
    const userId = req.session.user_id;
    try {
        const result = await userService.changeUserPassword(
            userId,
            req.body?.current_password,
            req.body?.new_password,
            req.sessionID
        );
        if (result.error) {
            return res.status(result.statusCode ?? 400).send({ error: result.error });
        }
        await regenerateSessionForUser(req, userId);
        return res.status(200).send({
            success: true,
            message: 'Hasło zostało zmienione. Pozostałe aktywne sesje na innych urządzeniach zostały wylogowane.'
        });
    } catch (err: any) {
        if (err instanceof ValidationError) {
            return res.status(400).send({ error: err.message });
        }
        console.error('Error in changeCurrentUserPassword:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        return res.status(500).send({ error: 'Failed to change password.' });
    }
});

export default {
    requestRegistrationEmail,
    verifyRegistrationToken,
    completeRegistration,
    getCurrentUser,
    deleteCurrentUser,
    logoutAllDevices,
    revokeApiKey,
    changeCurrentUserPassword,
    resetPassword
};
