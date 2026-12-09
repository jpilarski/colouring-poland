import express from 'express';
import asyncController from '../common/asyncController';
import { AUDIT_EVENTS } from '../common/auditEvents';
import { logAuditEvent } from '../common/auditLogger';
import { setNoStoreHeaders } from '../common/securityHeadersConfig';
import {
    createSessionCookieClearOptions,
    isProductionEnvironment,
    SESSION_COOKIE_NAME
} from '../common/sessionConfig';
import { authUser, getNewUserAPIKey, logout } from '../users/services/userService';

function regenerateSession(req: express.Request): Promise<void> {
    if (typeof req.session?.regenerate !== 'function') {
        return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
        req.session.regenerate(err => (err ? reject(err) : resolve()));
    });
}

const login = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (req.session.user_id) {
        return res.status(400).send({ error: 'Already signed in' });
    }
    try {
        const username = req.body?.username;
        const password = req.body?.password;
        const user = await authUser(username, password);
        if (user.user_id) {
            await regenerateSession(req);
            req.session.user_id = user.user_id;
            req.session.created_at = Date.now();
            void logAuditEvent({
                eventType: AUDIT_EVENTS.AUTH_LOGIN_SUCCESS,
                userId: user.user_id,
                req
            });
            return res.status(200).send({ user_id: user.user_id });
        }
        req.session.user_id = undefined;
        req.session.created_at = undefined;
        if (user.auditEvent) {
            void logAuditEvent({
                eventType: user.auditEvent,
                userId: user.auditUserId ?? null,
                req,
                details: user.auditDetails
            });
        }
        if (user.retryAfterSeconds) {
            res.setHeader('Retry-After', String(user.retryAfterSeconds));
        }
        return res.status(user.statusCode ?? 401).send({
            error: user.error,
            ...(user.passwordExpired ? { password_expired: true } : {})
        });
    } catch (error: any) {
        console.error('Error in login controller:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        res.status(500).send({ error: 'Authentication service error.' });
    }
});

const logoutUser = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    try {
        const userId = req.session?.user_id;
        await logout(req.session);
        res.clearCookie(
            SESSION_COOKIE_NAME,
            createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
        );
        if (userId) {
            void logAuditEvent({
                eventType: AUDIT_EVENTS.AUTH_LOGOUT,
                userId,
                req,
                details: { scope: 'current_session' }
            });
        }
        res.send({ success: true });
    } catch (err: any) {
        console.error('Error in logout controller:', err?.code || 'UNKNOWN', err?.message || 'Unexpected error');
        res.status(500).send({ error: 'Failed to end session' });
    }
});

const generateApiKey = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    if (!req.session.user_id) {
        void logAuditEvent({
            eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS,
            req,
            details: { method: req.method, path: '/api/key' }
        });
        return res.status(401).send({ error: 'Must be logged in' });
    }
    try {
        const userId = req.session.user_id;
        const apiKey = await getNewUserAPIKey(userId);
        if (apiKey.error) {
            return res.status(500).send({ error: apiKey.error });
        }
        void logAuditEvent({
            eventType: AUDIT_EVENTS.ACCOUNT_API_KEY_GENERATED,
            userId,
            req
        });
        res.status(200).send(apiKey);
    } catch (error: any) {
        console.error('Error in generateApiKey controller:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        res.status(500).send({ error: 'Failed to generate API key.' });
    }
});

export default {
    login,
    logout: logoutUser,
    generateApiKey
};
