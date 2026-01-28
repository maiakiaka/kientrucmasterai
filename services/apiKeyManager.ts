// API Key Manager - Handles multiple Gemini API keys with rotation
// Keys are stored in localStorage and rotated when one fails

const STORAGE_KEY = 'gemini_api_keys';
const FAILED_KEYS_KEY = 'gemini_failed_keys';

export interface ApiKeyStatus {
    key: string;
    maskedKey: string;
    isFailed: boolean;
    isActive: boolean;
}

// Get all stored API keys
export const getApiKeys = (): string[] => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch (e) {
        console.error('Failed to load API keys from localStorage', e);
    }
    return [];
};

// Save API keys to localStorage
export const saveApiKeys = (keys: string[]): void => {
    try {
        // Filter out empty keys and trim whitespace
        const cleanKeys = keys.map(k => k.trim()).filter(k => k.length > 0);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanKeys));
    } catch (e) {
        console.error('Failed to save API keys to localStorage', e);
    }
};

// Get failed keys
const getFailedKeys = (): Set<string> => {
    try {
        const stored = localStorage.getItem(FAILED_KEYS_KEY);
        if (stored) {
            return new Set(JSON.parse(stored));
        }
    } catch (e) {
        console.error('Failed to load failed keys from localStorage', e);
    }
    return new Set();
};

// Save failed keys
const saveFailedKeys = (failedKeys: Set<string>): void => {
    try {
        localStorage.setItem(FAILED_KEYS_KEY, JSON.stringify([...failedKeys]));
    } catch (e) {
        console.error('Failed to save failed keys to localStorage', e);
    }
};

// Get the currently active (first non-failed) API key
export const getActiveKey = (): string | null => {
    const keys = getApiKeys();
    const failedKeys = getFailedKeys();

    for (const key of keys) {
        if (!failedKeys.has(key)) {
            return key;
        }
    }

    // If all keys are failed, reset and try the first one
    if (keys.length > 0) {
        resetFailedKeys();
        return keys[0];
    }

    return null;
};

// Mark a key as failed and move to the next one
export const markKeyAsFailed = (key: string): void => {
    const failedKeys = getFailedKeys();
    failedKeys.add(key);
    saveFailedKeys(failedKeys);
};

// Reset all failed keys
export const resetFailedKeys = (): void => {
    localStorage.removeItem(FAILED_KEYS_KEY);
};

// Clear all stored API keys
export const clearAllKeys = (): void => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(FAILED_KEYS_KEY);
};

// Get status of all keys for UI display
export const getApiKeyStatuses = (): ApiKeyStatus[] => {
    const keys = getApiKeys();
    const failedKeys = getFailedKeys();
    let activeFound = false;

    return keys.map(key => {
        const isFailed = failedKeys.has(key);
        const isActive = !isFailed && !activeFound;
        if (isActive) activeFound = true;

        return {
            key,
            maskedKey: maskApiKey(key),
            isFailed,
            isActive,
        };
    });
};

// Mask an API key for display (show only last 4 characters)
export const maskApiKey = (key: string): string => {
    if (key.length <= 4) return '••••';
    return '••••••••' + key.slice(-4);
};

// Check if user has configured any API keys
export const hasUserApiKeys = (): boolean => {
    return getApiKeys().length > 0;
};
