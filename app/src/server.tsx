/**
 * Server-side Express application
 * - API methods
 * - entry-point to shared React App
 *
 */
import pgConnect from 'connect-pg-simple';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';

import apiServer from './api/api';
import { csrfCookieMiddleware } from './api/common/csrfProtection';
import {
    createHelmetOptions,
    permissionsPolicyMiddleware
} from './api/common/securityHeadersConfig';
import {
    createSessionOptions,
    enforceAbsoluteSessionTimeout,
    SESSION_PRUNE_INTERVAL_SECONDS
} from './api/common/sessionConfig';
import db from './db';
import frontendRoute from './frontendRoute';
import tileserver from './tiles/tileserver';

// create server
const server = express();
const isProduction = server.get('env') === 'production';

// disable header & apply security headers (Helmet + CSP + Permissions-Policy)
server.disable('x-powered-by');
server.use(helmet(createHelmetOptions(isProduction)));
server.use(permissionsPolicyMiddleware);

// serve static files (paths relative to the app directory, the working directory of the server)
server.use(express.static('public'));
if (import.meta.env.PROD) {
    // browser bundle built by 'vite build'; in development the Vite dev server serves it
    server.use('/assets', express.static('build/client/assets'));
}

// serve map tiles BEFORE session middleware to avoid touching user_sessions on tile bursts
server.use('/tiles', tileserver);

// handle user sessions
if (isProduction) {
    // trust first proxy
    server.set('trust proxy', 1);
}
const pgSession = pgConnect(session);
const sessionStore = new pgSession({
    pgPromise: db,
    tableName: 'user_sessions',
    pruneSessionInterval: SESSION_PRUNE_INTERVAL_SECONDS
});
const sess: session.SessionOptions = createSessionOptions(sessionStore, isProduction);
server.use(session(sess));
server.use(enforceAbsoluteSessionTimeout(isProduction));

// issue CSRF double-submit cookie for browser sessions
server.use(csrfCookieMiddleware(isProduction));

server.use('/api', apiServer);
server.use(frontendRoute);

export default server;
