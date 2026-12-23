const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../../model/User');
const { sendMail } = require('../../utils/mailer');
const { isValidEmail, validatePassword } = require('../../utils/validator');
const { RESET_TTL_MINUTES, hash } = require('./common');

exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'A valid email is required'
            });
        }

        const user = await User.findOne({ email: email.toLowerCase() });

        // the same response either way so the endpoint cannot be used to probe for accounts
        if (user && !user.isDeleted) {
            const token = crypto.randomBytes(32).toString('hex');
            user.resetTokenHash = hash(token);
            user.resetTokenExpiry = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);
            await user.save();

            const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${token}&email=${encodeURIComponent(user.email)}`;
            try {
                await sendMail({
                    to: user.email,
                    subject: 'Reset your Discussify password',
                    text: `Use this link to reset your password within ${RESET_TTL_MINUTES} minutes: ${link}`
                });
            } catch (error) {
                // Keep the response identical for registered and unknown addresses.
                console.error('Unable to send password reset email:', error.message);
            }
        }

        return res.status(200).json({
            success: true,
            message: 'If that email is registered, the reset request has been processed'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to start password reset',
            error: error.message
        });
    }
};


exports.resetPassword = async (req, res) => {
    try {
        const { email, token, password } = req.body;

        if (!email || !token || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email, token and new password are required'
            });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({ success: false, message: 'A valid email is required' });
        }

        const passwordError = validatePassword(password);
        if (passwordError) {
            return res.status(400).json({ success: false, message: passwordError });
        }

        const user = await User.findOne({ email: email.toLowerCase() }).select('+resetTokenHash +resetTokenExpiry');

        if (
            !user ||
            user.isDeleted ||
            !user.resetTokenHash ||
            user.resetTokenHash !== hash(token) ||
            !user.resetTokenExpiry ||
            user.resetTokenExpiry < new Date()
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired reset token'
            });
        }

        user.password = await bcrypt.hash(password, 10);
        user.resetTokenHash = null;
        user.resetTokenExpiry = null;
        await user.save();

        return res.status(200).json({
            success: true,
            message: 'Password reset successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to reset password',
            error: error.message
        });
    }
};
