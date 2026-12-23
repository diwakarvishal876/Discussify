// Shared rules for user input. Validators return an error message or null.
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const USERNAME_REGEX = /^[a-z0-9_]+$/;

const isValidEmail = (value) =>
    typeof value === 'string' && EMAIL_REGEX.test(value);

const validateName = (value) => {
    if (typeof value !== 'string' || !value.trim()) return 'Name is required';
    return null;
};

const validateUsername = (value) => {
    if (typeof value !== 'string' || !value.trim()) return 'Username is required';
    const username = value.trim().toLowerCase();
    if (username.length < 3) return 'Username must be at least 3 characters';
    if (username.length > 30) return 'Username cannot exceed 30 characters';
    if (!USERNAME_REGEX.test(username)) return 'Username can only contain letters, numbers and underscores';
    return null;
};

const validatePassword = (value) => {
    if (typeof value !== 'string' || !value) return 'Password is required';
    return null;
};

const validateBio = (value) => {
    if (typeof value !== 'string') return 'Bio must be a string';
    if (value.trim().length > 200) return 'Bio cannot exceed 200 characters';
    return null;
};

const validateTheme = (value) =>
    value === 'light' || value === 'dark' ? null : 'Theme must be light or dark';

module.exports = {
    EMAIL_REGEX,
    USERNAME_REGEX,
    isValidEmail,
    validateName,
    validateUsername,
    validatePassword,
    validateBio,
    validateTheme
};
