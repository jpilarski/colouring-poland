import express from 'express';

import {
    createSessionCookieClearOptions,
    isProductionEnvironment,
    SESSION_COOKIE_NAME
} from '../../common/sessionConfig';
import * as userService from '../../users/services/userService';

export async function resolveActiveSessionUserId(
    req: express.Request,
    res: express.Response
): Promise<string | undefined> {
    const sessionUserId = req.session?.user_id;
    if (!sessionUserId) {
        return undefined;
    }

    const active = await userService.isActiveSessionUser(sessionUserId);
    if (active) {
        return sessionUserId;
    }

    if (req.session && typeof req.session.destroy === 'function') {
        await userService.logout(req.session).catch(err => {
            console.error(
                'Error clearing blocked/inactive session:',
                err?.code || 'UNKNOWN',
                err?.message || 'Unexpected error'
            );
        });
    } else if (req.session) {
        req.session.user_id = undefined;
    }

    if (typeof res.clearCookie === 'function') {
        res.clearCookie(
            SESSION_COOKIE_NAME,
            createSessionCookieClearOptions(isProductionEnvironment(req.app?.get('env')))
        );
    }

    return undefined;
}
