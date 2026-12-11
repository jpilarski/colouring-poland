/**
 * Load server and listen
 *
 */
import http from 'http';

import { getServerHost, getServerPort } from './api/config/runtimeConfig';
import db from './db';
import app from './server';

// server.tsx enables trust proxy and secure session/CSRF cookies only when Express sees
// NODE_ENV=production, and hides error stack traces only then. Refuse to start a
// production build without NODE_ENV=production unless explicitly opted in for local HTTP testing.
if (
    !module.hot &&
    process.env.NODE_ENV === 'production' &&
    app.get('env') !== 'production' &&
    process.env.ALLOW_NON_PROD_BUILD !== 'true'
) {
    console.error(
        'build/server.js is a production build: run it with NODE_ENV=production ' +
        '(e.g. npm run start:prod), or set ALLOW_NON_PROD_BUILD=true for local HTTP testing'
    );
    process.exit(1);
}

const server = http.createServer(app);

let currentApp = app;
const port = getServerPort();
const host = getServerHost();

server.listen(port, host, () => {
    console.log(`🚀  started on ${host}:${port}`);
}).on('error', error => {
    console.error('Server listen error:', error?.message || error);
});

let shuttingDown = false;
function gracefulShutdown(signal: string): void {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);

    const forceTimer = setTimeout(() => {
        console.error('Graceful shutdown timed out, forcing exit.');
        process.exit(1);
    }, 10000);
    forceTimer.unref();

    server.close(async () => {
        try {
            await db.$pool.end();
        } catch (err: any) {
            console.error('Error closing DB pool:', err?.message || err);
        } finally {
            clearTimeout(forceTimer);
            process.exit(0);
        }
    });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason: any) => {
    console.error('Unhandled Promise Rejection:', reason?.message || reason);
});

process.on('uncaughtException', (err: Error) => {
    console.error('Uncaught Exception:', err?.message || err);
    gracefulShutdown('uncaughtException');
});

if (module.hot) {
    console.log('✅  Server-side HMR Enabled!');

    module.hot.accept('./server', () => {
        console.log('🔁  HMR Reloading ./server...');
        server.removeListener('request', currentApp);
        const newApp = require('./server').default;
        server.on('request', newApp);
        currentApp = newApp;
    });
}
