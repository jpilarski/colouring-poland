import React from 'react';

const RESERVED_USERNAMES = ['admin', 'administrator', 'root', 'system', 'moderator', 'support'];

export interface UsernameRule {
    id: string;
    label: string;
    met: boolean;
}

export function isReservedUsernameClient(username: string): boolean {
    const lower = username.toLowerCase();
    return RESERVED_USERNAMES.includes(lower) || lower.startsWith('deleted_');
}

export function getUsernameRules(username: string): UsernameRule[] {
    return [
        {
            id: 'length',
            label: 'Od 4 do 30 znaków',
            met: username.length >= 4 && username.length <= 30
        },
        {
            id: 'charset',
            label: 'Tylko litery, cyfry i podkreślenie (a-z, A-Z, 0-9, _)',
            met: username.length > 0 && /^\w+$/.test(username)
        },
        {
            id: 'reserved',
            label: 'Nazwa nie jest zastrzeżona (np. admin, root, system, deleted_*)',
            met: username.length > 0 && !isReservedUsernameClient(username)
        }
    ];
}

export function isUsernameValid(username: string): boolean {
    return getUsernameRules(username).every(r => r.met);
}

interface UsernameChecklistProps {
    username: string;
}

export const UsernameChecklist: React.FC<UsernameChecklistProps> = ({ username }) => {
    const rules = getUsernameRules(username);

    return (
        <div className="mt-2 mb-3">
            <small className="form-text text-muted mb-1">
                Dla ochrony prywatności użyj pseudonimu (nie podawaj imienia ani nazwiska).
            </small>
            <ul className="list-unstyled small mb-0" aria-live="polite">
                {rules.map(rule => (
                    <li
                        key={rule.id}
                        style={{
                            color: username.length === 0 ? '#6c757d' : rule.met ? '#198754' : '#dc3545',
                            marginBottom: '2px'
                        }}
                    >
                        <span aria-hidden="true" style={{ marginRight: '6px', fontWeight: 'bold' }}>
                            {username.length === 0 ? '○' : rule.met ? '✓' : '✗'}
                        </span>
                        {rule.label}
                    </li>
                ))}
            </ul>
        </div>
    );
};
