jest.mock('../../dataAccess/auditLog', () => ({ insertAuditLog: jest.fn().mockResolvedValue(undefined) }));
import { generateActivationToken, hashTokenSha256 } from '../../common/tokens';
import * as userDataAccess from '../../dataAccess/user';
import { transporter } from '../services/emailService';
import {
    completeRegistration,
    INVALID_REGISTRATION_TOKEN_ERROR,
    REGISTRATION_EMAIL_SENT_MESSAGE,
    requestRegistrationEmail,
    resetExistingEmailRateTracker,
    verifyRegistrationLinkToken
} from '../services/userService';
import userController from '../userController';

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
    softDeleteUserById: jest.fn(),
    hasRecentPasswordResetToken: jest.fn(),
    invalidateUserPasswordResetTokens: jest.fn(),
    insertPasswordResetToken: jest.fn(),
    consumePasswordResetToken: jest.fn(),
    purgeExpiredPasswordResetTokens: jest.fn(),
    updateUserPassword: jest.fn()
}));

jest.mock('../services/emailService', () => ({
    transporter: { sendMail: jest.fn() }
}));

const mockedDA = userDataAccess as jest.Mocked<typeof userDataAccess>;
const mockedSendMail = transporter.sendMail as jest.Mock;
const flushAsync = () => new Promise(resolve => setTimeout(resolve, 10));

describe('Two-Step Anti-Enumeration Registration (Stage 1 & Stage 2)', () => {
    const originalOrigin = process.env.WEBAPP_ORIGIN;
    const originalDomains = process.env.ALLOWED_EMAIL_DOMAINS;
    const originalMailFrom = process.env.MAIL_FROM;
    let consoleErrorSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        resetExistingEmailRateTracker();
        process.env.ALLOWED_EMAIL_DOMAINS = 'example.edu,student.example.edu,institute.org';
        process.env.WEBAPP_ORIGIN = 'https://example.org';
        process.env.MAIL_FROM = 'no-reply@example.org';
        mockedDA.purgeExpiredRegistrationTokens.mockResolvedValue(0);
        consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
        if (originalOrigin === undefined) {
            delete process.env.WEBAPP_ORIGIN;
        } else {
            process.env.WEBAPP_ORIGIN = originalOrigin;
        }
        if (originalDomains === undefined) {
            delete process.env.ALLOWED_EMAIL_DOMAINS;
        } else {
            process.env.ALLOWED_EMAIL_DOMAINS = originalDomains;
        }
        if (originalMailFrom === undefined) {
            delete process.env.MAIL_FROM;
        } else {
            process.env.MAIL_FROM = originalMailFrom;
        }
    });

    it('generates 64-char hex registration tokens', () => {
        const t1 = generateActivationToken();
        const t2 = generateActivationToken();
        expect(t1).toMatch(/^[0-9a-f]{64}$/);
        expect(t1).not.toBe(t2);
    });

    it('Stage 1: rejects disallowed email domain before DB or SMTP access', async () => {
        await expect(requestRegistrationEmail('user@gmail.com', 'https://example.org')).rejects.toThrow(
            'Rejestracja jest dostępna wyłącznie dla adresów e-mail w domenach'
        );
        expect(mockedDA.insertRegistrationToken).not.toHaveBeenCalled();
        expect(mockedSendMail).not.toHaveBeenCalled();
    });

    it('Stage 1: stores only SHA-256 token in registration_tokens (no users insert) and emails /complete-signup.html link', async () => {
        mockedDA.existsNonDeletedUserByEmail.mockResolvedValue(false);
        mockedDA.countRecentRegistrationTokensByEmail.mockResolvedValue(0);
        mockedDA.insertRegistrationToken.mockResolvedValue(undefined);
        mockedSendMail.mockResolvedValue({ messageId: 'msg-1' });

        const res = await requestRegistrationEmail('  Test.User@STUDENT.EXAMPLE.EDU  ', 'https://example.org');
        await flushAsync();

        expect(res).toEqual({ success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE });
        expect(mockedDA.insertUser).not.toHaveBeenCalled();
        expect(mockedDA.insertRegistrationToken).toHaveBeenCalledTimes(1);

        const [tokenEmail, storedHash, ttlHours] = mockedDA.insertRegistrationToken.mock.calls[0];
        expect(tokenEmail).toBe('test.user@student.example.edu');
        expect(storedHash).toMatch(/^[0-9a-f]{64}$/);
        expect(ttlHours).toBe(2);

        expect(mockedSendMail).toHaveBeenCalledTimes(1);
        const mailOptions = mockedSendMail.mock.calls[0][0];
        expect(mailOptions.to).toBe('test.user@student.example.edu');
        const match = (mailOptions.text as string).match(/\/complete-signup\.html\?token=([0-9a-f]{64})/);
        expect(match).not.toBeNull();
        expect(hashTokenSha256(match![1])).toBe(storedHash);
    });

    it('Stage 1: returns identical neutral response and sends account-exists notice when email is already registered', async () => {
        mockedDA.existsNonDeletedUserByEmail.mockResolvedValue(true);
        mockedSendMail.mockResolvedValue({ messageId: 'msg-existing' });

        const res = await requestRegistrationEmail('existing@example.edu', 'https://example.org');
        await flushAsync();

        expect(res).toEqual({ success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE });
        expect(mockedDA.insertRegistrationToken).not.toHaveBeenCalled();
        expect(mockedSendMail).toHaveBeenCalledTimes(1);
        expect(mockedSendMail.mock.calls[0][0].text).toContain('/forgotten-password.html');

        // Second immediate attempt is suppressed by cooldown
        const res2 = await requestRegistrationEmail('existing@example.edu', 'https://example.org');
        await flushAsync();
        expect(res2).toEqual({ success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE });
        expect(mockedSendMail).toHaveBeenCalledTimes(1);
    });

    it('Stage 1: enforces per-email cooldown and daily limit silently without sending duplicate SMTP', async () => {
        mockedDA.existsNonDeletedUserByEmail.mockResolvedValue(false);
        mockedDA.countRecentRegistrationTokensByEmail.mockResolvedValueOnce(1);

        const res = await requestRegistrationEmail('cool@example.edu', 'https://example.org');
        await flushAsync();

        expect(res).toEqual({ success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE });
        expect(mockedDA.insertRegistrationToken).not.toHaveBeenCalled();
        expect(mockedSendMail).not.toHaveBeenCalled();

        // Cooldown OK (0), daily limit hit (5)
        mockedDA.countRecentRegistrationTokensByEmail.mockResolvedValueOnce(0).mockResolvedValueOnce(5);
        const res2 = await requestRegistrationEmail('daily@example.edu', 'https://example.org');
        await flushAsync();

        expect(res2).toEqual({ success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE });
        expect(mockedDA.insertRegistrationToken).not.toHaveBeenCalled();
        expect(mockedSendMail).not.toHaveBeenCalled();
    });

    it('Stage 2: verifyRegistrationLinkToken checks token read-only without consuming it', async () => {
        const rawToken = 'a'.repeat(64);
        mockedDA.verifyRegistrationToken.mockResolvedValueOnce({ email: 'user@example.edu' });

        const valid = await verifyRegistrationLinkToken(`  ${rawToken}  `);
        expect(valid).toEqual({ valid: true });
        expect(mockedDA.verifyRegistrationToken).toHaveBeenCalledWith(hashTokenSha256(rawToken));

        mockedDA.verifyRegistrationToken.mockResolvedValueOnce(undefined);
        const invalid = await verifyRegistrationLinkToken('b'.repeat(64));
        expect(invalid).toEqual({ valid: false, error: INVALID_REGISTRATION_TOKEN_ERROR });
    });

    it('Stage 2: completeRegistration creates user atomically and handles username conflict with 409', async () => {
        const rawToken = 'c'.repeat(64);
        mockedDA.consumeRegistrationTokenAndInsertUser.mockResolvedValueOnce({
            error: 'Username already registered',
            conflict: true
        });

        const conflictRes = await completeRegistration({
            token: rawToken,
            username: 'taken_user',
            password: 'ExamplePass2026!',
            acceptedTerms: true
        });
        expect(conflictRes).toMatchObject({ error: 'Username already registered', statusCode: 409, auditReason: 'duplicate' });

        mockedDA.consumeRegistrationTokenAndInsertUser.mockResolvedValueOnce({
            user_id: '00000000-0000-4000-8000-000000000020'
        });

        const okRes = await completeRegistration({
            token: rawToken,
            username: 'fresh_user',
            password: 'ExamplePass2026!',
            acceptedTerms: true
        });
        expect(okRes).toEqual({ user_id: '00000000-0000-4000-8000-000000000020' });
        expect(mockedDA.consumeRegistrationTokenAndInsertUser).toHaveBeenLastCalledWith(
            hashTokenSha256(rawToken),
            'fresh_user',
            'ExamplePass2026!'
        );
    });

    it('Stage 2: rejects missing acceptedTerms or reserved username before DB call', async () => {
        await expect(
            completeRegistration({
                token: 'd'.repeat(64),
                username: 'valid_user',
                password: 'ExamplePass2026!',
                acceptedTerms: false
            })
        ).rejects.toThrow('Musisz zaakceptować regulamin');

        await expect(
            completeRegistration({
                token: 'd'.repeat(64),
                username: 'admin',
                password: 'ExamplePass2026!',
                acceptedTerms: true
            })
        ).rejects.toThrow('zarezerwowana');

        expect(mockedDA.consumeRegistrationTokenAndInsertUser).not.toHaveBeenCalled();
    });

    it('Controllers: requestRegistrationEmail returns 202 and validates email confirmation; completeRegistration returns 201 without creating session', async () => {
        mockedDA.existsNonDeletedUserByEmail.mockResolvedValue(false);
        mockedDA.countRecentRegistrationTokensByEmail.mockResolvedValue(0);
        mockedDA.insertRegistrationToken.mockResolvedValue(undefined);
        mockedSendMail.mockResolvedValue({ messageId: 'msg-ctrl' });

        const reqMismatch: any = {
            session: {},
            body: { email: 'a@institute.org', confirm_email: 'b@institute.org' }
        };
        const resMismatch: any = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), send: jest.fn() };
        userController.requestRegistrationEmail(reqMismatch, resMismatch, jest.fn());
        await flushAsync();
        expect(resMismatch.status).toHaveBeenCalledWith(400);

        const reqOk: any = {
            session: {},
            body: { email: 'User@institute.org', confirm_email: 'user@institute.org ' }
        };
        const resOk: any = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), send: jest.fn() };
        userController.requestRegistrationEmail(reqOk, resOk, jest.fn());
        await flushAsync();
        expect(resOk.status).toHaveBeenCalledWith(202);
        expect(resOk.send).toHaveBeenCalledWith({ success: true, message: REGISTRATION_EMAIL_SENT_MESSAGE });

        mockedDA.consumeRegistrationTokenAndInsertUser.mockResolvedValueOnce({
            user_id: '00000000-0000-4000-8000-000000000021'
        });
        const reqComplete: any = {
            session: {},
            body: {
                token: 'e'.repeat(64),
                username: 'new_user_21',
                password: 'ExamplePass2026!',
                accepted_terms: true
            }
        };
        const resComplete: any = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), send: jest.fn() };
        userController.completeRegistration(reqComplete, resComplete, jest.fn());
        await flushAsync();
        expect(reqComplete.session.user_id).toBeUndefined();
        expect(resComplete.status).toHaveBeenCalledWith(201);
        expect(resComplete.setHeader).toHaveBeenCalledWith('Referrer-Policy', 'no-referrer');
    });
});
