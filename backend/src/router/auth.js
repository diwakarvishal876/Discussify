const express = require('express');
const { isAuthenticated } = require('../middleware/auth');
const registration = require('../controller/auth/registration');
const session = require('../controller/auth/session');
const password = require('../controller/auth/password');
const profile = require('../controller/auth/profile');

const router = express.Router();

router.post('/send-otp', registration.sendOtp);
router.post('/signup', registration.signUp);
router.post('/login', session.Login);
router.get('/auto-login', session.autoLogin);
router.post('/logout', session.logout);
router.post('/forgot-password', password.forgotPassword);
router.post('/reset-password', password.resetPassword);

router.get('/me', isAuthenticated, profile.fetchUser);
router.put('/me', isAuthenticated, profile.updateUser);
router.put('/me/picture', isAuthenticated, profile.updateProfilePicture);
router.delete('/me', isAuthenticated, profile.deleteUser);

module.exports = router;
