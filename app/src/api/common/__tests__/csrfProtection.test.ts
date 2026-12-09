import {
    CSRF_COOKIE_NAME,
    CSRF_HEADER_NAME,
    csrfCookieMiddleware,
    csrfProtectionMiddleware,
    generateCsrfToken
} from '../csrfProtection';

function createMockRes() {
    const res: any = {
        statusCode: 200,
        body: undefined,
        cookie: jest.fn(),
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

describe('CSRF Protection Middleware (Origin + Double Submit Cookie)', () => {
    const originalOrigin = process.env.WEBAPP_ORIGIN;

    beforeEach(() => {
        process.env.WEBAPP_ORIGIN = 'https://app.example.edu';
    });

    afterAll(() => {
        if (originalOrigin === undefined) {
            delete process.env.WEBAPP_ORIGIN;
        } else {
            process.env.WEBAPP_ORIGIN = originalOrigin;
        }
    });

    it('issues a 64-hex CSRF cookie when missing', () => {
        const middleware = csrfCookieMiddleware(true);
        const req: any = { headers: {} };
        const res = createMockRes();
        const next = jest.fn();

        middleware(req, res, next);

        expect(res.cookie).toHaveBeenCalledWith(
            CSRF_COOKIE_NAME,
            expect.stringMatching(/^[0-9a-f]{64}$/),
            expect.objectContaining({ httpOnly: false, secure: true, sameSite: 'lax', path: '/' })
        );
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('allows safe GET requests without CSRF headers', () => {
        const req: any = { method: 'GET', headers: {} };
        const res = createMockRes();
        const next = jest.fn();

        csrfProtectionMiddleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('rejects mutating requests missing CSRF cookie or header', () => {
        const req: any = {
            method: 'POST',
            headers: { origin: 'https://app.example.edu', host: 'app.example.edu' }
        };
        const res = createMockRes();
        const next = jest.fn();

        csrfProtectionMiddleware(req, res, next);
        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(403);
        expect(res.body).toEqual({ error: 'Invalid CSRF token' });
    });

    it('rejects requests from sibling subdomains even with valid CSRF tokens', () => {
        const token = generateCsrfToken();
        const req: any = {
            method: 'DELETE',
            headers: {
                origin: 'https://other.example.edu',
                host: 'app.example.edu',
                cookie: `${CSRF_COOKIE_NAME}=${token}`,
                [CSRF_HEADER_NAME]: token
            }
        };
        const res = createMockRes();
        const next = jest.fn();

        csrfProtectionMiddleware(req, res, next);
        expect(next).not.toHaveBeenCalled();
        expect(res.statusCode).toBe(403);
        expect(res.body).toEqual({ error: 'Invalid request origin' });
    });

    it('allows mutating requests with exact matching Origin and Double Submit Cookie', () => {
        const token = generateCsrfToken();
        const req: any = {
            method: 'POST',
            protocol: 'https',
            headers: {
                origin: 'https://app.example.edu',
                host: 'app.example.edu',
                cookie: `${CSRF_COOKIE_NAME}=${token}`,
                [CSRF_HEADER_NAME]: token
            }
        };
        const res = createMockRes();
        const next = jest.fn();

        csrfProtectionMiddleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('allows stateless machine requests authenticated via X-API-Key without browser session', () => {
        const req: any = {
            method: 'POST',
            headers: {
                'x-api-key': 'cp_' + 'a'.repeat(48)
            },
            session: {}
        };
        const res = createMockRes();
        const next = jest.fn();

        csrfProtectionMiddleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);
    });
});
