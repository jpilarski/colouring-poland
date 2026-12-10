import fs from 'fs';
import os from 'os';
import path from 'path';

import { AUDIT_EVENTS } from '../../common/auditEvents';
import { logAuditEvent } from '../../common/auditLogger';
import { resolveActiveSessionUserId } from '../../buildings/controllers/sessionAuthHelper';
import extractController from '../extractController';
import * as dataExtractService from '../dataExtractService';
import userController from '../../users/userController';
import * as userService from '../../users/services/userService';

jest.mock('../../common/auditLogger', () => ({
    logAuditEvent: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../../buildings/controllers/sessionAuthHelper', () => ({
    resolveActiveSessionUserId: jest.fn()
}));

const mockedLogAuditEvent = logAuditEvent as jest.Mock;
const mockedResolveSession = resolveActiveSessionUserId as jest.Mock;

function createMockRes() {
    const res: any = {
        statusCode: 200,
        body: undefined,
        headers: {} as Record<string, string>,
        setHeader: jest.fn((name: string, value: string) => {
            res.headers[name.toLowerCase()] = value;
        }),
        clearCookie: jest.fn(),
        download: jest.fn(),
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

const flushAsync = () => new Promise(resolve => setTimeout(resolve, 30));

describe('Data Extracts Authorization & User Data Export', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('rejects unauthenticated GET /api/extracts with 401 and logs SECURITY_UNAUTHORIZED_ACCESS', async () => {
        mockedResolveSession.mockResolvedValue(undefined);
        const req: any = { method: 'GET', originalUrl: '/api/extracts', session: {} };
        const res = createMockRes();

        extractController.getAllDataExtracts(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(401);
        expect(res.headers['cache-control']).toContain('no-store');
        expect(mockedLogAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS })
        );
    });

    it('neutralizes path traversal in resolveSafeExtractFilePath using basename inside baseDir', () => {
        const baseDir = path.join(os.tmpdir(), 'cp-extracts-test');
        const resolved = dataExtractService.resolveSafeExtractFilePath(baseDir, '../../../etc/passwd');
        expect(resolved).toBeDefined();
        expect(resolved?.fileName).toBe('passwd');
        expect(resolved?.filePath).toBe(path.resolve(baseDir, 'passwd'));
        expect(dataExtractService.resolveSafeExtractFilePath('', 'file.zip')).toBeUndefined();
    });

    it('downloads extract file for authenticated user and logs SECURITY_DATA_EXTRACT_DOWNLOADED', async () => {
        const tmpFile = path.join(os.tmpdir(), `cp_extract_test_${Date.now()}.json`);
        fs.writeFileSync(tmpFile, '{}', 'utf-8');
        try {
            mockedResolveSession.mockResolvedValue('00000000-0000-4000-8000-000000000001');
            const fileInfoSpy = jest.spyOn(dataExtractService, 'getExtractFileInfo').mockResolvedValue({
                extract_id: 7,
                fileName: path.basename(tmpFile),
                filePath: tmpFile
            });
            const req: any = {
                method: 'GET',
                originalUrl: '/api/extracts/7/download',
                params: { extract_id: '7' },
                session: { user_id: '00000000-0000-4000-8000-000000000001' }
            };
            const res = createMockRes();

            extractController.downloadDataExtract(req, res, jest.fn());
            await flushAsync();

            expect(res.download).toHaveBeenCalledWith(tmpFile, path.basename(tmpFile));
            expect(mockedLogAuditEvent).toHaveBeenCalledWith(
                expect.objectContaining({
                    eventType: AUDIT_EVENTS.SECURITY_DATA_EXTRACT_DOWNLOADED,
                    userId: '00000000-0000-4000-8000-000000000001',
                    details: { extract_id: 7 }
                })
            );
            fileInfoSpy.mockRestore();
        } finally {
            if (fs.existsSync(tmpFile)) {
                fs.unlinkSync(tmpFile);
            }
        }
    });

    it('rejects unauthenticated GET /api/users/me/export with 401', async () => {
        const req: any = { method: 'GET', session: {} };
        const res = createMockRes();

        userController.exportCurrentUserData(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(401);
        expect(mockedLogAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS })
        );
    });

    it('exports profile, edits, verifications, and account_activity as JSON attachment without secrets', async () => {
        const exportSpy = jest.spyOn(userService, 'exportUserData').mockResolvedValue({
            profile: {
                user_id: '00000000-0000-4000-8000-000000000001',
                username: 'test_user',
                email: 'test@example.org',
                registered: '2026-12-01T10:00:00.000Z',
                last_login_at: '2026-12-10T09:00:00.000Z',
                password_last_changed: '2026-12-01T10:00:00.000Z',
                has_api_key: true
            },
            edits: [
                {
                    log_id: 1,
                    log_timestamp: '2026-12-09T12:00:00.000Z',
                    lokalizacja_id_budynku: 10,
                    forward_patch: { typologia_ilosc_kondygnacji: 3 },
                    reverse_patch: { typologia_ilosc_kondygnacji: null }
                }
            ],
            verifications: [],
            account_activity: [
                {
                    event_timestamp: '2026-12-10T09:00:00.000Z',
                    event_type: 'AUTH_LOGIN_SUCCESS',
                    ip_address: '203.0.113.0',
                    user_agent: null
                }
            ]
        });

        const req: any = {
            method: 'GET',
            session: { user_id: '00000000-0000-4000-8000-000000000001' }
        };
        const res = createMockRes();

        userController.exportCurrentUserData(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(200);
        expect(res.headers['cache-control']).toContain('no-store');
        expect(res.headers['content-disposition']).toContain('attachment; filename="colouring-poland-moje-dane.json"');

        const parsed = JSON.parse(res.body);
        expect(parsed.exported_at).toBeDefined();
        expect(parsed.profile.username).toBe('test_user');
        expect(parsed.profile.pass).toBeUndefined();
        expect(parsed.profile.api_key).toBeUndefined();
        expect(parsed.edits).toHaveLength(1);
        expect(parsed.account_activity).toHaveLength(1);

        exportSpy.mockRestore();
    });
});
