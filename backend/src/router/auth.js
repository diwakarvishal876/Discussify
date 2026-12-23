const express = require('express');
const { isAuthenticated } = require('../middleware/auth');
const auth = require('../controller/auth');

const router = express.Router();

router.post('/send-otp', auth.sendOtp);
router.post('/signup', auth.signUp);
router.post('/login', auth.Login);
router.get('/auto-login', auth.autoLogin);
router.post('/logout', auth.logout);
router.post('/forgot-password', auth.forgotPassword);
router.post('/reset-password', auth.resetPassword);

router.get('/me', isAuthenticated, auth.fetchUser);
router.put('/me', isAuthenticated, auth.updateUser);
router.put('/me/picture', isAuthenticated, auth.updateProfilePicture);
router.delete('/me', isAuthenticated, auth.deleteUser);

module.exports = router;
