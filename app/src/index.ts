/**
 * Load server and listen
 *
 */
import http from 'http';

import app from './server';
import { getServerHost, getServerPort } from './api/config/runtimeConfig';

const server = http.createServer(app);

let currentApp = app;
const port = getServerPort();
const host = getServerHost();

server.listen(port, host, () => {
    console.log(`🚀  started on ${host}:${port}`);
}).on('error', error => {
    console.log(error);
});

if (module.hot) {
    console.log('✅  Server-side HMR Enabled!');

    module.hot.accept('./server', () => {
        console.log('🔁  HMR Reloading x`./server`...');
        server.removeListener('request', currentApp);
        const newApp = require('./server').default;
        server.on('request', newApp);
        currentApp = newApp;
    });
}
