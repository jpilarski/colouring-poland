/**
 * Development server: the Express app from src/server.tsx with Vite in middleware mode
 * - browser code is served by Vite, with hot module reloading
 * - server code is loaded through Vite on each request, so changes apply without a restart
 */
import express from 'express';
// Load app/.env into process.env for local development (Node >= 20.12; shell vars take precedence)
try {
    process.loadEnvFile('.env');
} catch (err) {
    if (err?.code !== 'ENOENT') {
        throw err;
    }
}
import { createServer } from 'vite';

const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
});

const app = express();
app.use(vite.middlewares);
app.use(async (req, res, next) => {
    try {
        // used by src/frontendRoute.tsx to add Vite's client and React Refresh scripts
        res.locals.transformHtml = (html) => vite.transformIndexHtml(req.originalUrl, html);
        const { default: server } = await vite.ssrLoadModule('/src/server.tsx');
        server(req, res, next);
    } catch (error) {
        vite.ssrFixStacktrace(error);
        next(error);
    }
});

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';
app.listen(port, host, () => {
    console.log(`🚀  started (development) on ${host}:${port}`);
}).on('error', error => {
    console.error('Dev server listen error:', error?.message || error);
});
