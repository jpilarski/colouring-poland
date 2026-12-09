import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';
import { User } from '../models/user';

export interface UserLoginPayload {
    username: string;
    password: string;
}

export interface RegistrationEmailPayload {
    email: string;
    confirmEmail: string;
}

export interface CompleteRegistrationPayload {
    token: string;
    username: string;
    password: string;
    acceptedTerms: boolean;
}

export type UserLoginData = UserLoginPayload;
export type UserSignupPayload = RegistrationEmailPayload;
export type UserSignupData = RegistrationEmailPayload;

export interface AuthApiResponse {
    success?: boolean;
    valid?: boolean;
    requires_activation?: boolean;
    message?: string;
    error?: string;
    [key: string]: any;
}

export interface PasswordResetResponse {
    success?: boolean;
    error?: string;
}

export const authApi = {
    login: (payload: UserLoginPayload): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/login', payload),

    logout: (): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/logout'),

    logoutAll: (): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/users/me/logout-all'),

    requestRegistrationEmail: (payload: RegistrationEmailPayload): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/users/register-email', {
            email: payload.email,
            confirm_email: payload.confirmEmail
        }),

    verifyRegistrationToken: (token: string): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/users/verify-registration-token', { token }),

    completeRegistration: (payload: CompleteRegistrationPayload): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/users/complete-registration', {
            token: payload.token,
            username: payload.username,
            password: payload.password,
            accepted_terms: payload.acceptedTerms
        }),

    getMe: (): Promise<User & { error?: string }> =>
        apiGet<User & { error?: string }>('/api/users/me'),

    generateApiKey: (): Promise<AuthApiResponse> =>
        apiPost<AuthApiResponse>('/api/key'),

    revokeApiKey: (): Promise<AuthApiResponse> =>
        apiDelete<AuthApiResponse>('/api/users/me/api-key'),

    changePassword: (payload: { currentPassword: string; newPassword: string }): Promise<AuthApiResponse> =>
        apiPut<AuthApiResponse>('/api/users/me/password', {
            current_password: payload.currentPassword,
            new_password: payload.newPassword
        }),

    deleteAccount: (password: string): Promise<AuthApiResponse> =>
        apiDelete<AuthApiResponse>('/api/users/me', { password }),

    requestPasswordReset: (email: string): Promise<PasswordResetResponse> =>
        apiPut<PasswordResetResponse>('/api/users/password', { email }),

    resetPassword: (payload: { token: string; password: string }): Promise<PasswordResetResponse> =>
        apiPut<PasswordResetResponse>('/api/users/password', payload)
};
