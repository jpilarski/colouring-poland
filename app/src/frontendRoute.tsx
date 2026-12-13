import express from 'express';
import fs from 'fs';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import serialize from 'serialize-javascript';

import {
    getBuildingById,
    getLatestRevisionId,
    getUserVerifiedAttributes
} from './api/buildings/services/base';
import { setNoStoreHeaders } from './api/common/securityHeadersConfig';
import { NotFoundError } from './api/errors';
import { getUserById } from './api/users/services/userService';
import { App } from './frontend/app';
import { parseLangCookie } from './frontend/i18n';
import { parseBuildingURL } from './parse';
import asyncController from './api/common/asyncController';
import { ccConfig as config } from './config';
import { getOptionalWebAppOrigin, getPublicPasswordPolicy } from './api/config/runtimeConfig';

/** One record of the manifest written by 'vite build' */
interface ManifestChunk {
    file: string;
    css?: string[];
    imports?: string[];
}

/**
 * Collect stylesheets of a chunk and of every chunk it imports statically.
 * Vite injects CSS of dynamically imported chunks at runtime, but CSS of
 * statically imported chunks must be linked from the HTML.
 * See https://vite.dev/guide/backend-integration
 */
function collectChunks(
    manifest: Record<string, ManifestChunk>,
    key: string,
    seen: Set<string>,
    css: Set<string>,
    preloads: Set<string>
): void {
    if (seen.has(key)) {
        return;
    }
    seen.add(key);
    const chunk = manifest[key];
    for (const file of chunk.css ?? []) {
        css.add(file);
    }
    for (const imported of chunk.imports ?? []) {
        preloads.add(manifest[imported].file);
        collectChunks(manifest, imported, seen, css, preloads);
    }
}

/**
 * Script and stylesheet tags for the browser bundle
 * - production: hashed file names from the manifest written by 'vite build'
 * - development: the source entry point, served by the Vite dev server (see dev-server.mjs)
 */
function getAssetTags(): string {
    if (import.meta.env.DEV) {
        return '<script type="module" src="/src/client.tsx"></script>';
    }
    // path relative to the app directory, the working directory of the server
    const manifest: Record<string, ManifestChunk> =
        JSON.parse(fs.readFileSync('build/client/.vite/manifest.json', 'utf8'));
    const entryKey = 'src/client.tsx';
    const css = new Set<string>();
    const preloads = new Set<string>();
    collectChunks(manifest, entryKey, new Set<string>(), css, preloads);
    return [
        ...Array.from(css, file => `<link rel="stylesheet" href="/${file}">`),
        `<script type="module" src="/${manifest[entryKey].file}"></script>`,
        ...Array.from(preloads, file => `<link rel="modulepreload" href="/${file}">`)
    ].join('\n');
}
const assetTags = getAssetTags();

const frontendRoute = asyncController(async (req: express.Request, res: express.Response) => {
    const context: any = {}; // TODO: remove any
    const data: any = {}; // TODO: remove any
    context.status = 200;
    const lang = parseLangCookie(req.headers.cookie);

    const userId = req.session.user_id;
    if (userId) {
        setNoStoreHeaders(res);
    }
    const buildingId = parseBuildingURL(req.url);
    const isBuilding = (typeof (buildingId) !== 'undefined');
    const isValidBuildingId = isBuilding && !isNaN(buildingId);
    if (isBuilding && !isValidBuildingId) {
        context.status = 404;
    }

    try {
        let [user, building, userVerified, latestRevisionId] = await Promise.all([
            userId ? getUserById(userId) : undefined,
            isValidBuildingId ? getBuildingById(
                buildingId,
                { userDataOptions: userId ? { userId, userAttributes: true } : null }
            ).catch(err => {
                if (err instanceof NotFoundError) {
                    return undefined;
                }
                throw err;
            }) : undefined,
            (isValidBuildingId && userId) ? getUserVerifiedAttributes(buildingId, userId) : {},
            getLatestRevisionId()
        ]);

        if (isBuilding && typeof (building) === 'undefined') {
            context.status = 404;
        }
        data.user = user;
        data.building = building;
        data.user_verified = userVerified;
        data.latestRevisionId = latestRevisionId;
        data.passwordPolicy = getPublicPasswordPolicy();
        data.lang = lang;
        await renderHTML(context, data, req, res);
    } catch (error: any) {
        console.error(
            'Error in frontendRoute:',
            error?.name || 'Error',
            error?.code || 'UNKNOWN',
            error?.message || 'Unexpected error'
        );
        data.user = undefined;
        data.building = undefined;
        data.user_verified = {};
        data.latestRevisionId = 0;
        data.passwordPolicy = getPublicPasswordPolicy();
        data.lang = lang;
        context.status = 500;
        await renderHTML(context, data, req, res);
    }
});

async function renderHTML(context, data, req, res) {
    const markup = renderToString(
        <StaticRouter context={context} location={req.url}>
            <App
                user={data.user}
                authPreloaded={true}
                building={data.building}
                revisionId={data.latestRevisionId}
                user_verified={data.user_verified}
                passwordPolicy={data.passwordPolicy}
                initialLang={data.lang}
            />
        </StaticRouter>
    );

    if (context.url) {
        res.redirect(context.url);
    } else {
        const siteOrigin = getOptionalWebAppOrigin();
        const ogUrlTag = siteOrigin
            ? `<meta property="og:url"                content="${siteOrigin}" />`
            : '';
        const ogImageTag = siteOrigin
            ? `<meta property="og:image"              content="${siteOrigin}/icon-192x192.png" />`
            : '';

        if (req.path === '/complete-signup.html' || req.path === '/password-reset.html') {
            res.setHeader('Referrer-Policy', 'no-referrer');
            res.setHeader('Cache-Control', 'no-store');
        }
        let html = `<!doctype html>
    <html lang="${data.lang || 'pl'}">
    <head>
        <meta http-equiv="X-UA-Compatible" content="IE=edge" />
        <meta charset="utf-8" />

        ${ogUrlTag}
        <meta property="og:type"               content="website" />
        <meta property="og:title"              content="Colouring ${config.cityName}" />
        <meta property="og:description"        content="Colouring ${config.cityName} to otwarta platforma badawcza gromadząca dane przestrzenne o budynkach w Polsce." />
        <meta property="og:locale"             content="${data.lang === 'en' ? 'en_GB' : 'pl_PL'}" />
        ${ogImageTag}

        <link rel="manifest" href="site.webmanifest">

        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black">
        <meta name="apple-mobile-web-app-title" content="Colouring ${config.cityName}">
        <link rel="apple-touch-icon" href="icon-192x192.png">

        <meta name="mobile-web-app-capable" content="yes">
        <link rel="icon" type="image/x-icon" href="/favicon.ico">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
        <link rel="icon" sizes="192x192" href="/icon-192x192.png">

        <title>Colouring ${config.cityName}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
        <style>
          @font-face {
            font-family: 'glacial_cl';
            src: url('/fonts/glacialindifference-regular-webfont.woff2') format('woff2'),
            url('/fonts/glacialindifference-regular-webfont.woff') format('woff');
            font-weight: normal;
            font-style: normal;
          }
        </style>
        ${assetTags}
    </head>
    <body>
        <div id="root">${markup}</div>
        <script id="preloaded-state" type="application/json">${serialize(data, { isJSON: true })}</script>
    </body>
</html>`;
        // in development, Vite adds its client and React Refresh scripts
        if (res.locals.transformHtml) {
            html = await res.locals.transformHtml(html);
        }
        res.status(context.status).send(html);
    }
}

export default frontendRoute;
