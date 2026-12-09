import express, { CookieOptions } from 'express';
import session from 'express-session';
import {
    getSessionAbsoluteMaxAgeHours,
    getSessionMaxAgeMs,
    getSessionPruneIntervalSeconds
} from '../config/runtimeConfig';

export const SESSION_COOKIE_NAME = 'cp.session';
export const SESSION_MAX_AGE_MS = getSessionMaxAgeMs();
export const SESSION_PRUNE_INTERVAL_SECONDS = getSessionPruneIntervalSeconds();

export function isProductionEnvironment(env: string | undefined = process.env.NODE_ENV): boolean {
    return env === 'production';
}

export function getSessionSecret(): string {
    const secret = process.env.APP_COOKIE_SECRET?.trim();
    if (!secret || secret === 'tbd') {
        throw new Error('APP_COOKIE_SECRET is not set');
    }
    return secret;
}

export function createSessionOptions(
    store: session.Store,
    isProduction: boolean
): session.SessionOptions {
    return {
        name: SESSION_COOKIE_NAME,
        store,
        secret: getSessionSecret(),
        saveUninitialized: false,
        resave: false,
        rolling: true,
        cookie: {
            httpOnly: true,
            secure: isProduction,
            sameSite: 'lax',
            maxAge: getSessionMaxAgeMs()
        }
    };
}

export function createSessionCookieClearOptions(isProduction: boolean): CookieOptions {
    return {
        path: '/',
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax'
    };
}

export function enforceAbsoluteSessionTimeout(isProduction: boolean): express.RequestHandler {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
        if (!req.session || !req.session.user_id) {
            next();
            return;
        }
        const absoluteMaxHours = getSessionAbsoluteMaxAgeHours();
        if (absoluteMaxHours <= 0) {
            next();
            return;
        }
        const now = Date.now();
        if (typeof req.session.created_at !== 'number') {
            req.session.created_at = now;
            next();
            return;
        }
        const maxAgeMs = absoluteMaxHours * 60 * 60 * 1000;
        if (now - req.session.created_at > maxAgeMs) {
            req.session.user_id = undefined;
            req.session.created_at = undefined;
            if (typeof req.session.destroy === 'function') {
                req.session.destroy(() => {
                    res.clearCookie(SESSION_COOKIE_NAME, createSessionCookieClearOptions(isProduction));
                    next();
                });
            } else {
                res.clearCookie(SESSION_COOKIE_NAME, createSessionCookieClearOptions(isProduction));
                next();
            }
            return;
        }
        next();
    };
}
