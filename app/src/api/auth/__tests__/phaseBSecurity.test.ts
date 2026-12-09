jest.mock('../../dataAccess/auditLog', () => ({ insertAuditLog: jest.fn().mockResolvedValue(undefined) }));
import { enforceAbsoluteSessionTimeout, SESSION_COOKIE_NAME } from '../../common/sessionConfig';
import authController from '../authController';
import userController from '../../users/userController';
import * as userService from '../../users/services/userService';
import searchController from '../../search/searchController';

function createMockRes() {
    const res: any = {
        statusCode: 200,
        body: undefined,
        setHeader: jest.fn(),
        clearCookie: jest.fn(),
        status: jest.fn((code: number) => {
            res.statusCode = code;
            return res;
        }),
        send: jest.fn((payload: any) => {
            res.body = payload;
            return res;
        })
    };
    return res;
}

const flushAsync = () => new Promise(resolve => setTimeout(resolve, 0));

describe('Phase B Session Hardening, Account Controls, and Input Guards', () => {
    it('enforces absolute session timeout and destroys expired sessions', () => {
        const middleware = enforceAbsoluteSessionTimeout(false);
        const destroy = jest.fn((cb: () => void) => cb());
        const req: any = {
            session: {
                user_id: '00000000-0000-4000-8000-000000000001',
                created_at: Date.now() - (169 * 60 * 60 * 1000),
                destroy
            }
        };
        const res = createMockRes();
        const next = jest.fn();

        middleware(req, res, next);

        expect(destroy).toHaveBeenCalledTimes(1);
        expect(res.clearCookie).toHaveBeenCalledWith(SESSION_COOKIE_NAME, expect.any(Object));
        expect(req.session.user_id).toBeUndefined();
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('rejects POST /api/login with 400 Already signed in for authenticated sessions', async () => {
        const req: any = {
            session: { user_id: '00000000-0000-4000-8000-000000000001' },
            body: { username: 'test_user', password: 'ExamplePass2026!' }
        };
        const res = createMockRes();
        authController.login(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(400);
        expect(res.body).toEqual({ error: 'Already signed in' });
    });

    it('regenerates session and sets created_at on successful login', async () => {
        const authSpy = jest.spyOn(userService, 'authUser').mockResolvedValue({
            user_id: '00000000-0000-4000-8000-000000000001'
        });
        const regenerate = jest.fn((cb: (err?: any) => void) => cb());
        const req: any = {
            session: { regenerate },
            body: { username: 'test_user', password: 'ExamplePass2026!' }
        };
        const res = createMockRes();

        authController.login(req, res, jest.fn());
        await flushAsync();

        expect(regenerate).toHaveBeenCalledTimes(1);
        expect(req.session.user_id).toBe('00000000-0000-4000-8000-000000000001');
        expect(typeof req.session.created_at).toBe('number');
        expect(res.statusCode).toBe(200);
        authSpy.mockRestore();
    });

    it('revokes all sessions on POST /api/users/me/logout-all', async () => {
        const revokeSpy = jest.spyOn(userService, 'revokeUserSessions').mockResolvedValue(2);
        const logoutSpy = jest.spyOn(userService, 'logout').mockResolvedValue(undefined);
        const req: any = { session: { user_id: '00000000-0000-4000-8000-000000000001' } };
        const res = createMockRes();

        userController.logoutAllDevices(req, res, jest.fn());
        await flushAsync();

        expect(revokeSpy).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
        expect(logoutSpy).toHaveBeenCalledWith(req.session);
        expect(res.clearCookie).toHaveBeenCalled();
        expect(res.statusCode).toBe(200);
        revokeSpy.mockRestore();
        logoutSpy.mockRestore();
    });

    it('revokes API key on DELETE /api/users/me/api-key', async () => {
        const revokeKeySpy = jest.spyOn(userService, 'revokeUserAPIKey').mockResolvedValue({ success: true });
        const req: any = { session: { user_id: '00000000-0000-4000-8000-000000000001' } };
        const res = createMockRes();

        userController.revokeApiKey(req, res, jest.fn());
        await flushAsync();

        expect(revokeKeySpy).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({ success: true });
        revokeKeySpy.mockRestore();
    });

    it('rejects overly long search query (>100 chars) with HTTP 400', async () => {
        const req: any = { query: { q: 'a'.repeat(101) } };
        const res = createMockRes();

        searchController.searchLocations(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(400);
        expect(res.body.error).toContain('too long');
    });
});
