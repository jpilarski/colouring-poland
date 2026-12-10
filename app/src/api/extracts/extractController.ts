import express from 'express';
import fs from 'fs';

import { AUDIT_EVENTS } from '../common/auditEvents';
import { logAuditEvent } from '../common/auditLogger';
import { parsePositiveIntParam, processParam } from '../common/parameters';
import { setNoStoreHeaders } from '../common/securityHeadersConfig';
import asyncController from '../common/asyncController';
import { resolveActiveSessionUserId } from '../buildings/controllers/sessionAuthHelper';
import * as dataExtractService from './dataExtractService';

function getRequestPath(req: express.Request): string {
    const raw = req.originalUrl || req.path || '';
    return raw.split('?')[0];
}

const getAllDataExtracts = asyncController(async function (req: express.Request, res: express.Response) {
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

    const dataExtracts = await dataExtractService.listDataExtracts();
    res.send({ extracts: dataExtracts });
});

const getDataExtract = asyncController(async function (req: express.Request, res: express.Response) {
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

    const extractId = processParam(req.params, 'extract_id', parsePositiveIntParam, true);

    const extract = await dataExtractService.getDataExtractById(extractId);
    if (!extract) {
        return res.status(404).send({ error: 'Data extract not found' });
    }
    res.send({ extract: extract });
});

const downloadDataExtract = asyncController(async function (req: express.Request, res: express.Response) {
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

    const extractId = processParam(req.params, 'extract_id', parsePositiveIntParam, true);
    const fileInfo = await dataExtractService.getExtractFileInfo(extractId);
    if (!fileInfo) {
        return res.status(404).send({ error: 'Data extract not found' });
    }

    try {
        await fs.promises.access(fileInfo.filePath, fs.constants.R_OK);
    } catch {
        return res.status(404).send({ error: 'Data extract file not found' });
    }

    void logAuditEvent({
        eventType: AUDIT_EVENTS.SECURITY_DATA_EXTRACT_DOWNLOADED,
        userId,
        req,
        details: { extract_id: extractId }
    });

    res.download(fileInfo.filePath, fileInfo.fileName);
});

export default {
    getAllDataExtracts,
    getDataExtract,
    downloadDataExtract
};
