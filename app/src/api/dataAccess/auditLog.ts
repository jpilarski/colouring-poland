import db from '../../db';
import { AuditEventType } from '../common/auditEvents';

export interface AuditLogInsertParams {
    eventType: AuditEventType;
    userId?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
    details?: Record<string, unknown> | null;
}

export async function insertAuditLog(params: AuditLogInsertParams): Promise<void> {
    const serializedDetails = params.details ? JSON.stringify(params.details) : null;
    await db.none(
        `INSERT INTO audit_logs (
            event_type,
            user_id,
            ip_address,
            user_agent,
            details
        )
        VALUES ($1, $2::uuid, $3::inet, $4, $5::jsonb)`,
        [
            params.eventType,
            params.userId ?? null,
            params.ipAddress ?? null,
            params.userAgent ?? null,
            serializedDetails
        ]
    );
}
