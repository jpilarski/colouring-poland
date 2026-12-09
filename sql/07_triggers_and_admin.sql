-- ============================================================================
-- 07_triggers_and_admin.sql
-- Idempotent security triggers, administrative helper functions, and views
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TRIGGER 1: BEFORE UPDATE ON users (state consistency & anonymization)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_users_before_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF OLD.is_deleted AND NOT NEW.is_deleted THEN
        RAISE EXCEPTION 'Cannot restore an anonymized user account';
    END IF;

    IF NOT OLD.is_deleted AND NEW.is_deleted THEN
        NEW.email := NULL;
        NEW.pass := NULL;
        NEW.api_key := NULL;
        NEW.is_active := false;
        NEW.failed_login_attempts := 0;
        NEW.lockout_until := NULL;
        NEW.last_login_at := NULL;
        NEW.is_blocked := false;
        NEW.blocked_on := NULL;
        NEW.blocked_reason := NULL;
        NEW.deleted_on := COALESCE(NEW.deleted_on, now());

        IF NEW.username IS NULL OR NEW.username !~ '^deleted_[0-9a-f-]{13,36}$' THEN
            NEW.username := 'deleted_' || left(NEW.user_id::text, 13);
        END IF;

        RETURN NEW;
    END IF;

    IF NOT OLD.is_blocked AND NEW.is_blocked THEN
        NEW.blocked_on := COALESCE(NEW.blocked_on, now());
    ELSIF OLD.is_blocked AND NOT NEW.is_blocked THEN
        NEW.blocked_on := NULL;
        NEW.blocked_reason := NULL;
        NEW.failed_login_attempts := 0;
        NEW.lockout_until := NULL;
    END IF;

    IF NEW.pass IS DISTINCT FROM OLD.pass AND NEW.pass IS NOT NULL THEN
        NEW.password_last_changed := now();
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_before_update ON users;
CREATE TRIGGER trg_users_before_update
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_users_before_update();

-- ----------------------------------------------------------------------------
-- 2. TRIGGER 2: AFTER UPDATE ON users (session revocation & fallback audit)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_users_after_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_audit_handled boolean;
BEGIN
    IF (NOT OLD.is_blocked AND NEW.is_blocked)
       OR (NOT OLD.is_deleted AND NEW.is_deleted)
       OR (OLD.is_active AND NOT NEW.is_active) THEN
        DELETE FROM user_sessions
        WHERE sess->>'user_id' = NEW.user_id::text;

        DELETE FROM user_password_reset_tokens
        WHERE user_id = NEW.user_id;
    ELSIF NEW.pass IS DISTINCT FROM OLD.pass AND NOT NEW.is_deleted THEN
        DELETE FROM user_sessions
        WHERE sess->>'user_id' = NEW.user_id::text;

        DELETE FROM user_password_reset_tokens
        WHERE user_id = NEW.user_id AND NOT used;
    END IF;

    v_audit_handled := COALESCE(current_setting('app.audit_handled', true), 'false') = 'true';

    IF NOT v_audit_handled THEN
        IF NOT OLD.is_deleted AND NEW.is_deleted THEN
            INSERT INTO audit_logs (event_type, user_id, details)
            VALUES (
                'ADMIN_USER_DELETED',
                NEW.user_id,
                jsonb_build_object('source', 'db_trigger', 'db_user', current_user)
            );
        ELSE
            IF NOT OLD.is_blocked AND NEW.is_blocked THEN
                INSERT INTO audit_logs (event_type, user_id, details)
                VALUES (
                    'ADMIN_USER_BLOCKED',
                    NEW.user_id,
                    jsonb_build_object(
                        'source', 'db_trigger',
                        'db_user', current_user,
                        'reason', NEW.blocked_reason
                    )
                );
            ELSIF OLD.is_blocked AND NOT NEW.is_blocked THEN
                INSERT INTO audit_logs (event_type, user_id, details)
                VALUES (
                    'ADMIN_USER_UNBLOCKED',
                    NEW.user_id,
                    jsonb_build_object('source', 'db_trigger', 'db_user', current_user)
                );
            END IF;

            IF OLD.is_active AND NOT NEW.is_active THEN
                INSERT INTO audit_logs (event_type, user_id, details)
                VALUES (
                    'ADMIN_USER_DEACTIVATED',
                    NEW.user_id,
                    jsonb_build_object('source', 'db_trigger', 'db_user', current_user)
                );
            END IF;

            IF NEW.pass IS DISTINCT FROM OLD.pass AND NEW.pass IS NOT NULL THEN
                INSERT INTO audit_logs (event_type, user_id, details)
                VALUES (
                    'ADMIN_PASSWORD_CHANGED',
                    NEW.user_id,
                    jsonb_build_object('source', 'db_trigger', 'db_user', current_user)
                );
            END IF;
        END IF;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_users_after_update ON users;
CREATE TRIGGER trg_users_after_update
    AFTER UPDATE OF is_blocked, is_deleted, is_active, pass ON users
    FOR EACH ROW
    EXECUTE FUNCTION fn_users_after_update();

-- ----------------------------------------------------------------------------
-- 3. TRIGGER 3: APPEND-ONLY PROTECTION ON audit_logs AND logs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_prevent_append_only_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Table % is append-only; UPDATE operations are not permitted', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_append_only ON audit_logs;
CREATE TRIGGER trg_audit_logs_append_only
    BEFORE UPDATE ON audit_logs
    FOR EACH ROW
    EXECUTE FUNCTION fn_prevent_append_only_update();

DROP TRIGGER IF EXISTS trg_logs_append_only ON logs;
CREATE TRIGGER trg_logs_append_only
    BEFORE UPDATE ON logs
    FOR EACH ROW
    EXECUTE FUNCTION fn_prevent_append_only_update();

-- ----------------------------------------------------------------------------
-- 4. ADMINISTRATIVE HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION admin_block_user(
    target_user_id uuid,
    reason text DEFAULT 'admin_action'
)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
    v_updated integer;
BEGIN
    IF reason NOT IN (
        'inactivity_over_1_year',
        'spam_suspicion',
        'terms_violation',
        'security_incident',
        'admin_action'
    ) THEN
        RAISE EXCEPTION 'Unsupported blocked_reason code: %', reason;
    END IF;

    UPDATE users
    SET
        is_blocked = true,
        blocked_on = now(),
        blocked_reason = reason
    WHERE user_id = target_user_id
      AND NOT is_deleted
      AND NOT is_blocked;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION admin_unblock_user(target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
    v_updated integer;
BEGIN
    UPDATE users
    SET
        is_blocked = false,
        blocked_on = NULL,
        blocked_reason = NULL,
        failed_login_attempts = 0,
        lockout_until = NULL
    WHERE user_id = target_user_id
      AND NOT is_deleted
      AND is_blocked;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION admin_soft_delete_user(target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
AS $$
DECLARE
    v_updated integer;
BEGIN
    UPDATE users
    SET is_deleted = true
    WHERE user_id = target_user_id
      AND NOT is_deleted;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated > 0;
END;
$$;

CREATE OR REPLACE FUNCTION admin_block_inactive_users(
    inactive_interval interval DEFAULT interval '1 year'
)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_updated integer;
BEGIN
    UPDATE users
    SET
        is_blocked = true,
        blocked_on = now(),
        blocked_reason = 'inactivity_over_1_year'
    WHERE NOT is_deleted
      AND is_active
      AND NOT is_blocked
      AND COALESCE(last_login_at, registered) < now() - inactive_interval;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION admin_anonymize_old_users(
    inactive_interval interval DEFAULT interval '2 years'
)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_updated integer;
BEGIN
    UPDATE users
    SET is_deleted = true
    WHERE NOT is_deleted
      AND COALESCE(last_login_at, registered) < now() - inactive_interval;

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION admin_cleanup_expired_auth(
    token_retention interval DEFAULT interval '24 hours'
)
RETURNS TABLE(deleted_reset_tokens integer, deleted_registration_tokens integer)
LANGUAGE plpgsql
AS $$
DECLARE
    v_reset integer;
    v_reg integer;
BEGIN
    DELETE FROM user_password_reset_tokens
    WHERE used = true
       OR expires_on < now() - token_retention;
    GET DIAGNOSTICS v_reset = ROW_COUNT;

    DELETE FROM registration_tokens
    WHERE (used = true AND created_at < now() - token_retention)
       OR expires_on < now() - token_retention;
    GET DIAGNOSTICS v_reg = ROW_COUNT;

    RETURN QUERY SELECT v_reset, v_reg;
END;
$$;

CREATE OR REPLACE FUNCTION admin_purge_old_audit_logs(
    retention_interval interval DEFAULT interval '1 year'
)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_deleted integer;
BEGIN
    DELETE FROM audit_logs
    WHERE event_timestamp < now() - retention_interval;

    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$;

CREATE OR REPLACE FUNCTION admin_revert_building_log(
    target_log_id bigint,
    actor_user_id uuid
)
RETURNS bigint
LANGUAGE plpgsql
AS $$
DECLARE
    v_log record;
    v_new_log_id bigint;
    v_col text;
    v_val jsonb;
    v_col_type text;
BEGIN
    SELECT log_id, lokalizacja_id_budynku, forward_patch, reverse_patch
    INTO v_log
    FROM logs
    WHERE log_id = target_log_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Log entry % not found', target_log_id;
    END IF;

    IF v_log.lokalizacja_id_budynku IS NULL OR v_log.reverse_patch IS NULL THEN
        RAISE EXCEPTION 'Log entry % does not contain a reversible building patch', target_log_id;
    END IF;

    FOR v_col, v_val IN SELECT key, value FROM jsonb_each(v_log.reverse_patch)
    LOOP
        SELECT format_type(a.atttypid, a.atttypmod)
        INTO v_col_type
        FROM pg_attribute a
        WHERE a.attrelid = 'buildings'::regclass
          AND a.attname = v_col
          AND a.attnum > 0
          AND NOT a.attisdropped
          AND a.attname NOT IN ('lokalizacja_id_budynku', 'lokalizacja_id_geometrii', 'revision_id');

        IF v_col_type IS NULL THEN
            RAISE EXCEPTION 'Column % cannot be reverted on buildings', v_col;
        END IF;

        IF v_val = 'null'::jsonb THEN
            EXECUTE format(
                'UPDATE buildings SET %I = NULL WHERE lokalizacja_id_budynku = $1',
                v_col
            ) USING v_log.lokalizacja_id_budynku;
        ELSIF v_col_type LIKE '%[]' THEN
            EXECUTE format(
                'UPDATE buildings SET %I = (SELECT array_agg(elem)::%s FROM jsonb_array_elements_text($1) AS elem) WHERE lokalizacja_id_budynku = $2',
                v_col,
                v_col_type
            ) USING v_val, v_log.lokalizacja_id_budynku;
        ELSE
            EXECUTE format(
                'UPDATE buildings SET %I = ($1 #>> ''{}'')::%s WHERE lokalizacja_id_budynku = $2',
                v_col,
                v_col_type
            ) USING v_val, v_log.lokalizacja_id_budynku;
        END IF;
    END LOOP;

    INSERT INTO logs (forward_patch, reverse_patch, user_id, lokalizacja_id_budynku)
    VALUES (
        v_log.reverse_patch,
        v_log.forward_patch,
        actor_user_id,
        v_log.lokalizacja_id_budynku
    )
    RETURNING log_id INTO v_new_log_id;

    UPDATE buildings
    SET revision_id = v_new_log_id
    WHERE lokalizacja_id_budynku = v_log.lokalizacja_id_budynku;

    INSERT INTO audit_logs (event_type, user_id, details)
    VALUES (
        'ADMIN_BUILDING_LOG_REVERTED',
        actor_user_id,
        jsonb_build_object(
            'reverted_log_id', target_log_id,
            'new_log_id', v_new_log_id,
            'building_id', v_log.lokalizacja_id_budynku
        )
    );

    RETURN v_new_log_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. READ-ONLY ADMINISTRATIVE VIEWS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_admin_users_overview AS
SELECT
    user_id,
    username,
    email,
    registered,
    is_active,
    is_blocked,
    blocked_on,
    blocked_reason,
    is_deleted,
    deleted_on,
    failed_login_attempts,
    lockout_until,
    last_login_at,
    password_last_changed,
    (api_key IS NOT NULL) AS has_api_key
FROM users;

CREATE OR REPLACE VIEW v_admin_audit_logs_recent AS
SELECT
    audit_id,
    event_timestamp,
    event_type,
    user_id,
    ip_address,
    user_agent,
    details
FROM audit_logs
ORDER BY event_timestamp DESC, audit_id DESC
LIMIT 500;
