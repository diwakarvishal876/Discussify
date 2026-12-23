// configuration option code for auth cookie

const isProduction = () => process.env.NODE_ENV === 'production';

const AUTH_COOKIE_MAX_AGE = 10 * 60 * 60 * 1000;

const authCookieOptions = () => ({
    httpOnly: true,
    secure: isProduction(),
    sameSite: isProduction() ? 'None' : 'Lax',
    maxAge: AUTH_COOKIE_MAX_AGE,
    path: '/'
});

// clearCookie only matches when the flags match the ones the cookie was set with
const clearCookieOptions = () => {
    const { maxAge, ...options } = authCookieOptions();
    return options;
};

module.exports = { isProduction, authCookieOptions, clearCookieOptions, AUTH_COOKIE_MAX_AGE };
