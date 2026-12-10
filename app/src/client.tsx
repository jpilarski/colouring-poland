declare const module: any;
import React from 'react';
import { hydrate } from 'react-dom';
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

hydrate(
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
    </BrowserRouter>,
    document.getElementById('root')
);

if (module.hot) {
    module.hot.accept();
}
