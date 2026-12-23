const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../../model/User');
const Otp = require('../../model/Otp');
const { sendMail } = require('../../utils/mailer');
const { privateUser } = require('../../utils/helpers');
const { isValidEmail, validateName, validateUsername, validatePassword, validateBio } = require('../../utils/validator');
const { OTP_TTL_MINUTES, hash } = require('./common');

exports.sendOtp = async (req, res) => {
    try {
        const { email } = req.body;

        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'A valid email is required'
            });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: 'Email is already registered'
            });
        }

        const code = String(crypto.randomInt(100000, 1000000));

        // older codes for this email stop working as soon as a new one is issued
        await Otp.deleteMany({ email: email.toLowerCase() });
        await Otp.create({
            email: email.toLowerCase(),
            codeHash: hash(code),
            expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000)
        });

        await sendMail({
            to: email,
            subject: 'Your Discussify verification code',
            text: `Your verification code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`
        });

        return res.status(200).json({
            success: true,
            message: 'Verification code sent to your email'
        });
    } catch (error) {
        console.error('Unable to send verification code:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Unable to send verification code'
        });
    }
};


exports.signUp = async (req, res) => {
    try {
        const { name, username, email, password, otp, bio } = req.body;

        if (!name || !username || !email || !password || !otp) {
            return res.status(400).json({
                success: false,
                message: 'Name, username, email, password and otp are required.'
            });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email. Enter a valid emailId.'
            });
        }

        const fieldError = validateName(name) || validateUsername(username) ||
            validatePassword(password) || (bio !== undefined && validateBio(bio));
        if (fieldError) {
            return res.status(400).json({ success: false, message: fieldError });
        }

        const normalisedEmail = email.toLowerCase();
        const normalisedUsername = username.trim().toLowerCase();

        const latestOtp = await Otp.findOne({ email: normalisedEmail }).sort({ createdAt: -1 });
        if (
            !latestOtp ||
            latestOtp.used ||
            latestOtp.expiresAt < new Date() ||
            latestOtp.codeHash !== hash(String(otp))
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or expired verification code'
            });
        }

        const existingUser = await User.findOne({
            $or: [{ email: normalisedEmail }, { username: normalisedUsername }]
        });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: existingUser.email === normalisedEmail
                    ? 'Email is already registered.'
                    : 'Username is already taken.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const user = await User.create({
            name,
            username: normalisedUsername,
            email: normalisedEmail,
            password: hashedPassword,
            bio
        });

        // the code is single use, consumed only once the account exists
        latestOtp.used = true;
        await latestOtp.save();

        try {
            await sendMail({
                to: user.email,
                subject: 'Welcome to Discussify',
                text: `Hi ${user.name}, your Discussify account @${user.username} is ready. Jump in and join a community.`
            });
        } catch (error) {
            console.error('Unable to send welcome email:', error.message);
        }

        return res.status(201).json({
            success: true,
            message: 'User registered successfully',
            user: privateUser(user)
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Email or username is already registered'
            });
        }
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};
