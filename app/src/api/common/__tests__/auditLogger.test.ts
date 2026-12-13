import type { Mock, MockInstance } from 'vitest';
import { AUDIT_EVENTS } from '../auditEvents';
import {
    logAuditEvent,
    maskIpAddress,
    sanitizeAuditDetails,
    shouldLogAuditEvent
} from '../auditLogger';
import { insertAuditLog } from '../../dataAccess/auditLog';

vi.mock('../../dataAccess/auditLog', () => ({
    insertAuditLog: vi.fn()
}));

const mockedInsertAuditLog = insertAuditLog as Mock;

describe('Audit Events & Logger', () => {
    const savedEnv = { ...process.env };
    let consoleErrorSpy: MockInstance;

    beforeEach(() => {
        vi.clearAllMocks();
        consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        for (const key of Object.keys(process.env)) {
            if (!(key in savedEnv)) {
                delete process.env[key];
            }
        }
        Object.assign(process.env, savedEnv);
        process.env.AUDIT_LOG_ENABLED = 'true';
        process.env.AUDIT_LOG_IP_MODE = 'mask';
        process.env.AUDIT_LOG_USER_AGENT = 'false';
        process.env.AUDIT_LOG_INCLUDE = '*';
        process.env.AUDIT_LOG_EXCLUDE = '';
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    afterAll(() => {
        for (const key of Object.keys(process.env)) {
            if (!(key in savedEnv)) {
                delete process.env[key];
            }
        }
        Object.assign(process.env, savedEnv);
    });

    it('defines 25 valid uppercase audit event names matching DB constraint', () => {
        const values = Object.values(AUDIT_EVENTS);
        expect(values.length).toBe(25);
        for (const ev of values) {
            expect(ev).toMatch(/^[A-Z0-9_]{3,50}$/);
        }
    });

    it('masks IPv4 to /24, IPv4-mapped IPv6 to /24, and IPv6 to /48', () => {
        expect(maskIpAddress('192.168.12.77', 'mask')).toBe('192.168.12.0');
        expect(maskIpAddress('::ffff:10.20.30.40', 'mask')).toBe('10.20.30.0');
        expect(maskIpAddress('2001:db8:abcd:0012::1', 'mask')).toBe('2001:db8:abcd::');
        expect(maskIpAddress('192.168.12.77', 'full')).toBe('192.168.12.77');
        expect(maskIpAddress('192.168.12.77', 'off')).toBeNull();
        expect(maskIpAddress('not-an-ip', 'full')).toBeNull();
    });

    it('respects enabled, include, and exclude filters', () => {
        expect(shouldLogAuditEvent(AUDIT_EVENTS.AUTH_LOGIN_SUCCESS, {
            enabled: false,
            ipMode: 'mask',
            logUserAgent: false,
            includeEvents: ['*'],
            excludeEvents: []
        })).toBe(false);

        expect(shouldLogAuditEvent(AUDIT_EVENTS.AUTH_LOGIN_SUCCESS, {
            enabled: true,
            ipMode: 'mask',
            logUserAgent: false,
            includeEvents: ['*'],
            excludeEvents: ['AUTH_LOGIN_SUCCESS']
        })).toBe(false);

        expect(shouldLogAuditEvent(AUDIT_EVENTS.AUTH_LOGIN_FAILED, {
            enabled: true,
            ipMode: 'mask',
            logUserAgent: false,
            includeEvents: ['AUTH_LOGIN_FAILED'],
            excludeEvents: []
        })).toBe(true);

        expect(shouldLogAuditEvent(AUDIT_EVENTS.AUTH_LOGOUT, {
            enabled: true,
            ipMode: 'mask',
            logUserAgent: false,
            includeEvents: ['AUTH_LOGIN_FAILED'],
            excludeEvents: []
        })).toBe(false);
    });

    it('strips secrets and PII keys from details while keeping email_domain and metadata', () => {
        const sanitized = sanitizeAuditDetails({
            reason: 'invalid_password',
            email_domain: 'example.edu',
            email: 'test@example.edu',
            password: 'ExamplePass2026!',
            token: 'secret-token',
            api_key: 'cp_123',
            username: 'test_user',
            building_id: 42
        });

        expect(sanitized).toEqual({
            reason: 'invalid_password',
            email_domain: 'example.edu',
            building_id: 42
        });
    });

    it('writes sanitized audit entry with masked IP and respects user-agent toggle', async () => {
        mockedInsertAuditLog.mockResolvedValue(undefined);
        const req: any = {
            ip: '::ffff:203.0.113.99',
            headers: { 'user-agent': 'TestBrowser/1.0' }
        };

        await logAuditEvent({
            eventType: AUDIT_EVENTS.AUTH_LOGIN_SUCCESS,
            userId: '00000000-0000-4000-8000-000000000001',
            req,
            details: { password: 'hidden', reason: 'ok' }
        });

        expect(mockedInsertAuditLog).toHaveBeenCalledWith({
            eventType: 'AUTH_LOGIN_SUCCESS',
            userId: '00000000-0000-4000-8000-000000000001',
            ipAddress: '203.0.113.0',
            userAgent: null,
            details: { reason: 'ok' }
        });

        process.env.AUDIT_LOG_USER_AGENT = 'true';
        await logAuditEvent({
            eventType: AUDIT_EVENTS.AUTH_LOGOUT,
            userId: '00000000-0000-4000-8000-000000000001',
            req
        });

        expect(mockedInsertAuditLog).toHaveBeenLastCalledWith({
            eventType: 'AUTH_LOGOUT',
            userId: '00000000-0000-4000-8000-000000000001',
            ipAddress: '203.0.113.0',
            userAgent: 'TestBrowser/1.0',
            details: null
        });
    });

    it('fails safely without throwing when insertAuditLog rejects', async () => {
        mockedInsertAuditLog.mockRejectedValue({ code: '57P01', message: 'db unavailable' });

        await expect(
            logAuditEvent({
                eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS,
                details: { method: 'POST', path: '/api/buildings/1.json' }
            })
        ).resolves.toBeUndefined();

        expect(consoleErrorSpy).toHaveBeenCalled();
    });
});
