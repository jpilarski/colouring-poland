import express from 'express';
import net from 'net';

import { AuditLogConfig, AuditLogIpMode, getAuditLogConfig } from '../config/runtimeConfig';
import { insertAuditLog } from '../dataAccess/auditLog';
import { AuditEventType } from './auditEvents';

const MAX_USER_AGENT_LENGTH = 512;

const FORBIDDEN_DETAIL_KEY_PATTERNS = [
    'password',
    'pass',
    'token',
    'secret',
    'api_key',
    'apikey',
    'cookie',
    'session',
    'username',
    'login',
    'authorization'
];

export interface LogAuditEventInput {
    eventType: AuditEventType;
    userId?: string | null;
    req?: express.Request;
    ipAddress?: string;
    userAgent?: string;
    details?: Record<string, unknown>;
}

function expandIpv6Groups(ip: string): string[] | null {
    const normalized = ip.toLowerCase();
    const parts = normalized.split('::');
    if (parts.length > 2) {
        return null;
    }

    const left = parts[0] ? parts[0].split(':') : [];
    const right = parts.length === 2 && parts[1] ? parts[1].split(':') : [];

    // Handle embedded IPv4 suffix if present (e.g. ::ffff:192.0.2.128)
    if (right.length > 0 && right[right.length - 1].includes('.')) {
        return null;
    }

    const missing = 8 - (left.length + right.length);
    if (missing < 0 || (parts.length === 1 && missing !== 0)) {
        return null;
    }

    const zeros = new Array<string>(missing).fill('0');
    return [...left, ...zeros, ...right].map(group => parseInt(group || '0', 16).toString(16));
}

export function maskIpAddress(rawIp: string | undefined, mode: AuditLogIpMode): string | null {
    if (mode === 'off' || typeof rawIp !== 'string') {
        return null;
    }

    let ip = rawIp.trim();
    if (!ip) {
        return null;
    }

    // Strip zone index if present (e.g. fe80::1%eth0)
    const zoneIndex = ip.indexOf('%');
    if (zoneIndex !== -1) {
        ip = ip.slice(0, zoneIndex);
    }

    // Normalize IPv4-mapped IPv6 addresses (::ffff:192.168.1.42)
    if (ip.toLowerCase().startsWith('::ffff:')) {
        const mappedV4 = ip.slice(7);
        if (net.isIPv4(mappedV4)) {
            ip = mappedV4;
        }
    }

    const version = net.isIP(ip);
    if (version === 0) {
        return null;
    }

    if (mode === 'full') {
        return ip;
    }

    if (version === 4) {
        const octets = ip.split('.');
        return `${octets[0]}.${octets[1]}.${octets[2]}.0`;
    }

    const groups = expandIpv6Groups(ip);
    if (!groups || groups.length !== 8) {
        return null;
    }
    return `${groups[0]}:${groups[1]}:${groups[2]}::`;
}

export function shouldLogAuditEvent(eventType: AuditEventType, config: AuditLogConfig): boolean {
    if (!config.enabled) {
        return false;
    }
    if (config.excludeEvents.includes('*') || config.excludeEvents.includes(eventType)) {
        return false;
    }
    if (config.includeEvents.length === 0 || config.includeEvents.includes('*')) {
        return true;
    }
    return config.includeEvents.includes(eventType);
}

function isForbiddenDetailKey(key: string): boolean {
    const normalized = key.toLowerCase();
    if (normalized === 'email_domain') {
        return false;
    }
    if (normalized.includes('email')) {
        return true;
    }
    return FORBIDDEN_DETAIL_KEY_PATTERNS.some(pattern => normalized.includes(pattern));
}

export function sanitizeAuditDetails(details?: Record<string, unknown>): Record<string, unknown> | null {
    if (!details || typeof details !== 'object' || Array.isArray(details)) {
        return null;
    }

    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(details)) {
        if (value === undefined || isForbiddenDetailKey(key)) {
            continue;
        }
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
            const nested = sanitizeAuditDetails(value as Record<string, unknown>);
            if (nested !== null) {
                sanitized[key] = nested;
            }
            continue;
        }
        sanitized[key] = value;
    }

    return Object.keys(sanitized).length > 0 ? sanitized : null;
}

export function extractClientIp(req?: express.Request): string | undefined {
    if (!req) {
        return undefined;
    }
    if (typeof req.ip === 'string' && req.ip.trim().length > 0) {
        return req.ip;
    }
    const remote = req.socket?.remoteAddress;
    return typeof remote === 'string' && remote.trim().length > 0 ? remote : undefined;
}

export function extractUserAgent(req?: express.Request, explicitUa?: string, enabled: boolean = false): string | null {
    if (!enabled) {
        return null;
    }
    const raw = explicitUa ?? (typeof req?.headers?.['user-agent'] === 'string' ? req.headers['user-agent'] : undefined);
    if (!raw) {
        return null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }
    return trimmed.slice(0, MAX_USER_AGENT_LENGTH);
}

export async function logAuditEvent(input: LogAuditEventInput): Promise<void> {
    try {
        const config = getAuditLogConfig();
        if (!shouldLogAuditEvent(input.eventType, config)) {
            return;
        }

        const rawIp = input.ipAddress ?? extractClientIp(input.req);
        const ipAddress = maskIpAddress(rawIp, config.ipMode);
        const userAgent = extractUserAgent(input.req, input.userAgent, config.logUserAgent);
        const details = sanitizeAuditDetails(input.details);

        await insertAuditLog({
            eventType: input.eventType,
            userId: input.userId ?? null,
            ipAddress,
            userAgent,
            details
        });
    } catch (error: any) {
        console.error(
            'Audit log write failed:',
            error?.code || 'UNKNOWN',
            error?.message || 'Unexpected error'
        );
    }
}
