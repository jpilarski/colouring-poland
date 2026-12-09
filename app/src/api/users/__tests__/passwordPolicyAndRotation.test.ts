jest.mock('../../dataAccess/auditLog', () => ({ insertAuditLog: jest.fn().mockResolvedValue(undefined) }));
import {
    assertPasswordNotCompromised,
    COMPROMISED_PASSWORD_ERROR,
    computeSha1Upper,
    isSuffixCompromisedInRangeResponse
} from '../../common/passwordLeakCheck';
import * as userDataAccess from '../../dataAccess/user';
import { resetPassword } from '../services/passwordResetService';
import { authUser, changeUserPassword } from '../services/userService';

jest.mock('../../dataAccess/user', () => ({
    insertUser: jest.fn(),
    insertRegistrationToken: jest.fn(),
    countRecentRegistrationTokensByEmail: jest.fn(),
    verifyRegistrationToken: jest.fn(),
    deleteRegistrationTokenByHash: jest.fn(),
    purgeExpiredRegistrationTokens: jest.fn(),
    existsNonDeletedUserByEmail: jest.fn(),
    consumeRegistrationTokenAndInsertUser: jest.fn(),
    selectUserAuthData: jest.fn(),
    verifyDummyPassword: jest.fn(),
    recordFailedLoginAttempt: jest.fn(),
    recordSuccessfulLogin: jest.fn(),
    selectUserById: jest.fn(),
    selectUserByEmail: jest.fn(),
    updateUserAPIKey: jest.fn(),
    clearUserAPIKey: jest.fn(),
    verifyUserPasswordById: jest.fn(),
    selectUserIdByAPIKey: jest.fn(),
    revokeAllUserSessions: jest.fn(),
    revokeOtherUserSessions: jest.fn(),
    selectUserPasswordLastChanged: jest.fn(),
    isPasswordInHistory: jest.fn(),
    peekPasswordResetTokenUserId: jest.fn(),
    softDeleteUserById: jest.fn(),
    hasRecentPasswordResetToken: jest.fn(),
    invalidateUserPasswordResetTokens: jest.fn(),
    insertPasswordResetToken: jest.fn(),
    consumePasswordResetToken: jest.fn(),
    purgeExpiredPasswordResetTokens: jest.fn(),
    updateUserPassword: jest.fn()
}));

const mockedDA = userDataAccess as jest.Mocked<typeof userDataAccess>;

describe('Password Rotation (180d Variant A), History, Change Password & HIBP k-Anonymity', () => {
    const origHibp = process.env.PASSWORD_HIBP_ENABLED;
    const origMaxAge = process.env.PASSWORD_MAX_AGE_DAYS;
    const origMinAge = process.env.PASSWORD_MIN_AGE_HOURS;
    const origHistory = process.env.PASSWORD_HISTORY_COUNT;
    let warnSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        process.env.PASSWORD_HIBP_ENABLED = 'false';
        process.env.PASSWORD_MAX_AGE_DAYS = '180';
        process.env.PASSWORD_MIN_AGE_HOURS = '24';
        process.env.PASSWORD_HISTORY_COUNT = '5';
        warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        warnSpy.mockRestore();
        const restore = (k: string, v: string | undefined) => {
            if (v === undefined) delete process.env[k];
            else process.env[k] = v;
        };
        restore('PASSWORD_HIBP_ENABLED', origHibp);
        restore('PASSWORD_MAX_AGE_DAYS', origMaxAge);
        restore('PASSWORD_MIN_AGE_HOURS', origMinAge);
        restore('PASSWORD_HISTORY_COUNT', origHistory);
    });

    describe('HIBP k-anonymity passwordLeakCheck', () => {
        it('skips external call when PASSWORD_HIBP_ENABLED is false', async () => {
            const mockFetch = jest.fn();
            await assertPasswordNotCompromised('Password123!', mockFetch as any);
            expect(mockFetch).not.toHaveBeenCalled();
        });

        it('rejects password found in HIBP range response when enabled (sending only 5-char SHA-1 prefix)', async () => {
            process.env.PASSWORD_HIBP_ENABLED = 'true';
            const sha1 = computeSha1Upper('Password123!');
            const prefix = sha1.slice(0, 5);
            const suffix = sha1.slice(5);

            const mockFetch = jest.fn().mockResolvedValue({
                ok: true,
                text: async () => `00000000000000000000000000000000000:0\n${suffix}:42100\n`
            });

            await expect(assertPasswordNotCompromised('Password123!', mockFetch as any)).rejects.toThrow(
                COMPROMISED_PASSWORD_ERROR
            );
            expect(mockFetch).toHaveBeenCalledWith(
                `https://api.pwnedpasswords.com/range/${prefix}`,
                expect.objectContaining({
                    method: 'GET',
                    headers: expect.objectContaining({ 'Add-Padding': 'true' })
                })
            );
        });

        it('allows uncompromised password and padded count:0 entries', async () => {
            process.env.PASSWORD_HIBP_ENABLED = 'true';
            const sha1 = computeSha1Upper('UniqSafePass#2026!z9');
            const suffix = sha1.slice(5);

            expect(isSuffixCompromisedInRangeResponse(`${suffix}:0\n`, suffix)).toBe(false);

            const mockFetch = jest.fn().mockResolvedValue({
                ok: true,
                text: async () => `${suffix}:0\n`
            });
            await expect(assertPasswordNotCompromised('UniqSafePass#2026!z9', mockFetch as any)).resolves.toBeUndefined();
        });

        it('fails open when HIBP API times out or returns HTTP 503', async () => {
            process.env.PASSWORD_HIBP_ENABLED = 'true';
            const failFetch = jest.fn().mockRejectedValue(new Error('network down'));
            await expect(assertPasswordNotCompromised('Password123!', failFetch as any)).resolves.toBeUndefined();

            const httpErrFetch = jest.fn().mockResolvedValue({ ok: false, status: 503 });
            await expect(assertPasswordNotCompromised('Password123!', httpErrFetch as any)).resolves.toBeUndefined();
        });
    });

    describe('180-day password expiration on login (Variant A)', () => {
        it('blocks login with 403 and passwordExpired when password_last_changed exceeds PASSWORD_MAX_AGE_DAYS', async () => {
            const oldDate = new Date(Date.now() - 181 * 24 * 60 * 60 * 1000);
            mockedDA.selectUserAuthData.mockResolvedValue({
                user_id: '00000000-0000-4000-8000-000000000001',
                auth_ok: true,
                is_active: true,
                is_blocked: false,
                failed_login_attempts: 0,
                lockout_until: null,
                password_last_changed: oldDate
            });

            const res = await authUser('test_user', 'ExamplePass2026!');
            expect(res.statusCode).toBe(403);
            expect(res.passwordExpired).toBe(true);
            expect(res.error).toContain('wygasło');
            expect(mockedDA.recordSuccessfulLogin).not.toHaveBeenCalled();
        });

        it('allows login when password_last_changed is within 180 days', async () => {
            const recentDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
            mockedDA.selectUserAuthData.mockResolvedValue({
                user_id: '00000000-0000-4000-8000-000000000001',
                auth_ok: true,
                is_active: true,
                is_blocked: false,
                failed_login_attempts: 0,
                lockout_until: null,
                password_last_changed: recentDate
            });
            mockedDA.recordSuccessfulLogin.mockResolvedValue(undefined);
            mockedDA.invalidateUserPasswordResetTokens.mockResolvedValue(0);

            const res = await authUser('test_user', 'ExamplePass2026!');
            expect(res).toEqual({ user_id: '00000000-0000-4000-8000-000000000001' });
        });
    });

    describe('Logged-in changeUserPassword & password history', () => {
        it('rejects wrong current password with 401', async () => {
            mockedDA.verifyUserPasswordById.mockResolvedValue(false);
            const res = await changeUserPassword('00000000-0000-4000-8000-000000000001', 'WrongOld1!', 'NewValidPass2026!');
            expect(res.statusCode).toBe(401);
            expect(mockedDA.updateUserPassword).not.toHaveBeenCalled();
        });

        it('enforces PASSWORD_MIN_AGE_HOURS before allowing another password change', async () => {
            mockedDA.verifyUserPasswordById.mockResolvedValue(true);
            mockedDA.selectUserPasswordLastChanged.mockResolvedValue(new Date(Date.now() - 2 * 60 * 60 * 1000));

            const res = await changeUserPassword('00000000-0000-4000-8000-000000000001', 'OldValidPass2026!', 'NewValidPass2026!');
            expect(res.statusCode).toBe(429);
            expect(mockedDA.updateUserPassword).not.toHaveBeenCalled();
        });

        it('rejects password that exists in password history', async () => {
            process.env.PASSWORD_MIN_AGE_HOURS = '0';
            mockedDA.verifyUserPasswordById.mockResolvedValue(true);
            mockedDA.isPasswordInHistory.mockResolvedValue(true);

            const res = await changeUserPassword('00000000-0000-4000-8000-000000000001', 'OldValidPass2026!', 'ReusedPass2026!');
            expect(res.statusCode).toBe(400);
            expect(res.error).toContain('ostatnich 5');
            expect(mockedDA.updateUserPassword).not.toHaveBeenCalled();
        });

        it('updates password, saves history, revokes other sessions and invalidates reset tokens on success', async () => {
            process.env.PASSWORD_MIN_AGE_HOURS = '0';
            mockedDA.verifyUserPasswordById.mockResolvedValue(true);
            mockedDA.isPasswordInHistory.mockResolvedValue(false);
            mockedDA.updateUserPassword.mockResolvedValue(undefined);
            mockedDA.revokeOtherUserSessions.mockResolvedValue(2);
            mockedDA.invalidateUserPasswordResetTokens.mockResolvedValue(1);

            const res = await changeUserPassword(
                '00000000-0000-4000-8000-000000000001',
                'OldValidPass2026!',
                'BrandNewPass2026!',
                'sid-current'
            );
            expect(res).toEqual({ success: true });
            expect(mockedDA.updateUserPassword).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001', 'BrandNewPass2026!', 5);
            expect(mockedDA.revokeOtherUserSessions).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001', 'sid-current');
            expect(mockedDA.invalidateUserPasswordResetTokens).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
        });
    });

    describe('Password reset rejects reused password without consuming reset token', () => {
        it('throws ValidationError when reset password is in history and does NOT consume token', async () => {
            mockedDA.peekPasswordResetTokenUserId.mockResolvedValue('00000000-0000-4000-8000-000000000001');
            mockedDA.isPasswordInHistory.mockResolvedValue(true);

            await expect(resetPassword('a'.repeat(64), 'OldReusedPass2026!')).rejects.toThrow('ostatnich 5');
            expect(mockedDA.consumePasswordResetToken).not.toHaveBeenCalled();
            expect(mockedDA.updateUserPassword).not.toHaveBeenCalled();
        });
    });
});
