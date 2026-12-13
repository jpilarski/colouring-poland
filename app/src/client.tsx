import React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './frontend/app';

function readPreloadedState(): any {
    const el = document.getElementById('preloaded-state');
    if (el && el.textContent) {
        try {
            return JSON.parse(el.textContent);
        } catch {
            return {};
        }
    }
    return (window as any).__PRELOADED_STATE__ || {};
}

const data = readPreloadedState();
(window as any).__PRELOADED_STATE__ = data;

hydrateRoot(
    document.getElementById('root'),
    <BrowserRouter>
        <App
            user={data.user}
            authPreloaded={true}
            building={data.building}
            user_verified={data.user_verified}
            revisionId={data.latestRevisionId}
            passwordPolicy={data.passwordPolicy}
            initialLang={data.lang}
        />
    </BrowserRouter>
);
