const test = require('node:test');
const assert = require('node:assert/strict');
const {
    isValidEmail,
    validateName,
    validateUsername,
    validatePassword,
    validateBio,
    validateTheme
} = require('../src/utils/validator');

test('email validation rejects malformed and non-string input', () => {
    assert.equal(isValidEmail('alex@example.com'), true);
    assert.equal(isValidEmail('alex@example'), false);
    assert.equal(isValidEmail({ email: 'alex@example.com' }), false);
});

test('name, username and password reject invalid input before database work', () => {
    assert.equal(validateName('   '), 'Name is required');
    assert.equal(validateUsername('ab'), 'Username must be at least 3 characters');
    assert.equal(validateUsername('bad-name'), 'Username can only contain letters, numbers and underscores');
    assert.equal(validateUsername('Alex_123'), null);
    assert.equal(validatePassword(123), 'Password is required');
    assert.equal(validatePassword('secret'), null);
});

test('optional profile fields respect schema limits', () => {
    assert.equal(validateBio('x'.repeat(201)), 'Bio cannot exceed 200 characters');
    assert.equal(validateBio('x'.repeat(200)), null);
    assert.equal(validateTheme('dark'), null);
    assert.equal(validateTheme('blue'), 'Theme must be light or dark');
});
