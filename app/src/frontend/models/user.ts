interface User {
    username?: string;
    email?: string;
    registered?: Date | string;
    has_api_key?: boolean;
    last_login_at?: string | null;
    password_last_changed?: string | null;
    password_expires_at?: string | null;
    error?: string;
}

export {
    User
};
