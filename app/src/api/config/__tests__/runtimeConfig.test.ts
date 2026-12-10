import {
    getActivationTokenTtlHours,
    getApiJsonBodyLimit,
    getAuditLogConfig,
    getAuthLockoutMinutes,
    getAuthMaxFailedAttempts,
    getDataExtractsUrlPrefix,
    getEmailCooldownSeconds,
    getEmailDailyLimitPerAddress,
    getLoginRateLimitMax,
    getMapStatsCacheTtlSec,
    getOptionalWebAppOrigin,
    getPasswordPolicy,
    getPasswordResetTokenRetentionHours,
    getPasswordResetTokenTtlHours,
    getPgPoolConfig,
    getPublicPasswordPolicy,
    getRegistrationTokenTtlHours,
    getServerHost,
    getServerPort,
    getSessionAbsoluteMaxAgeHours,
    getSessionMaxAgeHours,
    getSessionPruneIntervalSeconds,
    getTileCacheUnlinkBatchSize,
    getTilesMaxConcurrency,
    getWebAppOrigin
} from '../runtimeConfig';
import { validatePassword } from '../../common/validation';
import { getPasswordRules, isPasswordValid } from '../../../frontend/features/auth/components/password-checklist';

describe('runtimeConfig environment parser', () => {
    const savedEnv = { ...process.env };

    beforeEach(() => {
        for (const key of Object.keys(process.env)) {
            if (!(key in savedEnv)) {
                delete process.env[key];
            }
        }
        Object.assign(process.env, savedEnv);
    });

    afterAll(() => {
        for (const key of Object.keys(process.env)) {
            if (!(key in savedEnv)) {
                delete process.env[key];
            }
        }
        Object.assign(process.env, savedEnv);
    });

    it('returns safe defaults when optional env vars are unset or invalid', () => {
        delete process.env.HOST;
        delete process.env.PORT;
        delete process.env.SESSION_MAX_AGE_HOURS;
        delete process.env.SESSION_ABSOLUTE_MAX_AGE_HOURS;
        delete process.env.SESSION_PRUNE_INTERVAL_SEC;
        delete process.env.PASSWORD_MIN_LENGTH;
        delete process.env.PASSWORD_MIN_DIGITS;
        delete process.env.PASSWORD_RESET_TOKEN_TTL_HOURS;
        delete process.env.PASSWORD_RESET_TOKEN_RETENTION_HOURS;
        delete process.env.REGISTRATION_TOKEN_TTL_HOURS;
        delete process.env.ACTIVATION_TOKEN_TTL_HOURS;
        delete process.env.EMAIL_COOLDOWN_SECONDS;
        delete process.env.EMAIL_DAILY_LIMIT_PER_ADDRESS;
        delete process.env.AUTH_MAX_FAILED_ATTEMPTS;
        delete process.env.AUTH_LOCKOUT_MINUTES;
        delete process.env.TILES_MAX_CONCURRENCY;
        delete process.env.TILECACHE_UNLINK_BATCH_SIZE;
        delete process.env.MAP_STATS_CACHE_TTL_SEC;
        delete process.env.AUDIT_LOG_IP_MODE;
        delete process.env.DATA_EXTRACTS_URL_PREFIX;
        delete process.env.API_JSON_BODY_LIMIT;

        expect(getServerHost()).toBe('127.0.0.1');
        expect(getServerPort()).toBe(3000);
        expect(getApiJsonBodyLimit()).toBe('100kb');
        expect(getDataExtractsUrlPrefix()).toBe('/api/extracts/');
        expect(getSessionMaxAgeHours()).toBe(12);
        expect(getSessionAbsoluteMaxAgeHours()).toBe(168);
        expect(getSessionPruneIntervalSeconds()).toBe(900);
        expect(getAuthMaxFailedAttempts()).toBe(5);
        expect(getAuthLockoutMinutes()).toBe(15);
        expect(getActivationTokenTtlHours()).toBe(48);
        expect(getRegistrationTokenTtlHours()).toBe(2);
        expect(getPasswordResetTokenTtlHours()).toBe(1);
        expect(getPasswordResetTokenRetentionHours()).toBe(24);
        expect(getEmailCooldownSeconds()).toBe(120);
        expect(getEmailDailyLimitPerAddress()).toBe(5);
        expect(getTilesMaxConcurrency()).toBe(4);
        expect(getTileCacheUnlinkBatchSize()).toBe(50);
        expect(getMapStatsCacheTtlSec()).toBe(60);
        expect(getAuditLogConfig()).toEqual({
            enabled: true,
            ipMode: 'mask',
            logUserAgent: false,
            includeEvents: [],
            excludeEvents: []
        });
        expect(getPgPoolConfig()).toEqual({
            max: 20,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 5000,
            statementTimeoutMs: 30000
        });
    });

    it('rejects missing, placeholder tbd, and non-http WEBAPP_ORIGIN values', () => {
        delete process.env.WEBAPP_ORIGIN;
        expect(() => getWebAppOrigin()).toThrow('WEBAPP_ORIGIN is not configured');
        expect(getOptionalWebAppOrigin()).toBeUndefined();

        process.env.WEBAPP_ORIGIN = 'tbd';
        expect(() => getWebAppOrigin()).toThrow('WEBAPP_ORIGIN is not configured');

        process.env.WEBAPP_ORIGIN = 'ftp://example.org';
        expect(() => getWebAppOrigin()).toThrow('WEBAPP_ORIGIN must use http or https protocol');

        process.env.WEBAPP_ORIGIN = 'https://example.org///';
        expect(getWebAppOrigin()).toBe('https://example.org');
        expect(getOptionalWebAppOrigin()).toBe('https://example.org');
    });

    it('parses custom overrides and enforces ranges', () => {
        process.env.HOST = '0.0.0.0';
        process.env.PORT = '8080';
        process.env.SESSION_MAX_AGE_HOURS = '720';
        process.env.RATE_LIMIT_LOGIN_MAX = '250';
        process.env.DATA_EXTRACTS_URL_PREFIX = 'custom/files';
        process.env.AUDIT_LOG_ENABLED = 'false';
        process.env.AUDIT_LOG_IP_MODE = 'full';
        process.env.AUDIT_LOG_INCLUDE = 'auth_login_success, account_deleted';

        expect(getServerHost()).toBe('0.0.0.0');
        expect(getServerPort()).toBe(8080);
        expect(getSessionMaxAgeHours()).toBe(720);
        expect(getLoginRateLimitMax()).toBe(250);
        expect(getDataExtractsUrlPrefix()).toBe('/custom/files/');
        expect(getAuditLogConfig()).toEqual({
            enabled: false,
            ipMode: 'full',
            logUserAgent: false,
            includeEvents: ['AUTH_LOGIN_SUCCESS', 'ACCOUNT_DELETED'],
            excludeEvents: []
        });

        // Out-of-range values fall back safely
        process.env.PORT = '99999';
        process.env.TILES_MAX_CONCURRENCY = '100';
        expect(getServerPort()).toBe(3000);
        expect(getTilesMaxConcurrency()).toBe(4);
    });

    it('synchronizes dynamic PASSWORD_MIN_LENGTH and PASSWORD_MIN_DIGITS between backend and PasswordChecklist', () => {
        process.env.PASSWORD_MIN_LENGTH = '12';
        process.env.PASSWORD_MIN_DIGITS = '2';

        const policy = getPublicPasswordPolicy();
        expect(policy.minLength).toBe(12);
        expect(policy.minDigits).toBe(2);
        expect(getPasswordPolicy().maxAgeDays).toBe(180);

        expect(() => validatePassword('Short12!Aa')).toThrow('co najmniej 12 znaków');
        expect(() => validatePassword('LongEnough1!Aa')).toThrow('co najmniej 2 cyfry');
        expect(() => validatePassword('LongEnough12!Aa')).not.toThrow();

        expect(isPasswordValid('Short12!Aa', policy)).toBe(false);
        expect(isPasswordValid('LongEnough1!Aa', policy)).toBe(false);
        expect(isPasswordValid('LongEnough12!Aa', policy)).toBe(true);
        expect(getPasswordRules('LongEnough12!Aa', policy).some(r => r.label.includes('12'))).toBe(true);
    });
});
