import express from 'express';

import asyncController from '../common/asyncController';
import { setNoStoreHeaders } from '../common/securityHeadersConfig';
import {
    createSessionCookieClearOptions,
    isProductionEnvironment,
    SESSION_COOKIE_NAME
} from '../common/sessionConfig';
import { normalizeEmail } from '../common/validation';
import { getWebAppOrigin } from '../config/runtimeConfig';
import { TokenVerificationError, ValidationError } from '../errors';
import * as passwordResetService from './services/passwordResetService';
import * as userService from './services/userService';

const createUser = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    const user = req.body;
    if (req.session.user_id) {
        return res.status(400).send({ error: 'Already signed in' });
    }

    if (typeof user?.email !== 'string' || user.email.trim().length === 0) {
        return res.status(400).send({ error: 'Adres e-mail jest wymagany.' });
    }

    if (
        typeof user?.confirm_email !== 'string' ||
        normalizeEmail(user.email) !== normalizeEmail(user.confirm_email)
    ) {
        return res.status(400).send({ error: 'Podane adresy e-mail nie są identyczne.' });
    }

    try {
        const origin = getWebAppOrigin();
        const result = await userService.createUser(user, origin);
        if (result.error) {
            req.session.user_id = undefined;
            return res.status(result.statusCode ?? 400).send({ error: result.error });
        }
        if (result.requires_activation) {
            req.session.user_id = undefined;
            return res.status(201).send({
                success: true,
                requires_activation: true,
                message: result.message
            });
        }
        if (result.user_id) {
            req.session.user_id = result.user_id;
            return res.status(201).send({ user_id: result.user_id });
        }
        req.session.user_id = undefined;
        return res.status(400).send({ error: 'Failed to create user account.' });
    } catch (err: any) {
        if (err && typeof err === 'object' && typeof err.error === 'string') {
            return res.status(400).send({ error: err.error });
        }
        console.error('Error in createUser:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        return res.status(500).send({ error: 'Failed to create user account.' });
    }
});

const activateUser = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    const result = await userService.activateUser(rawToken);
    const wantsJson = req.query.format === 'json' || req.accepts(['html', 'json']) === 'json';

    if (result.success) {
        if (wantsJson) {
            return res.status(200).send({ success: true });
        }
        return res.redirect('/login.html?activated=1');
    }

    if (wantsJson) {
        return res.status(400).send({ error: result.error });
    }
    return res.redirect('/login.html?activation_error=1');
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
        res.status(200).send(user);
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
        // first stage: dispatch reset email asynchronously to avoid timing-based email enumeration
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
        // second stage: verify token and reset password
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

export default {
    createUser,
    activateUser,
    getCurrentUser,
    deleteCurrentUser,
    logoutAllDevices,
    revokeApiKey,
    resetPassword
};
