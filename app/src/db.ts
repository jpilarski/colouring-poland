import pg from 'pg-promise';
import { getPgPoolConfig } from './api/config/runtimeConfig';

const pgp = pg();
const poolConfig = getPgPoolConfig();

const db = pgp({
    host: process.env.PGHOST,
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    port: process.env.PGPORT == undefined || process.env.PGPORT.trim() === ''
        ? undefined
        : parseInt(process.env.PGPORT, 10),
    max: poolConfig.max,
    idleTimeoutMillis: poolConfig.idleTimeoutMillis,
    connectionTimeoutMillis: poolConfig.connectionTimeoutMillis,
    query_timeout: poolConfig.statementTimeoutMs
});

export default db;
