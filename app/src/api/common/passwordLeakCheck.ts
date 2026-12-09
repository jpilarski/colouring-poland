import crypto from 'crypto';

import { getPasswordPolicy } from '../config/runtimeConfig';
import { ValidationError } from '../errors';

const HIBP_RANGE_URL = 'https://api.pwnedpasswords.com/range/';
const HIBP_TIMEOUT_MS = 2500;
const COMPROMISED_PASSWORD_ERROR =
    'To hasło figuruje w publicznych bazach wycieków danych. Wybierz inne, unikalne hasło.';

export function computeSha1Upper(password: string): string {
    return crypto.createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
}

export function isSuffixCompromisedInRangeResponse(responseText: string, suffix: string): boolean {
    const upperSuffix = suffix.toUpperCase();
    const lines = responseText.split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const colonIdx = trimmed.indexOf(':');
        if (colonIdx <= 0) continue;
        const lineSuffix = trimmed.slice(0, colonIdx).trim().toUpperCase();
        const count = Number(trimmed.slice(colonIdx + 1).trim());
        if (lineSuffix === upperSuffix && Number.isFinite(count) && count > 0) {
            return true;
        }
    }
    return false;
}

/**
 * Checks password against Have I Been Pwned Pwned Passwords API v3 using k-anonymity
 * (only the first 5 hex characters of SHA-1 are transmitted; full password/hash never leaves server).
 * Fails open on network errors or timeouts so outages/offline environments do not lock out users.
 */
export async function assertPasswordNotCompromised(
    password: string,
    fetchImpl: typeof fetch = globalThis.fetch
): Promise<void> {
    if (!getPasswordPolicy().hibpEnabled) {
        return;
    }
    if (typeof fetchImpl !== 'function') {
        console.warn('Password breach check skipped (fail-open): global fetch is unavailable');
        return;
    }

    const sha1 = computeSha1Upper(password);
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const timeoutId = controller ? setTimeout(() => controller.abort(), HIBP_TIMEOUT_MS) : undefined;

    let responseText: string;
    try {
        const response = await fetchImpl(`${HIBP_RANGE_URL}${prefix}`, {
            method: 'GET',
            headers: {
                'Add-Padding': 'true',
                'User-Agent': 'colouring-poland-password-check'
            },
            signal: controller?.signal
        });
        if (!response.ok) {
            console.warn(`Password breach check unavailable (fail-open): HTTP ${response.status}`);
            return;
        }
        responseText = await response.text();
    } catch (err: any) {
        console.warn('Password breach check unavailable (fail-open):', err?.name || 'Error', err?.message || 'Timeout/network');
        return;
    } finally {
        if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
        }
    }

    if (isSuffixCompromisedInRangeResponse(responseText, suffix)) {
        throw new ValidationError(COMPROMISED_PASSWORD_ERROR);
    }
}

export { COMPROMISED_PASSWORD_ERROR };
