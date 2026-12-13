import React, { createContext, useContext } from 'react';

export interface PublicPasswordPolicy {
    minLength: number;
    maxLength: number;
    minDigits: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireSpecial: boolean;
}

export const DEFAULT_PASSWORD_POLICY: PublicPasswordPolicy = {
    minLength: 12,
    maxLength: 128,
    minDigits: 2,
    requireUppercase: true,
    requireLowercase: true,
    requireSpecial: true
};

const PasswordPolicyContext = createContext<PublicPasswordPolicy>(DEFAULT_PASSWORD_POLICY);

export const PasswordPolicyProvider: React.FC<{ policy?: PublicPasswordPolicy; children?: React.ReactNode }> = ({ policy, children }) => (
    <PasswordPolicyContext.Provider value={policy ?? DEFAULT_PASSWORD_POLICY}>
        {children}
    </PasswordPolicyContext.Provider>
);

export function usePasswordPolicy(): PublicPasswordPolicy {
    return useContext(PasswordPolicyContext);
}

function getRuntimePasswordPolicy(): PublicPasswordPolicy {
    if (typeof window !== 'undefined' && (window as any).__PRELOADED_STATE__?.passwordPolicy) {
        return (window as any).__PRELOADED_STATE__.passwordPolicy;
    }
    return DEFAULT_PASSWORD_POLICY;
}

export interface PasswordRule {
    label: string;
    valid: boolean;
}

export function getPasswordRules(
    password: string,
    policy: PublicPasswordPolicy = getRuntimePasswordPolicy()
): PasswordRule[] {
    const p = password || '';
    const rules: PasswordRule[] = [
        {
            label: `At least ${policy.minLength} characters (min. ${policy.minLength} znaków)`,
            valid: p.length >= policy.minLength && p.length <= policy.maxLength
        }
    ];
    if (policy.requireUppercase) {
        rules.push({
            label: 'At least one uppercase letter (wielka litera: A-Z)',
            valid: /[A-Z]/.test(p)
        });
    }
    if (policy.requireLowercase) {
        rules.push({
            label: 'At least one lowercase letter (mała litera: a-z)',
            valid: /[a-z]/.test(p)
        });
    }
    if (policy.minDigits > 0) {
        const digitCount = (p.match(/[0-9]/g) || []).length;
        const digitLabel = policy.minDigits === 1
            ? 'At least one number (cyfra: 0-9)'
            : `At least ${policy.minDigits} numbers (min. ${policy.minDigits} cyfry: 0-9)`;
        rules.push({
            label: digitLabel,
            valid: digitCount >= policy.minDigits
        });
    }
    if (policy.requireSpecial) {
        rules.push({
            label: 'At least one special character (znak specjalny: !@#$%^&*...)',
            valid: /[^A-Za-z0-9\s]/.test(p)
        });
    }
    return rules;
}

export function isPasswordValid(
    password: string,
    policy: PublicPasswordPolicy = getRuntimePasswordPolicy()
): boolean {
    return getPasswordRules(password, policy).every(r => r.valid);
}

interface PasswordChecklistProps {
    password: string;
    policy?: PublicPasswordPolicy;
}

export const PasswordChecklist: React.FC<PasswordChecklistProps> = ({ password, policy }) => {
    const contextPolicy = usePasswordPolicy();
    const rules = getPasswordRules(password, policy ?? contextPolicy);

    return (
        <div className="password-requirements my-2 p-2 border rounded bg-light" style={{ fontSize: '0.85rem' }}>
            <div className="fw-bold mb-1" style={{ fontWeight: 600 }}>Password requirements / Wymagania dotyczące hasła:</div>
            <ul className="list-unstyled mb-0" style={{ paddingLeft: '0.5rem', marginBottom: 0 }}>
                {rules.map((rule, idx) => (
                    <li key={idx} style={{ color: rule.valid ? '#198754' : '#6c757d', fontWeight: rule.valid ? 500 : 400 }}>
                        <span style={{ display: 'inline-block', width: '1.2rem', fontWeight: 'bold' }}>
                            {rule.valid ? '✓' : '○'}
                        </span>
                        {rule.label}
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default PasswordChecklist;
