import db from '../../../db';
import {
    clearUserAPIKey,
    isUserActiveAndNotBlocked,
    selectUserById,
    selectUserIdByAPIKey,
    softDeleteUserById,
    updateUserAPIKey,
    updateUserPassword
} from '../../dataAccess/user';
import { logAuditEvent } from '../../common/auditLogger';
import { AUDIT_EVENTS } from '../../common/auditEvents';
import { InvalidFieldError } from '../../errors';
import buildingCoreController from '../../buildings/controllers/buildingCoreController';
import buildingVerifyController from '../../buildings/controllers/buildingVerifyController';
import * as buildingService from '../../buildings/services/base';
import * as userService from '../services/userService';

jest.mock('../../../db', () => ({
    __esModule: true,
    default: {
        result: jest.fn(),
        tx: jest.fn(),
        none: jest.fn(),
        one: jest.fn(),
        oneOrNone: jest.fn(),
        $config: {
            pgp: {
                txMode: {
                    TransactionMode: jest.fn(),
                    isolationLevel: { serializable: 3 }
                }
            }
        }
    }
}));

jest.mock('../../common/auditLogger', () => ({
    logAuditEvent: jest.fn().mockResolvedValue(undefined)
}));

jest.mock('../../buildings/services/base', () => ({
    editBuilding: jest.fn(),
    getBuildingById: jest.fn(),
    getBuildingUserAttributesById: jest.fn(),
    getBuildingEditHistory: jest.fn(),
    getLatestRevisionId: jest.fn(),
    getUserVerifiedAttributes: jest.fn(),
    verifyBuildingAttributes: jest.fn()
}));

const mockedDb = db as unknown as {
    oneOrNone: jest.Mock;
    tx: jest.Mock;
};
const mockedLogAuditEvent = logAuditEvent as jest.Mock;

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

describe('Blocked User Guards & Audit Integration', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('enforces AND NOT is_blocked and AND is_active in user dataAccess queries', async () => {
        mockedDb.oneOrNone.mockResolvedValue(null);

        await selectUserIdByAPIKey('a'.repeat(64));
        expect(mockedDb.oneOrNone.mock.calls[0][0]).toContain('AND NOT is_blocked');
        expect(mockedDb.oneOrNone.mock.calls[0][0]).toContain('AND is_active');

        await selectUserById('00000000-0000-4000-8000-000000000001');
        expect(mockedDb.oneOrNone.mock.calls[1][0]).toContain('AND NOT is_blocked');
        expect(mockedDb.oneOrNone.mock.calls[1][0]).toContain('AND is_active');

        await updateUserAPIKey('00000000-0000-4000-8000-000000000001', 'b'.repeat(64));
        expect(mockedDb.oneOrNone.mock.calls[2][0]).toContain('AND NOT is_blocked');
        expect(mockedDb.oneOrNone.mock.calls[2][0]).toContain('AND is_active');

        await clearUserAPIKey('00000000-0000-4000-8000-000000000001');
        expect(mockedDb.oneOrNone.mock.calls[3][0]).toContain('AND NOT is_blocked');
        expect(mockedDb.oneOrNone.mock.calls[3][0]).toContain('AND is_active');

        await isUserActiveAndNotBlocked('00000000-0000-4000-8000-000000000001');
        expect(mockedDb.oneOrNone.mock.calls[4][0]).toContain('AND NOT is_blocked');
        expect(mockedDb.oneOrNone.mock.calls[4][0]).toContain('AND is_active');
    });

    it('sets transaction-local app.audit_handled in softDeleteUserById and updateUserPassword', async () => {
        const txTask = {
            oneOrNone: jest.fn().mockResolvedValue({ user_id: '00000000-0000-4000-8000-000000000001', pass: 'hash' }),
            result: jest.fn().mockResolvedValue({ rowCount: 1 }),
            none: jest.fn().mockResolvedValue(undefined)
        };
        mockedDb.tx.mockImplementation(async (cb: (t: any) => Promise<any>) => cb(txTask));

        await softDeleteUserById('00000000-0000-4000-8000-000000000001');
        expect(txTask.none).toHaveBeenCalledWith(expect.stringContaining("set_config('app.audit_handled', 'true', true)"));

        txTask.none.mockClear();
        await updateUserPassword('00000000-0000-4000-8000-000000000001', 'ExamplePass2026!', 5);
        expect(txTask.none).toHaveBeenCalledWith(expect.stringContaining("set_config('app.audit_handled', 'true', true)"));
    });

    it('rejects blocked session in buildingCoreController.updateBuildingById and clears session', async () => {
        const activeSpy = jest.spyOn(userService, 'isActiveSessionUser').mockResolvedValue(false);
        const logoutSpy = jest.spyOn(userService, 'logout').mockResolvedValue(undefined);
        const req: any = {
            method: 'POST',
            originalUrl: '/api/buildings/10.json',
            params: { lokalizacja_id_budynku: '10' },
            headers: {},
            session: { user_id: '00000000-0000-4000-8000-000000000001', destroy: jest.fn() },
            body: { attributes: {} }
        };
        const res = createMockRes();

        buildingCoreController.updateBuildingById(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(401);
        expect(logoutSpy).toHaveBeenCalled();
        expect(res.clearCookie).toHaveBeenCalled();
        expect(mockedLogAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS })
        );

        activeSpy.mockRestore();
        logoutSpy.mockRestore();
    });

    it('logs AUTH_API_KEY_FAILED when X-API-Key is invalid or belongs to a blocked user', async () => {
        const apiKeySpy = jest.spyOn(userService, 'authAPIUser').mockResolvedValue(undefined);
        const req: any = {
            method: 'POST',
            originalUrl: '/api/buildings/10.json',
            params: { lokalizacja_id_budynku: '10' },
            headers: { 'x-api-key': 'cp_invalid_key' },
            session: {},
            body: { attributes: {} }
        };
        const res = createMockRes();

        buildingCoreController.updateBuildingById(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(401);
        expect(mockedLogAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ eventType: AUDIT_EVENTS.AUTH_API_KEY_FAILED })
        );
        apiKeySpy.mockRestore();
    });

    it('logs SECURITY_FORBIDDEN_FIELD_EDIT when editing read-only building field', async () => {
        const activeSpy = jest.spyOn(userService, 'isActiveSessionUser').mockResolvedValue(true);
        (buildingService.editBuilding as jest.Mock).mockRejectedValueOnce(
            new InvalidFieldError('Field is not editable', 'lokalizacja_ulica')
        );
        const next = jest.fn();
        const req: any = {
            method: 'POST',
            originalUrl: '/api/buildings/10.json',
            params: { lokalizacja_id_budynku: '10' },
            headers: {},
            session: { user_id: '00000000-0000-4000-8000-000000000001' },
            body: { attributes: { lokalizacja_ulica: 'Test' } }
        };
        const res = createMockRes();

        buildingCoreController.updateBuildingById(req, res, next);
        await flushAsync();

        expect(mockedLogAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                eventType: AUDIT_EVENTS.SECURITY_FORBIDDEN_FIELD_EDIT,
                userId: '00000000-0000-4000-8000-000000000001',
                details: { building_id: 10, rejected_fields: ['lokalizacja_ulica'] }
            })
        );
        expect(next).toHaveBeenCalled();

        activeSpy.mockRestore();
    });

    it('rejects blocked session in buildingVerifyController.verifyBuildingAttributes', async () => {
        const activeSpy = jest.spyOn(userService, 'isActiveSessionUser').mockResolvedValue(false);
        const logoutSpy = jest.spyOn(userService, 'logout').mockResolvedValue(undefined);
        const req: any = {
            method: 'POST',
            originalUrl: '/api/buildings/10/verify.json',
            params: { lokalizacja_id_budynku: '10' },
            headers: {},
            session: { user_id: '00000000-0000-4000-8000-000000000001', destroy: jest.fn() },
            body: {}
        };
        const res = createMockRes();

        buildingVerifyController.verifyBuildingAttributes(req, res, jest.fn());
        await flushAsync();

        expect(res.statusCode).toBe(401);
        expect(logoutSpy).toHaveBeenCalled();
        expect(mockedLogAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS })
        );

        activeSpy.mockRestore();
        logoutSpy.mockRestore();
    });
});
