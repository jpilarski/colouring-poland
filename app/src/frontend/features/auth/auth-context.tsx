import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { authApi } from '../../api';
import type { UserLoginData, UserSignupData } from '../../api';
import { User } from '../../models/user';

export type { UserLoginData, UserSignupData };

interface AuthContextState {
    isAuthenticated: boolean;
    isLoading: boolean;
    user: User | undefined;
    userError: string | undefined;
    login: (data: UserLoginData, cb?: (err) => void) => void;
    logout: (cb?: (err) => void) => void;
    logoutAll: (cb?: (err) => void) => void;
    signup: (
        data: UserSignupData,
        cb?: (err) => void,
        onPendingActivation?: (msg: string) => void
    ) => void;
    generateApiKey: (cb?: (err) => void) => Promise<string | undefined>;
    revokeApiKey: (cb?: (err) => void) => Promise<boolean>;
    deleteAccount: (password: string, cb?: (err) => void, onSuccess?: () => void) => void;
}

const stub = (): never => {
    throw new Error('AuthProvider not set up');
};

export const AuthContext = createContext<AuthContextState>({
    isAuthenticated: false,
    isLoading: false,
    user: undefined,
    userError: undefined,
    login: stub,
    logout: stub,
    logoutAll: stub,
    signup: stub,
    generateApiKey: stub,
    revokeApiKey: stub,
    deleteAccount: stub,
});

const noop = () => { };

interface AuthProviderProps {
    children?: React.ReactNode;
    preloadedUser?: User;
    authPreloaded?: boolean;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({
    children,
    preloadedUser,
    authPreloaded = false
}) => {
    const [isAuthenticated, setIsAuthenticated] = useState(preloadedUser != undefined);
    const [user, setUser] = useState<User | undefined>(preloadedUser);
    const [userError, setUserError] = useState<string | undefined>(undefined);
    const [isLoading, setIsLoading] = useState(false);


    const login = useCallback(async (data: UserLoginData, cb: (err) => void = noop) => {
        if (isAuthenticated) {
            return;
        }

        setIsLoading(true);

        try {
            const res = await authApi.login(data);

            if (res.error) {
                setIsLoading(false);
                cb(res.error);
            } else {
                setIsAuthenticated(true);
            }
        } catch (err: any) {
            setIsLoading(false);
            cb(err?.data?.error || 'Error logging in.');
        }
    }, [isAuthenticated]);

    const logout = useCallback(async (cb: (err) => void = noop) => {
        if (!isAuthenticated) {
            return;
        }

        setIsLoading(true);

        try {
            const res = await authApi.logout();

            if (res.error) {
                setIsLoading(false);
                cb(res.error);
            } else {
                setIsAuthenticated(false);
            }
        } catch (err: any) {
            setIsLoading(false);
            cb(err?.data?.error || 'Error logging out');
        }

    }, [isAuthenticated]);

    const logoutAll = useCallback(async (cb: (err) => void = noop) => {
        if (!isAuthenticated) {
            return;
        }
        setIsLoading(true);
        try {
            const res = await authApi.logoutAll();
            if (res.error) {
                setIsLoading(false);
                cb(res.error);
            } else {
                setIsAuthenticated(false);
            }
        } catch (err: any) {
            setIsLoading(false);
            cb(err?.data?.error || 'Error logging out from all devices');
        }
    }, [isAuthenticated]);

    const signup = useCallback(async (
        data: UserSignupData,
        cb: (err) => void = noop,
        onPendingActivation: (msg: string) => void = noop
    ) => {
        if (isAuthenticated) {
            return;
        }

        setIsLoading(true);

        try {
            const res = await authApi.requestRegistrationEmail(data);

            if (res.error) {
                setIsLoading(false);
                cb(res.error);
            } else {
                setIsLoading(false);
                onPendingActivation(
                    res.message ||
                    'Jeśli podany adres e-mail może zostać użyty do rejestracji, wysłaliśmy na niego wiadomość z dalszymi instrukcjami.'
                );
            }
        } catch (err: any) {
            setIsLoading(false);
            cb(err?.data?.error || 'Error signing up.');
        }
    }, [isAuthenticated]);

    async function updateUserData(): Promise<void> {
        setUserError(undefined);
        setIsLoading(true);

        try {
            const userData = await authApi.getMe();
            if (userData.error) {
                setUserError(userData.error);
            } else {
                setUser(userData);
                setIsAuthenticated(true);
            }
        } catch (err: any) {
            setUserError(err?.data?.error || 'Error loading user info.');
        }

        setIsLoading(false);
    }

    const generateApiKey = useCallback(async (cb: (err) => void = noop): Promise<string | undefined> => {
        try {
            const res = await authApi.generateApiKey();
            if (res.error) {
                cb(res.error);
                return undefined;
            } else {
                updateUserData();
                return res.api_key;
            }
        } catch (err: any) {
            cb(err?.data?.error || 'Error getting API key.');
            return undefined;
        }
    }, []);

    const revokeApiKey = useCallback(async (cb: (err) => void = noop): Promise<boolean> => {
        try {
            const res = await authApi.revokeApiKey();
            if (res.error) {
                cb(res.error);
                return false;
            }
            updateUserData();
            return true;
        } catch (err: any) {
            cb(err?.data?.error || 'Error revoking API key.');
            return false;
        }
    }, []);

    const deleteAccount = useCallback(async (password: string, cb: (err: any) => void = noop, onSuccess?: () => void) => {
        try {
            const data = await authApi.deleteAccount(password);
            if (data.error) {
                cb(data.error);
            } else if (onSuccess) {
                onSuccess();
            } else {
                setIsAuthenticated(false);
            }
        } catch (err: any) {
            cb(err?.data?.error || 'Error deleting account.');
        }
    }, []);

    useEffect(() => {
        if (isAuthenticated) {
            updateUserData();
        } else {
            setUser(undefined);
            setIsLoading(false);
        }
    }, [isAuthenticated]);

    // update user data initially only when auth state was not preloaded by SSR
    useEffect(() => {
        if (!authPreloaded && user == undefined) {
            updateUserData();
        }
    }, []);

    return (
        <AuthContext.Provider value={{
            isAuthenticated,
            isLoading,
            user,
            userError,
            login,
            logout,
            logoutAll,
            signup,
            generateApiKey,
            revokeApiKey,
            deleteAccount,
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextState => {
    return useContext(AuthContext);
};
