import { rateLimit, RateLimitRequestHandler } from 'express-rate-limit';
import {
    getApiRateLimitMax,
    getApiRateLimitWindowMs,
    getLoginRateLimitMax,
    getLoginRateLimitWindowMs,
    getPasswordResetRateLimitMax,
    getPasswordResetRateLimitWindowMs
} from '../config/runtimeConfig';

/**
 * Optional IP-based HTTP rate limiters kept ready for quick middleware attachment
 * if IP-level throttling is not handled at the reverse-proxy layer.
 * Thresholds are sized for shared NAT networks (e.g. computer labs).
 */
export const LOGIN_RATE_LIMIT_WINDOW_MS = getLoginRateLimitWindowMs();
export const LOGIN_RATE_LIMIT_MAX = getLoginRateLimitMax();

export const PASSWORD_RESET_RATE_LIMIT_WINDOW_MS = getPasswordResetRateLimitWindowMs();
export const PASSWORD_RESET_RATE_LIMIT_MAX = getPasswordResetRateLimitMax();

export function createLoginLimiter(): RateLimitRequestHandler {
    const windowMs = getLoginRateLimitWindowMs();
    const windowMin = Math.max(1, Math.round(windowMs / 60000));
    return rateLimit({
        windowMs,
        limit: getLoginRateLimitMax(),
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: `Zbyt wiele prób logowania z tego adresu IP. Spróbuj ponownie za ${windowMin} minut.` }
    });
}

export function createPasswordResetLimiter(): RateLimitRequestHandler {
    const windowMs = getPasswordResetRateLimitWindowMs();
    const windowMin = Math.max(1, Math.round(windowMs / 60000));
    return rateLimit({
        windowMs,
        limit: getPasswordResetRateLimitMax(),
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: `Zbyt wiele żądań resetu hasła z tego adresu IP. Spróbuj ponownie za ${windowMin} minut.` }
    });
}

export function createApiLimiter(): RateLimitRequestHandler {
    return rateLimit({
        windowMs: getApiRateLimitWindowMs(),
        limit: getApiRateLimitMax(),
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Zbyt wiele żądań API. Spróbuj ponownie za chwilę.' }
    });
}

export const loginLimiter = createLoginLimiter();
export const passwordResetLimiter = createPasswordResetLimiter();
export const apiLimiter = createApiLimiter();
