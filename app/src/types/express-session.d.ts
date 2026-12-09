import 'express-session';

declare module 'express-session' {
    interface SessionData {
        user_id?: string;
        created_at?: number;
    }
}

declare global {
    interface NodeModule {
        hot?: {
            accept(path?: string, callback?: () => void): void;
        };
    }
}
