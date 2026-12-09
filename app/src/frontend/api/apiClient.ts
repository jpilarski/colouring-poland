export type JsonReviver = (name: string, value: any) => any;

export interface ApiOptions {
    jsonReviver?: JsonReviver;
    headers?: Record<string, string>;
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

function getCsrfTokenFromCookie(): string | undefined {
    if (typeof document === 'undefined' || !document.cookie) {
        return undefined;
    }
    const prefix = 'cp.csrf=';
    for (const part of document.cookie.split(';')) {
        const trimmed = part.trim();
        if (trimmed.startsWith(prefix)) {
            try {
                return decodeURIComponent(trimmed.slice(prefix.length));
            } catch {
                return trimmed.slice(prefix.length);
            }
        }
    }
    return undefined;
}

export async function apiRequest<T = any>(
    path: string,
    method: HttpMethod = 'GET',
    data?: object | null,
    options?: ApiOptions
): Promise<T> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options?.headers || {})
    };

    if (method !== 'GET') {
        const csrfToken = getCsrfTokenFromCookie();
        if (csrfToken && !headers['X-CSRF-Token'] && !headers['x-csrf-token']) {
            headers['X-CSRF-Token'] = csrfToken;
        }
    }

    const res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers,
        body: data == undefined ? null : JSON.stringify(data)
    });

    const text = await res.text();
    let result: any;

    try {
        const reviver = options?.jsonReviver;
        result = text ? JSON.parse(text, reviver) : {};
    } catch {
        result = text;
    }

    if (!res.ok) {
        if (typeof result === 'string') {
            result = { error: result || res.statusText || `HTTP ${res.status}` };
        } else if (typeof result === 'object' && result !== null && !result.error) {
            result.error = result.message || res.statusText || `HTTP ${res.status}`;
        }
    }

    return result as T;
}

export function apiGet<T = any>(path: string, options?: ApiOptions): Promise<T> {
    return apiRequest<T>(path, 'GET', null, options);
}

export function apiPost<T = any>(path: string, data?: object, options?: ApiOptions): Promise<T> {
    return apiRequest<T>(path, 'POST', data, options);
}

export function apiPut<T = any>(path: string, data?: object, options?: ApiOptions): Promise<T> {
    return apiRequest<T>(path, 'PUT', data, options);
}

export function apiDelete<T = any>(path: string, data?: object | null, options?: ApiOptions): Promise<T> {
    return apiRequest<T>(path, 'DELETE', data ?? null, options);
}
