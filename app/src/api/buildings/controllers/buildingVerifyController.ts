import express from 'express';

import { ApiUserError, ConflictError, InvalidOperationError, NotFoundError, UserError } from '../../errors';
import { AUDIT_EVENTS } from '../../common/auditEvents';
import { logAuditEvent } from '../../common/auditLogger';
import { parsePositiveIntParam, processParam } from '../../common/parameters';
import { setNoStoreHeaders } from '../../common/securityHeadersConfig';
import asyncController from '../../common/asyncController';
import * as buildingService from '../services/base';
import { resolveActiveSessionUserId } from './sessionAuthHelper';

function getRequestPath(req: express.Request): string {
    const raw = req.originalUrl || req.path || '';
    return raw.split('?')[0];
}

// GET building attributes (and values) as verified by user
const getUserVerifiedAttributes = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    const userId = await resolveActiveSessionUserId(req, res);
    if (!userId) {
        void logAuditEvent({
            eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS,
            req,
            details: { method: req.method, path: getRequestPath(req) }
        });
        return res.status(401).send({ error: 'Not logged in' });
    }

    const buildingId = processParam(req.params, 'lokalizacja_id_budynku', parsePositiveIntParam, true);

    try {
        const verifiedAttributes = await buildingService.getUserVerifiedAttributes(buildingId, userId);
        res.send(verifiedAttributes);
    } catch (error) {
        if (error instanceof NotFoundError || error instanceof ConflictError || error instanceof InvalidOperationError) {
            throw error;
        }
        if (error instanceof UserError) {
            throw new ApiUserError(error.message, error);
        }
        throw error;
    }
});

// POST update to verify building attribute
const verifyBuildingAttributes = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    const userId = await resolveActiveSessionUserId(req, res);
    if (!userId) {
        void logAuditEvent({
            eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS,
            req,
            details: { method: req.method, path: getRequestPath(req) }
        });
        return res.status(401).send({ error: 'Must be logged in' });
    }

    const buildingId = processParam(req.params, 'lokalizacja_id_budynku', parsePositiveIntParam, true);
    const verifiedAttributes = req.body;

    try {
        const success = await buildingService.verifyBuildingAttributes(buildingId, userId, verifiedAttributes);
        res.send(success);
    } catch (error) {
        if (error instanceof NotFoundError || error instanceof ConflictError || error instanceof InvalidOperationError) {
            throw error;
        }
        if (error instanceof UserError) {
            throw new ApiUserError(error.message, error);
        }
        throw error;
    }
});

export default {
    getUserVerifiedAttributes,
    verifyBuildingAttributes
};
