/**
 * Central typed environment configuration parser with safe defaults and range validation.
 * All runtime getters read process.env dynamically so tests and deployments stay deterministic.
 */

export type AuditLogIpMode = 'off' | 'mask' | 'full';

export interface PublicPasswordPolicy {
    minLength: number;
    maxLength: number;
    minDigits: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireSpecial: boolean;
}

export interface PasswordPolicyConfig extends PublicPasswordPolicy {
    maxAgeDays: number;
    historyCount: number;
    minAgeHours: number;
    hibpEnabled: boolean;
}

export interface AuditLogConfig {
    enabled: boolean;
    ipMode: AuditLogIpMode;
    logUserAgent: boolean;
    includeEvents: string[];
    excludeEvents: string[];
}

export interface PgPoolConfig {
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
    statementTimeoutMs: number;
}

export function parseIntEnv(
    raw: string | undefined,
    fallback: number,
    min: number,
    max: number
): number {
    if (raw == null || raw.trim() === '') {
        return fallback;
    }
    const parsed = Number.parseInt(raw.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
        return fallback;
    }
    return parsed;
}

export function parseBoolEnv(raw: string | undefined, fallback: boolean): boolean {
    if (raw == null || raw.trim() === '') {
        return fallback;
    }
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
        return false;
    }
    return fallback;
}

export function parseCsvEnv(raw: string | undefined): string[] {
    if (raw == null || raw.trim() === '') {
        return [];
    }
    return raw
        .split(',')
        .map(item => item.trim())
        .filter(item => item.length > 0 && item.toLowerCase() !== 'tbd');
}

// --- Server & Network ---

export function getServerHost(): string {
    const raw = process.env.HOST?.trim();
    if (!raw || raw.toLowerCase() === 'tbd') {
        return '127.0.0.1';
    }
    return raw;
}

export function getServerPort(): number {
    return parseIntEnv(process.env.PORT, 3000, 1, 65535);
}

export function getWebAppOrigin(): string {
    const raw = process.env.WEBAPP_ORIGIN?.trim();
    if (!raw || raw.toLowerCase() === 'tbd') {
        throw new Error('WEBAPP_ORIGIN is not configured');
    }
    let parsed: URL;
    try {
        parsed = new URL(raw);
    } catch {
        throw new Error('WEBAPP_ORIGIN must be a valid http(s) URL');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('WEBAPP_ORIGIN must use http or https protocol');
    }
    return raw.replace(/\/+$/, '');
}

export function getOptionalWebAppOrigin(): string | undefined {
    try {
        return getWebAppOrigin();
    } catch {
        return undefined;
    }
}

export function getApiJsonBodyLimit(): string {
    const raw = process.env.API_JSON_BODY_LIMIT?.trim();
    if (!raw || raw.toLowerCase() === 'tbd') {
        return '100kb';
    }
    return raw;
}

export function getDataExtractsUrlPrefix(): string {
    const raw = process.env.DATA_EXTRACTS_URL_PREFIX?.trim();
    if (!raw || raw.toLowerCase() === 'tbd') {
        return '/api/extracts/';
    }
    const withLeading = raw.startsWith('/') ? raw : `/${raw}`;
    return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function getDataExtractsDir(): string | undefined {
    const raw = process.env.DATA_EXTRACTS_DIR?.trim();
    if (!raw || raw.toLowerCase() === 'tbd') {
        return undefined;
    }
    return raw;
}

// --- Sessions ---

export function getSessionMaxAgeHours(): number {
    return parseIntEnv(process.env.SESSION_MAX_AGE_HOURS, 12, 1, 8760);
}

export function getSessionMaxAgeMs(): number {
    return getSessionMaxAgeHours() * 60 * 60 * 1000;
}

export function getSessionAbsoluteMaxAgeHours(): number {
    return parseIntEnv(process.env.SESSION_ABSOLUTE_MAX_AGE_HOURS, 168, 0, 8760);
}

export function getSessionPruneIntervalSeconds(): number {
    return parseIntEnv(process.env.SESSION_PRUNE_INTERVAL_SEC, 900, 60, 86400);
}

// --- Password Policy ---

export function getPasswordPolicy(): PasswordPolicyConfig {
    const minLength = parseIntEnv(process.env.PASSWORD_MIN_LENGTH, 10, 8, 64);
    const maxLength = parseIntEnv(process.env.PASSWORD_MAX_LENGTH, 128, Math.max(32, minLength), 256);
    return {
        minLength,
        maxLength,
        minDigits: parseIntEnv(process.env.PASSWORD_MIN_DIGITS, 1, 0, 10),
        requireUppercase: parseBoolEnv(process.env.PASSWORD_REQUIRE_UPPERCASE, true),
        requireLowercase: parseBoolEnv(process.env.PASSWORD_REQUIRE_LOWERCASE, true),
        requireSpecial: parseBoolEnv(process.env.PASSWORD_REQUIRE_SPECIAL, true),
        maxAgeDays: parseIntEnv(process.env.PASSWORD_MAX_AGE_DAYS, 180, 0, 3650),
        historyCount: parseIntEnv(process.env.PASSWORD_HISTORY_COUNT, 5, 0, 50),
        minAgeHours: parseIntEnv(process.env.PASSWORD_MIN_AGE_HOURS, 0, 0, 720),
        hibpEnabled: parseBoolEnv(process.env.PASSWORD_HIBP_ENABLED, false)
    };
}

export function getPublicPasswordPolicy(): PublicPasswordPolicy {
    const policy = getPasswordPolicy();
    return {
        minLength: policy.minLength,
        maxLength: policy.maxLength,
        minDigits: policy.minDigits,
        requireUppercase: policy.requireUppercase,
        requireLowercase: policy.requireLowercase,
        requireSpecial: policy.requireSpecial
    };
}

// --- Brute-Force, Tokens & Email Anti-Spam ---

export function getAuthMaxFailedAttempts(): number {
    return parseIntEnv(process.env.AUTH_MAX_FAILED_ATTEMPTS, 5, 1, 50);
}

export function getAuthLockoutMinutes(): number {
    return parseIntEnv(process.env.AUTH_LOCKOUT_MINUTES, 15, 1, 1440);
}

export function getActivationTokenTtlHours(): number {
    return parseIntEnv(process.env.ACTIVATION_TOKEN_TTL_HOURS, 48, 1, 168);
}

export function getRegistrationTokenTtlHours(): number {
    return parseIntEnv(process.env.REGISTRATION_TOKEN_TTL_HOURS, 2, 1, 48);
}

export function getPasswordResetTokenTtlHours(): number {
    return parseIntEnv(process.env.PASSWORD_RESET_TOKEN_TTL_HOURS, 1, 1, 48);
}

export function getPasswordResetTokenRetentionHours(): number {
    return parseIntEnv(process.env.PASSWORD_RESET_TOKEN_RETENTION_HOURS, 24, 1, 720);
}

export function getEmailCooldownSeconds(): number {
    return parseIntEnv(process.env.EMAIL_COOLDOWN_SECONDS, 120, 0, 3600);
}

export function getEmailDailyLimitPerAddress(): number {
    return parseIntEnv(process.env.EMAIL_DAILY_LIMIT_PER_ADDRESS, 5, 1, 100);
}

// --- Database Pool ---

export function getPgPoolConfig(): PgPoolConfig {
    return {
        max: parseIntEnv(process.env.PG_POOL_MAX, 20, 1, 200),
        idleTimeoutMillis: parseIntEnv(process.env.PG_IDLE_TIMEOUT_MS, 30000, 1000, 300000),
        connectionTimeoutMillis: parseIntEnv(process.env.PG_CONNECTION_TIMEOUT_MS, 5000, 500, 60000),
        statementTimeoutMs: parseIntEnv(process.env.PG_STATEMENT_TIMEOUT_MS, 30000, 1000, 300000)
    };
}

// --- Tiles & Map Stats ---

export function getTilesMaxConcurrency(): number {
    return parseIntEnv(process.env.TILES_MAX_CONCURRENCY, 4, 1, 16);
}

export function getTileCacheUnlinkBatchSize(): number {
    return parseIntEnv(process.env.TILECACHE_UNLINK_BATCH_SIZE, 50, 1, 500);
}

export function getMapStatsCacheTtlSec(): number {
    return parseIntEnv(process.env.MAP_STATS_CACHE_TTL_SEC, 60, 0, 86400);
}

// --- HTTP Rate Limiters ---

export function getLoginRateLimitWindowMs(): number {
    return parseIntEnv(process.env.RATE_LIMIT_LOGIN_WINDOW_MIN, 15, 1, 1440) * 60 * 1000;
}

export function getLoginRateLimitMax(): number {
    return parseIntEnv(process.env.RATE_LIMIT_LOGIN_MAX, 100, 1, 10000);
}

export function getPasswordResetRateLimitWindowMs(): number {
    return parseIntEnv(process.env.RATE_LIMIT_RESET_WINDOW_MIN, 15, 1, 1440) * 60 * 1000;
}

export function getPasswordResetRateLimitMax(): number {
    return parseIntEnv(process.env.RATE_LIMIT_RESET_MAX, 25, 1, 10000);
}

export function getApiRateLimitWindowMs(): number {
    return parseIntEnv(process.env.RATE_LIMIT_API_WINDOW_MIN, 1, 1, 60) * 60 * 1000;
}

export function getApiRateLimitMax(): number {
    return parseIntEnv(process.env.RATE_LIMIT_API_MAX, 120, 1, 10000);
}

// --- Audit Logging ---

export function getAuditLogConfig(): AuditLogConfig {
    const rawIpMode = process.env.AUDIT_LOG_IP_MODE?.trim().toLowerCase();
    const ipMode: AuditLogIpMode =
        rawIpMode === 'off' || rawIpMode === 'mask' || rawIpMode === 'full'
            ? rawIpMode
            : 'mask';

    return {
        enabled: parseBoolEnv(process.env.AUDIT_LOG_ENABLED, true),
        ipMode,
        logUserAgent: parseBoolEnv(process.env.AUDIT_LOG_USER_AGENT, false),
        includeEvents: parseCsvEnv(process.env.AUDIT_LOG_INCLUDE).map(e => e.toUpperCase()),
        excludeEvents: parseCsvEnv(process.env.AUDIT_LOG_EXCLUDE).map(e => e.toUpperCase())
    };
}
