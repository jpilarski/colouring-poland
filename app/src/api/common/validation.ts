/**
 * User & Account Domain Validation
 *
 * Validates account domain rules:
 * - username format, length (4-30 alphanumeric/underscore chars), and reserved names
 * - email normalization, format, length, and allowed domain whitelist from ALLOWED_EMAIL_DOMAINS
 * - password complexity (min. 12 chars, upper/lower case, 2 digits, special char)
 * - explicit terms acceptance
 */
import { getPasswordPolicy } from '../config/runtimeConfig';
import { ValidationError } from '../errors';

const EMAIL_FORMAT_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const RESERVED_USERNAMES = ['admin', 'administrator', 'root', 'system', 'moderator', 'support'] as const;

function getAllowedEmailDomains(): string[] {
    const envDomains = process.env.ALLOWED_EMAIL_DOMAINS;
    if (typeof envDomains !== 'string' || envDomains.trim().length === 0) {
        return [];
    }
    return envDomains
        .split(',')
        .map(d => d.trim().toLowerCase().replace(/^@/, ''))
        .filter(d => d.length > 0 && d !== 'tbd');
}

function normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
}

function validateEmail(email: unknown): string {
    if (typeof email !== 'string' || email.trim().length === 0) {
        throw new ValidationError('Adres e-mail jest wymagany.');
    }

    const normalized = normalizeEmail(email);

    if (normalized.length > MAX_EMAIL_LENGTH) {
        throw new ValidationError('Adres e-mail jest zbyt długi (maksymalnie 254 znaki).');
    }

    if (!EMAIL_FORMAT_REGEX.test(normalized)) {
        throw new ValidationError('Nieprawidłowy format adresu e-mail.');
    }

    const allowedDomains = getAllowedEmailDomains();
    if (allowedDomains.length === 0) {
        throw new ValidationError('Rejestracja jest tymczasowo niedostępna (brak skonfigurowanych dozwolonych domen e-mail).');
    }

    const atIndex = normalized.lastIndexOf('@');
    const domain = normalized.slice(atIndex + 1);

    if (!allowedDomains.includes(domain)) {
        const formattedDomains = allowedDomains.map(d => `@${d}`).join(', ');
        throw new ValidationError(
            `Rejestracja jest dostępna wyłącznie dla adresów e-mail w domenach: ${formattedDomains}.`
        );
    }

    return normalized;
}

function isReservedUsername(username: string): boolean {
    const lower = username.toLowerCase();
    return (
        (RESERVED_USERNAMES as readonly string[]).includes(lower) ||
        lower.startsWith('deleted_')
    );
}

function validateUsername(username: unknown): void {
    if (typeof username !== 'string' || username.length === 0) {
        throw new ValidationError('Username is required');
    }
    if (!username.match(/^\w+$/)) {
        throw new ValidationError('Username can only contain alphanumeric characters and underscore');
    }
    if (username.length < 4) {
        throw new ValidationError('Username must be at least 4 characters long');
    }
    if (username.length > 30) {
        throw new ValidationError('Username must be at most 30 characters long');
    }
    if (isReservedUsername(username)) {
        throw new ValidationError('Ta nazwa użytkownika jest zarezerwowana. Wybierz inny pseudonim.');
    }
}

function validateAcceptedTerms(acceptedTerms: unknown): void {
    if (acceptedTerms !== true) {
        throw new ValidationError('Musisz zaakceptować regulamin i politykę prywatności.');
    }
}

function validatePassword(password: unknown): void {
    const policy = getPasswordPolicy();
    if (typeof password !== 'string' || password.length === 0) {
        throw new ValidationError('Hasło jest wymagane.');
    }
    if (password.length < policy.minLength) {
        throw new ValidationError(`Hasło musi mieć co najmniej ${policy.minLength} znaków.`);
    }
    if (password.length > policy.maxLength) {
        throw new ValidationError(`Hasło nie może mieć więcej niż ${policy.maxLength} znaków.`);
    }
    if (policy.requireUppercase && !/[A-Z]/.test(password)) {
        throw new ValidationError('Hasło musi zawierać co najmniej jedną wielką literę.');
    }
    if (policy.requireLowercase && !/[a-z]/.test(password)) {
        throw new ValidationError('Hasło musi zawierać co najmniej jedną małą literę.');
    }
    if (policy.minDigits > 0) {
        const digitCount = (password.match(/[0-9]/g) || []).length;
        if (digitCount < policy.minDigits) {
            if (policy.minDigits === 1) {
                throw new ValidationError('Hasło musi zawierać co najmniej jedną cyfrę.');
            }
            throw new ValidationError(`Hasło musi zawierać co najmniej ${policy.minDigits} cyfry.`);
        }
    }
    if (policy.requireSpecial && !/[^A-Za-z0-9\s]/.test(password)) {
        throw new ValidationError('Hasło musi zawierać co najmniej jeden znak specjalny.');
    }
}

export {
    ValidationError,
    RESERVED_USERNAMES,
    isReservedUsername,
    getAllowedEmailDomains,
    normalizeEmail,
    validateEmail,
    validateUsername,
    validateAcceptedTerms,
    validatePassword
};
