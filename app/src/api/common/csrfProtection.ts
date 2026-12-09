import crypto from 'crypto';
import express from 'express';
import { getOptionalWebAppOrigin } from '../config/runtimeConfig';

export const CSRF_COOKIE_NAME = 'cp.csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
const CSRF_TOKEN_REGEX = /^[0-9a-f]{64}$/;
const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
    const cookies: Record<string, string> = {};
    if (!cookieHeader) {
        return cookies;
    }
    for (const part of cookieHeader.split(';')) {
        const eqIdx = part.indexOf('=');
        if (eqIdx <= 0) continue;
        const name = part.slice(0, eqIdx).trim();
        const rawVal = part.slice(eqIdx + 1).trim();
        if (!name) continue;
        try {
            cookies[name] = decodeURIComponent(rawVal);
        } catch {
            cookies[name] = rawVal;
        }
    }
    return cookies;
}

export function generateCsrfToken(): string {
    return crypto.randomBytes(32).toString('hex');
}

function timingSafeHexEquals(a: string, b: string): boolean {
    if (!CSRF_TOKEN_REGEX.test(a) || !CSRF_TOKEN_REGEX.test(b)) {
        return false;
    }
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) {
        return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
}

function extractRequestOrigin(req: express.Request): string | undefined {
    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string' && originHeader.trim().length > 0) {
        try {
            return new URL(originHeader.trim()).origin;
        } catch {
            return '__invalid__';
        }
    }
    const refererHeader = req.headers.referer;
    if (typeof refererHeader === 'string' && refererHeader.trim().length > 0) {
        try {
            return new URL(refererHeader.trim()).origin;
        } catch {
            return '__invalid__';
        }
    }
    return undefined;
}

function getAllowedOrigins(req: express.Request): Set<string> {
    const allowed = new Set<string>();
    const configured = getOptionalWebAppOrigin();
    if (configured) {
        try {
            allowed.add(new URL(configured).origin);
        } catch {
            // ignore malformed origin
        }
    }
    const hostHeader = req.headers.host;
    if (typeof hostHeader === 'string' && hostHeader.trim().length > 0) {
        const forwardedProto = req.headers['x-forwarded-proto'];
        const proto =
            typeof forwardedProto === 'string' && forwardedProto.trim().length > 0
                ? forwardedProto.split(',')[0].trim()
                : req.protocol || 'http';
        try {
            allowed.add(new URL(`${proto}://${hostHeader.trim()}`).origin);
        } catch {
            // ignore malformed host
        }
    }
    return allowed;
}

export function csrfCookieMiddleware(isProduction: boolean): express.RequestHandler {
    return (req: express.Request, res: express.Response, next: express.NextFunction) => {
        const cookies = parseCookieHeader(req.headers.cookie);
        const existing = cookies[CSRF_COOKIE_NAME];
        if (!existing || !CSRF_TOKEN_REGEX.test(existing)) {
            const token = generateCsrfToken();
            res.cookie(CSRF_COOKIE_NAME, token, {
                httpOnly: false,
                secure: isProduction,
                sameSite: 'lax',
                path: '/'
            });
        }
        next();
    };
}

export function csrfProtectionMiddleware(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
): void {
    if (SAFE_HTTP_METHODS.has(req.method.toUpperCase())) {
        next();
        return;
    }

    // Machine-to-machine API key calls without browser session bypass cookie-based CSRF
    const apiKeyHeader = req.headers['x-api-key'];
    const hasApiKeyHeader = typeof apiKeyHeader === 'string' && apiKeyHeader.trim().length > 0;
    const hasSession = Boolean(req.session && req.session.user_id);
    if (hasApiKeyHeader && !hasSession) {
        next();
        return;
    }

    // 1. Validate Origin/Referer when present against exact allowed origins (blocks sibling subdomains)
    const requestOrigin = extractRequestOrigin(req);
    if (requestOrigin !== undefined) {
        const allowedOrigins = getAllowedOrigins(req);
        if (requestOrigin === '__invalid__' || !allowedOrigins.has(requestOrigin)) {
            res.status(403).send({ error: 'Invalid request origin' });
            return;
        }
    }

    // 2. Validate Double Submit Cookie against X-CSRF-Token header
    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieToken = cookies[CSRF_COOKIE_NAME];
    const headerRaw = req.headers[CSRF_HEADER_NAME];
    const headerToken = typeof headerRaw === 'string' ? headerRaw.trim() : '';

    if (!cookieToken || !headerToken || !timingSafeHexEquals(cookieToken, headerToken)) {
        res.status(403).send({ error: 'Invalid CSRF token' });
        return;
    }

    next();
}
