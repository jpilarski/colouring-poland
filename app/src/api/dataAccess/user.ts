import pgp, { ITask } from 'pg-promise';
const { errors } = pgp;
import db from '../../db';
import { DatabaseError } from '../errors';

// Static valid Blowfish hash (cost 10) used for constant-time dummy password verification
const DUMMY_BCRYPT_HASH = '$2a$10$lZQL0ZAZTGe2uT/VKO94GOTvDMPV.br1q1AnEM6FkHz6jPFIs5vd2';

export interface UserAuthRow {
    user_id: string;
    auth_ok: boolean;
    is_active: boolean;
    is_blocked: boolean;
    blocked_on?: Date;
    blocked_reason?: string;
    failed_login_attempts: number;
    lockout_until: Date | null;
    password_last_changed?: Date | null;
}

export interface FailedLoginAttemptResult {
    failed_login_attempts: number;
    lockout_until: Date | null;
}

export interface UserProfileRow {
    username: string;
    email: string;
    registered: string;
    has_api_key: boolean;
    last_login_at?: string | null;
    password_last_changed?: string | null;
}

export interface UserEmailRow {
    user_id: string;
    username: string;
    email: string;
    blocked_reason?: string | null;
}

export async function insertUser(
    username: string,
    email: string,
    pass: string,
    isActive: boolean = true
): Promise<{ user_id?: string; error?: string; conflict?: boolean }> {
    try {
        return await db.one<{ user_id: string }>(
            `INSERT INTO users (
                user_id,
                username,
                email,
                pass,
                is_active
            )
            VALUES (
                gen_random_uuid(),
                $1,
                lower(trim($2)),
                crypt($3, gen_salt('bf', 10)),
                $4
            )
            RETURNING user_id`,
            [username, email, pass, isActive]
        );
    } catch (error: any) {
        console.error('Error in insertUser:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        const isUniqueViolation = error?.code === '23505' || Boolean(error?.detail?.includes('already exists'));
        if (isUniqueViolation) {
            const constraint: string = error?.constraint || '';
            const detail: string = error?.detail || '';
            if (constraint.includes('username') || detail.includes('username')) {
                return { error: 'Username already registered', conflict: true };
            }
            if (constraint.includes('email') || detail.includes('email')) {
                return { error: 'Email already registered', conflict: true };
            }
        }
        return { error: 'Database error' };
    }
}

export async function insertRegistrationToken(
    email: string,
    tokenHash: string,
    expiresInHours: number = 2
): Promise<void> {
    await db.none(
        `INSERT INTO registration_tokens (token_hash, email, expires_on)
        VALUES ($1, lower(trim($2)), now() + make_interval(hours => $3))`,
        [tokenHash, email, expiresInHours]
    );
}

export async function countRecentRegistrationTokensByEmail(
    email: string,
    withinSeconds: number
): Promise<number> {
    const row = await db.one<{ count: string }>(
        `SELECT count(*)::text AS count
        FROM registration_tokens
        WHERE lower(email) = lower(trim($1))
          AND created_at > now() - make_interval(secs => $2)`,
        [email, withinSeconds]
    );
    return Number(row.count);
}

export async function verifyRegistrationToken(
    tokenHash: string
): Promise<{ email: string } | undefined> {
    const row = await db.oneOrNone<{ email: string }>(
        `SELECT email
        FROM registration_tokens
        WHERE token_hash = $1
          AND NOT used
          AND expires_on > now()`,
        [tokenHash]
    );
    return row ?? undefined;
}

export async function deleteRegistrationTokenByHash(tokenHash: string): Promise<void> {
    await db.none(
        `DELETE FROM registration_tokens WHERE token_hash = $1`,
        [tokenHash]
    );
}

export async function purgeExpiredRegistrationTokens(retentionHours: number = 24): Promise<number> {
    const result = await db.result(
        `DELETE FROM registration_tokens
        WHERE used = true OR expires_on < now() - make_interval(hours => $1)`,
        [retentionHours]
    );
    return result.rowCount;
}

export async function existsNonDeletedUserByEmail(email: string): Promise<boolean> {
    const row = await db.one<{ exists: boolean }>(
        `SELECT EXISTS (
            SELECT 1
            FROM users
            WHERE lower(email) = lower(trim($1))
              AND NOT is_deleted
        ) AS exists`,
        [email]
    );
    return Boolean(row.exists);
}

export async function activateUserByRegistrationToken(tokenHash: string): Promise<string | undefined> {
    try {
        return await db.tx(async t => {
            const tokenRow = await t.oneOrNone<{ email: string }>(
                `UPDATE registration_tokens
                SET used = true
                WHERE token_hash = $1
                  AND NOT used
                  AND expires_on > now()
                RETURNING email`,
                [tokenHash]
            );
            if (!tokenRow) {
                return undefined;
            }
            const userRow = await t.oneOrNone<{ user_id: string }>(
                `UPDATE users
                SET is_active = true
                WHERE lower(email) = lower($1)
                  AND NOT is_active
                  AND NOT is_deleted
                  AND NOT is_blocked
                RETURNING user_id`,
                [tokenRow.email]
            );
            if (!userRow) {
                throw new Error('NO_INACTIVE_USER_FOR_TOKEN');
            }
            return userRow.user_id;
        });
    } catch (error: any) {
        if (error?.message === 'NO_INACTIVE_USER_FOR_TOKEN') {
            return undefined;
        }
        console.error(
            'Error in activateUserByRegistrationToken:',
            error?.code || 'UNKNOWN',
            error?.message || 'Unexpected error'
        );
        return undefined;
    }
}

export async function consumeRegistrationTokenAndInsertUser(
    tokenHash: string,
    username: string,
    pass: string
): Promise<{ user_id?: string; email_domain?: string; error?: string; conflict?: boolean; invalidToken?: boolean }> {
    try {
        return await db.tx(async t => {
            const tokenRow = await t.oneOrNone<{ email: string }>(
                `UPDATE registration_tokens
                SET used = true
                WHERE token_hash = $1
                  AND NOT used
                  AND expires_on > now()
                RETURNING email`,
                [tokenHash]
            );
            if (!tokenRow) {
                return { error: 'Invalid or expired registration token', invalidToken: true };
            }
            const userRow = await t.one<{ user_id: string; pass: string }>(
                `INSERT INTO users (
                    user_id,
                    username,
                    email,
                    pass,
                    is_active,
                    password_last_changed
                )
                VALUES (
                    gen_random_uuid(),
                    $1,
                    lower(trim($2)),
                    crypt($3, gen_salt('bf', 10)),
                    true,
                    now()
                )
                RETURNING user_id, pass`,
                [username, tokenRow.email, pass]
            );
            await t.none(
                `INSERT INTO user_password_history (user_id, pass_hash)
                VALUES ($1::uuid, $2)`,
                [userRow.user_id, userRow.pass]
            );
            const domainParts = tokenRow.email.trim().toLowerCase().split('@');
            const emailDomain = domainParts.length === 2 ? domainParts[1] : undefined;
            return { user_id: userRow.user_id, email_domain: emailDomain };
        });
    } catch (error: any) {
        console.error(
            'Error in consumeRegistrationTokenAndInsertUser:',
            error?.code || 'UNKNOWN',
            error?.message || 'Unexpected error'
        );
        const isUniqueViolation = error?.code === '23505' || Boolean(error?.detail?.includes('already exists'));
        if (isUniqueViolation) {
            const constraint: string = error?.constraint || '';
            const detail: string = error?.detail || '';
            if (constraint.includes('username') || detail.includes('username')) {
                return { error: 'Username already registered', conflict: true };
            }
            if (constraint.includes('email') || detail.includes('email')) {
                return { error: 'Email already registered', conflict: true };
            }
        }
        return { error: 'Database error' };
    }
}

export async function deleteUnactivatedUserById(userId: string): Promise<void> {
    await db.none(
        `DELETE FROM users
        WHERE user_id = $1::uuid AND NOT is_active AND NOT is_deleted`,
        [userId]
    );
}

export async function selectUserAuthData(username: string, password: string): Promise<UserAuthRow | undefined> {
    const row = await db.oneOrNone<UserAuthRow>(
        `SELECT
            user_id,
            COALESCE(pass = crypt($2, pass), false) AS auth_ok,
            is_active,
            is_blocked,
            blocked_on,
            blocked_reason,
            failed_login_attempts,
            lockout_until,
            password_last_changed
        FROM users
        WHERE lower(username) = lower($1) AND NOT is_deleted`,
        [username, password]
    );
    return row ?? undefined;
}

export async function verifyDummyPassword(password: string): Promise<void> {
    await db.one(`SELECT crypt($1, $2) AS dummy_hash`, [password, DUMMY_BCRYPT_HASH]);
}

export async function recordFailedLoginAttempt(
    userId: string,
    maxAttempts: number,
    lockoutMinutes: number
): Promise<FailedLoginAttemptResult> {
    return await db.one<FailedLoginAttemptResult>(
        `UPDATE users
        SET
            failed_login_attempts = CASE
                WHEN lockout_until IS NOT NULL AND lockout_until <= now() THEN 1
                ELSE failed_login_attempts + 1
            END,
            lockout_until = CASE
                WHEN (
                    CASE
                        WHEN lockout_until IS NOT NULL AND lockout_until <= now() THEN 1
                        ELSE failed_login_attempts + 1
                    END
                ) >= $2 THEN now() + make_interval(mins => $3)
                ELSE NULL
            END
        WHERE user_id = $1::uuid
        RETURNING failed_login_attempts, lockout_until`,
        [userId, maxAttempts, lockoutMinutes]
    );
}

export async function recordSuccessfulLogin(userId: string): Promise<void> {
    await db.none(
        `UPDATE users
        SET failed_login_attempts = 0, lockout_until = NULL, last_login_at = now()
        WHERE user_id = $1::uuid`,
        [userId]
    );
}

export async function selectUserById(id: string): Promise<UserProfileRow | undefined> {
    try {
        const row = await db.oneOrNone<UserProfileRow>(
            `SELECT
                username,
                email,
                date_trunc('minute', registered) as registered,
                (api_key IS NOT NULL) as has_api_key,
                last_login_at,
                password_last_changed
            FROM users
            WHERE user_id = $1 AND NOT is_deleted AND is_active AND NOT is_blocked`,
            [id]
        );
        return row ?? undefined;
    } catch (error: any) {
        console.error('Error in selectUserById:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        throw new DatabaseError(error?.message);
    }
}

export async function selectUserByEmail(email: string): Promise<UserEmailRow | undefined> {
    try {
        const row = await db.oneOrNone<UserEmailRow>(
            `SELECT user_id, username, email, blocked_reason
            FROM users
            WHERE lower(email) = lower(trim($1))
              AND NOT is_deleted
              AND is_active
              AND (NOT is_blocked OR blocked_reason = 'inactivity_over_1_year')`,
            [email]
        );
        return row ?? undefined;
    } catch (error: any) {
        console.error('Error in selectUserByEmail:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return undefined;
    }
}

export async function updateUserAPIKey(id: string, apiKeyHash: string): Promise<{ success?: boolean; error?: string }> {
    try {
        const updated = await db.oneOrNone<{ user_id: string }>(
            `UPDATE users
            SET api_key = $2
            WHERE user_id = $1::uuid AND NOT is_deleted AND is_active AND NOT is_blocked
            RETURNING user_id`,
            [id, apiKeyHash]
        );
        return updated == null ? { error: 'Failed to generate new API key.' } : { success: true };
    } catch (error: any) {
        console.error('Error in updateUserAPIKey:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return { error: 'Failed to generate new API key.' };
    }
}

export async function verifyUserPasswordById(userId: string, password: string): Promise<boolean> {
    try {
        const row = await db.oneOrNone<{ ok: boolean }>(
            `SELECT COALESCE(pass = crypt($2, pass), false) AS ok
            FROM users
            WHERE user_id = $1::uuid AND NOT is_deleted`,
            [userId, password]
        );
        return Boolean(row?.ok);
    } catch (error: any) {
        console.error('Error in verifyUserPasswordById:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return false;
    }
}

export async function clearUserAPIKey(id: string): Promise<{ success?: boolean; error?: string }> {
    try {
        const updated = await db.oneOrNone<{ user_id: string }>(
            `UPDATE users
            SET api_key = NULL
            WHERE user_id = $1::uuid AND NOT is_deleted AND is_active AND NOT is_blocked
            RETURNING user_id`,
            [id]
        );
        return updated == null ? { error: 'Failed to revoke API key.' } : { success: true };
    } catch (error: any) {
        console.error('Error in clearUserAPIKey:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return { error: 'Failed to revoke API key.' };
    }
}

export async function selectUserIdByAPIKey(apiKeyHash: string): Promise<string | undefined> {
    try {
        const row = await db.oneOrNone<{ user_id: string }>(
            `SELECT user_id FROM users WHERE api_key = $1 AND NOT is_deleted AND is_active AND NOT is_blocked`,
            [apiKeyHash]
        );
        return row?.user_id;
    } catch (error: any) {
        console.error('Error in selectUserIdByAPIKey:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return undefined;
    }
}

export async function isUserActiveAndNotBlocked(userId: string): Promise<boolean> {
    try {
        const row = await db.oneOrNone<{ ok: boolean }>(
            `SELECT EXISTS (
                SELECT 1
                FROM users
                WHERE user_id = $1::uuid
                  AND NOT is_deleted
                  AND is_active
                  AND NOT is_blocked
            ) AS ok`,
            [userId]
        );
        return Boolean(row?.ok);
    } catch (error: any) {
        console.error('Error in isUserActiveAndNotBlocked:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return false;
    }
}

export async function revokeAllUserSessions(userId: string, t?: ITask<any>): Promise<number> {
    const executor = t ?? db;
    const result = await executor.result(
        `DELETE FROM user_sessions WHERE sess->>'user_id' = $1::text`,
        [userId]
    );
    return result.rowCount;
}

export async function revokeOtherUserSessions(userId: string, keepSid?: string): Promise<number> {
    const result = await db.result(
        `DELETE FROM user_sessions
        WHERE sess->>'user_id' = $1::text
          AND ($2::text IS NULL OR sid <> $2::text)`,
        [userId, keepSid ?? null]
    );
    return result.rowCount;
}

export async function selectUserPasswordLastChanged(userId: string): Promise<Date | null> {
    const row = await db.oneOrNone<{ password_last_changed: Date | null }>(
        `SELECT password_last_changed
        FROM users
        WHERE user_id = $1::uuid AND NOT is_deleted`,
        [userId]
    );
    return row?.password_last_changed ?? null;
}

export async function isPasswordInHistory(
    userId: string,
    candidatePassword: string,
    historyCount: number
): Promise<boolean> {
    const limit = Math.max(0, Math.floor(historyCount));
    const row = await db.one<{ reused: boolean }>(
        `SELECT EXISTS (
            SELECT 1
            FROM users
            WHERE user_id = $1::uuid
              AND NOT is_deleted
              AND pass IS NOT NULL
              AND pass = crypt($2, pass)
            UNION ALL
            SELECT 1
            FROM (
                SELECT pass_hash
                FROM user_password_history
                WHERE user_id = $1::uuid
                ORDER BY created_at DESC, id DESC
                LIMIT $3
            ) h
            WHERE h.pass_hash = crypt($2, h.pass_hash)
        ) AS reused`,
        [userId, candidatePassword, limit]
    );
    return Boolean(row.reused);
}

export async function peekPasswordResetTokenUserId(tokenHash: string): Promise<string | undefined> {
    const row = await db.oneOrNone<{ user_id: string }>(
        `SELECT user_id
        FROM user_password_reset_tokens
        WHERE token = $1 AND NOT used AND now() < expires_on`,
        [tokenHash]
    );
    return row?.user_id;
}

export async function softDeleteUserById(id: string): Promise<{ success?: boolean; error?: string }> {
    try {
        const deletedRow = await db.tx(async t => {
            await t.none(`SELECT set_config('app.audit_handled', 'true', true)`);
            const row = await t.oneOrNone<{ user_id: string }>(
                `UPDATE users
                SET
                    email = null,
                    pass = null,
                    api_key = null,
                    is_active = false,
                    is_blocked = false,
                    blocked_on = null,
                    blocked_reason = null,
                    last_login_at = null,
                    failed_login_attempts = 0,
                    lockout_until = null,
                    username = concat('deleted_', cast(user_id as char(13))),
                    is_deleted = true,
                    deleted_on = now()
                WHERE user_id = $1::uuid AND NOT is_deleted
                RETURNING user_id`,
                [id]
            );
            await revokeAllUserSessions(id, t);
            await t.none(`DELETE FROM user_password_reset_tokens WHERE user_id = $1::uuid`, [id]);
            return row;
        });
        return deletedRow == null ? { error: 'User not found or already deleted' } : { success: true };
    } catch (error: any) {
        console.error('Error in softDeleteUserById:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        return { error: 'Database error' };
    }
}

export async function hasRecentPasswordResetToken(
    userId: string,
    ttlHours: number,
    cooldownSeconds: number
): Promise<boolean> {
    if (cooldownSeconds <= 0) {
        return false;
    }
    const row = await db.one<{ has_recent: boolean }>(
        `SELECT EXISTS (
            SELECT 1
            FROM user_password_reset_tokens
            WHERE user_id = $1::uuid
              AND NOT used
              AND expires_on > now() + make_interval(hours => $2) - make_interval(secs => $3)
        ) AS has_recent`,
        [userId, ttlHours, cooldownSeconds]
    );
    return Boolean(row.has_recent);
}

export async function invalidateUserPasswordResetTokens(userId: string): Promise<number> {
    const result = await db.result(
        `UPDATE user_password_reset_tokens
        SET used = true
        WHERE user_id = $1::uuid AND NOT used`,
        [userId]
    );
    return result.rowCount;
}

export async function insertPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresInHours: number = 1
): Promise<void> {
    await db.none(
        `INSERT INTO user_password_reset_tokens (token, user_id, expires_on)
        VALUES ($2, $1::uuid, now() + make_interval(hours => $3))`,
        [userId, tokenHash, expiresInHours]
    );
}

export async function consumePasswordResetToken(tokenHash: string): Promise<string | undefined> {
    try {
        const usedToken = await db.one<{ user_id: string }>(
            `UPDATE user_password_reset_tokens
            SET used = true
            WHERE token = $1 AND NOT used AND now() < expires_on
            RETURNING user_id`,
            [tokenHash]
        );
        return usedToken.user_id;
    } catch (err) {
        if (err instanceof errors.QueryResultError && err.code === errors.queryResultErrorCode.noData) {
            return undefined;
        }
        throw err;
    }
}

export async function purgeExpiredPasswordResetTokens(retentionHours: number = 24): Promise<number> {
    const result = await db.result(
        `DELETE FROM user_password_reset_tokens
        WHERE used = true OR expires_on < now() - make_interval(hours => $1)`,
        [retentionHours]
    );
    return result.rowCount;
}

export async function updateUserPassword(
    userId: string,
    newPassword: string,
    maxHistoryCount: number = 5
): Promise<void> {
    await db.tx(async t => {
        await t.none(`SELECT set_config('app.audit_handled', 'true', true)`);
        const updated = await t.oneOrNone<{ pass: string }>(
            `UPDATE users
            SET
                pass = crypt($1, gen_salt('bf', 10)),
                password_last_changed = now(),
                failed_login_attempts = 0,
                lockout_until = NULL,
                is_blocked = CASE
                    WHEN blocked_reason = 'inactivity_over_1_year' THEN false
                    ELSE is_blocked
                END,
                blocked_on = CASE
                    WHEN blocked_reason = 'inactivity_over_1_year' THEN NULL
                    ELSE blocked_on
                END,
                blocked_reason = CASE
                    WHEN blocked_reason = 'inactivity_over_1_year' THEN NULL
                    ELSE blocked_reason
                END
            WHERE user_id = $2::uuid
            RETURNING pass`,
            [newPassword, userId]
        );

        if (updated?.pass) {
            await t.none(
                `INSERT INTO user_password_history (user_id, pass_hash)
                VALUES ($1::uuid, $2)`,
                [userId, updated.pass]
            );
            const keepCount = Math.max(1, Math.floor(maxHistoryCount));
            await t.none(
                `DELETE FROM user_password_history
                WHERE user_id = $1::uuid
                  AND id NOT IN (
                      SELECT id
                      FROM user_password_history
                      WHERE user_id = $1::uuid
                      ORDER BY created_at DESC, id DESC
                      LIMIT $2
                  )`,
                [userId, keepCount]
            );
        }
    });
}

export interface UserExportProfileRow {
    user_id: string;
    username: string;
    email: string | null;
    registered: string;
    last_login_at: string | null;
    password_last_changed: string | null;
    has_api_key: boolean;
}

export interface UserExportEditRow {
    log_id: string | number;
    log_timestamp: string;
    lokalizacja_id_budynku: number;
    forward_patch: Record<string, unknown>;
    reverse_patch: Record<string, unknown>;
}

export interface UserExportVerificationRow {
    lokalizacja_id_budynku: number;
    attribute: string;
    verified_value: unknown;
    verification_timestamp: string;
}

export interface UserExportActivityRow {
    event_timestamp: string;
    event_type: string;
    ip_address: string | null;
    user_agent: string | null;
}

export interface UserExportData {
    profile: UserExportProfileRow;
    edits: UserExportEditRow[];
    verifications: UserExportVerificationRow[];
    account_activity: UserExportActivityRow[];
}

export async function selectUserExportData(userId: string): Promise<UserExportData | undefined> {
    const profile = await db.oneOrNone<UserExportProfileRow>(
        `SELECT
            user_id,
            username,
            email,
            registered,
            last_login_at,
            password_last_changed,
            (api_key IS NOT NULL) AS has_api_key
        FROM users
        WHERE user_id = $1::uuid
          AND NOT is_deleted
          AND is_active
          AND NOT is_blocked`,
        [userId]
    );
    if (!profile) {
        return undefined;
    }

    const [edits, verifications, account_activity] = await Promise.all([
        db.manyOrNone<UserExportEditRow>(
            `SELECT
                log_id,
                log_timestamp,
                lokalizacja_id_budynku,
                forward_patch,
                reverse_patch
            FROM logs
            WHERE user_id = $1::uuid
            ORDER BY log_timestamp DESC
            LIMIT 5000`,
            [userId]
        ),
        db.manyOrNone<UserExportVerificationRow>(
            `SELECT
                lokalizacja_id_budynku,
                attribute,
                verified_value,
                verification_timestamp
            FROM building_verification
            WHERE user_id = $1::uuid
            ORDER BY verification_timestamp DESC
            LIMIT 5000`,
            [userId]
        ),
        db.manyOrNone<UserExportActivityRow>(
            `SELECT
                event_timestamp,
                event_type,
                ip_address::text AS ip_address,
                user_agent
            FROM audit_logs
            WHERE user_id = $1::uuid
              AND (event_type LIKE 'AUTH_%' OR event_type LIKE 'ACCOUNT_%')
            ORDER BY event_timestamp DESC
            LIMIT 5000`,
            [userId]
        )
    ]);

    return {
        profile,
        edits: edits ?? [],
        verifications: verifications ?? [],
        account_activity: account_activity ?? []
    };
}
