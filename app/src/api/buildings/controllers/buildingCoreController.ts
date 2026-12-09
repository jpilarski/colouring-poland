import express from 'express';

import { parseBooleanExact } from '../../../helpers';
import {
    ApiUserError,
    ConflictError,
    InvalidFieldError,
    InvalidOperationError,
    NotFoundError,
    UserError
} from '../../errors';
import { AUDIT_EVENTS } from '../../common/auditEvents';
import { logAuditEvent } from '../../common/auditLogger';
import { parsePositiveIntParam, processParam } from '../../common/parameters';
import { setNoStoreHeaders } from '../../common/securityHeadersConfig';
import asyncController from '../../common/asyncController';
import * as buildingService from '../services/base';
import * as userService from '../../users/services/userService';
import { resolveActiveSessionUserId } from './sessionAuthHelper';

function getRequestPath(req: express.Request): string {
    const raw = req.originalUrl || req.path || '';
    return raw.split('?')[0];
}

// GET individual building
const getBuildingById = asyncController(async (req: express.Request, res: express.Response) => {
    const buildingId = processParam(req.params, 'lokalizacja_id_budynku', parsePositiveIntParam, true);

    const returnUserAttributes = parseBooleanExact(String(req.query.user_attributes));

    let userDataOptions: buildingService.BuildingMetadataOptions['userDataOptions'] = undefined;
    if (returnUserAttributes) {
        setNoStoreHeaders(res);
        let userId: string | undefined;
        let apiKeyAttempted = false;
        try {
            userId = await resolveActiveSessionUserId(req, res);
            if (!userId) {
                const apiKeyHeader = typeof req.headers?.['x-api-key'] === 'string' ? req.headers['x-api-key'] : undefined;
                if (apiKeyHeader) {
                    apiKeyAttempted = true;
                    userId = await userService.authAPIUser(apiKeyHeader);
                }
            }
        } catch (error: any) {
            console.error('Error authenticating API key:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
        }

        if (!userId) {
            if (apiKeyAttempted) {
                void logAuditEvent({
                    eventType: AUDIT_EVENTS.AUTH_API_KEY_FAILED,
                    req,
                    details: { method: req.method, path: getRequestPath(req) }
                });
            } else {
                void logAuditEvent({
                    eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS,
                    req,
                    details: { method: req.method, path: getRequestPath(req) }
                });
            }
            return res.status(401).send({ error: 'Must be logged in' });
        }
        userDataOptions = { userId: userId, userAttributes: true };
    }

    const result = await buildingService.getBuildingById(buildingId, { userDataOptions });
    res.send(result);
});

// POST building attribute updates
const updateBuildingById = asyncController(async (req: express.Request, res: express.Response) => {
    setNoStoreHeaders(res);
    let userId: string | undefined;
    let apiKeyAttempted = false;

    try {
        userId = await resolveActiveSessionUserId(req, res);
        if (!userId) {
            const apiKeyHeader = typeof req.headers?.['x-api-key'] === 'string' ? req.headers['x-api-key'] : undefined;
            if (apiKeyHeader) {
                apiKeyAttempted = true;
                userId = await userService.authAPIUser(apiKeyHeader);
            }
        }
    } catch (error: any) {
        console.error('Error authenticating API key:', error?.code || 'UNKNOWN', error?.message || 'Unexpected error');
    }

    if (!userId) {
        if (apiKeyAttempted) {
            void logAuditEvent({
                eventType: AUDIT_EVENTS.AUTH_API_KEY_FAILED,
                req,
                details: { method: req.method, path: getRequestPath(req) }
            });
        } else {
            void logAuditEvent({
                eventType: AUDIT_EVENTS.SECURITY_UNAUTHORIZED_ACCESS,
                req,
                details: { method: req.method, path: getRequestPath(req) }
            });
        }
        return res.status(401).send({ error: 'Must be logged in' });
    }

    const buildingId = processParam(req.params, 'lokalizacja_id_budynku', parsePositiveIntParam, true);

    const {
        attributes = null,
        user_attributes: userAttributes = null
    } = req.body || {};

    try {
        const resultUpdate = await buildingService.editBuilding(buildingId, userId, { attributes, userAttributes });

        res.send({
            attributes: resultUpdate.attributes,
            user_attributes: resultUpdate.userAttributes,
            revision_id: resultUpdate.revisionId
        });
    } catch (error) {
        if (error instanceof InvalidFieldError) {
            void logAuditEvent({
                eventType: AUDIT_EVENTS.SECURITY_FORBIDDEN_FIELD_EDIT,
                userId,
                req,
                details: {
                    building_id: buildingId,
                    rejected_fields: [error.fieldName]
                }
            });
        }
        if (error instanceof NotFoundError || error instanceof ConflictError || error instanceof InvalidOperationError) {
            throw error;
        }
        if (error instanceof UserError) {
            throw new ApiUserError(error.message, error);
        }
        throw error;
    }
});

// GET building user attributes
const getBuildingUserAttributesById = asyncController(async (req: express.Request, res: express.Response) => {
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

    const userAttributes = await buildingService.getBuildingUserAttributesById(buildingId, userId);
    res.send(userAttributes);
});

// GET building edit history
const getBuildingEditHistoryById = asyncController(async (req: express.Request, res: express.Response) => {
    const buildingId = processParam(req.params, 'lokalizacja_id_budynku', parsePositiveIntParam, true);

    const editHistory = await buildingService.getBuildingEditHistory(buildingId);
    res.send({ history: editHistory });
});

// GET latest revision id of any building
const getLatestRevisionId = asyncController(async (req: express.Request, res: express.Response) => {
    const revisionId = await buildingService.getLatestRevisionId();
    res.send({ latestRevisionId: revisionId });
});

export default {
    getBuildingById,
    updateBuildingById,
    getBuildingUserAttributesById,
    getBuildingEditHistoryById,
    getLatestRevisionId
};
