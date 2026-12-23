const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../model/User');
const Otp = require('../model/Otp');
const Media = require('../model/Media');
const Community = require('../model/Community');
const Invitation = require('../model/Invitation');
const Notification = require('../model/Notification');
const { sendMail } = require('../utils/mailer');
const { saveUpload, deleteUpload } = require('../utils/fileStorage');
const { privateUser } = require('../utils/helpers');
const {
    isValidEmail,
    validateName,
    validateUsername,
    validatePassword,
    validateBio,
    validateTheme
} = require('../utils/validator');
const { authCookieOptions, clearCookieOptions } = require('../config/cookie');

const OTP_TTL_MINUTES = 10;
const RESET_TTL_MINUTES = 30;

const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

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
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to send verification code',
            error: error.message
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

        await sendMail({
            to: user.email,
            subject: 'Welcome to Discussify',
            text: `Hi ${user.name}, your Discussify account @${user.username} is ready. Jump in and join a community.`
        });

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

exports.Login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }

        if (!isValidEmail(email)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email. Enter a valid emailId.'
            });
        }

        const passwordError = validatePassword(password);
        if (passwordError) {
            return res.status(400).json({ success: false, message: passwordError });
        }

        const currentUser = await User.findOne({ email: email.toLowerCase() }).select('+password');

        if (!currentUser || currentUser.isDeleted) {
            return res.status(404).json({
                success: false,
                message: 'User not found. Please register.'
            });
        }

        const passwordMatches = await bcrypt.compare(password, currentUser.password);
        if (!passwordMatches) {
            return res.status(401).json({
                success: false,
                message: 'Wrong Password'
            });
        }

        const token = jwt.sign({ id: currentUser._id }, process.env.JWT_SECRET, { expiresIn: '10h' });

        return res.cookie('token', token, authCookieOptions()).status(200).json({
            success: true,
            message: 'User logged in successfully.',
            user: privateUser(currentUser)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to login',
            error: error.message
        });
    }
};

exports.autoLogin = async (req, res) => {
    try {
        const token = req.cookies?.token;
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Token Not Found'
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);

        if (!user || user.isDeleted) {
            return res.status(401).json({
                success: false,
                message: 'User Not Found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'User is logged in successfully',
            user: privateUser(user)
        });
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid Token'
        });
    }
};

exports.logout = async (req, res) => {
    try {
        res.clearCookie('token', clearCookieOptions());
        return res.status(200).json({
            success: true,
            message: 'Logout successful'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to logout'
        });
    }
};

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
            await sendMail({
                to: user.email,
                subject: 'Reset your Discussify password',
                text: `Use this link to reset your password within ${RESET_TTL_MINUTES} minutes: ${link}`
            });
        }

        return res.status(200).json({
            success: true,
            message: 'If that email is registered, a reset link has been sent'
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

exports.fetchUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
                data: null
            });
        }

        return res.status(200).json({
            success: true,
            message: 'User fetched successfully',
            data: privateUser(user)
        });
    } catch (error) {
        next(error);
    }
};

exports.updateUser = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const { name, username, bio, theme } = req.body;
        const updateData = {};

        const fieldError =
            (name !== undefined && validateName(name)) ||
            (username !== undefined && validateUsername(username)) ||
            (bio !== undefined && validateBio(bio)) ||
            (theme !== undefined && validateTheme(theme));
        if (fieldError) {
            return res.status(400).json({ success: false, message: fieldError, data: null });
        }

        if (name !== undefined) updateData.name = name;
        if (bio !== undefined) updateData.bio = bio;
        if (theme !== undefined) updateData.theme = theme;

        if (username !== undefined) {
            const normalisedUsername = username.trim().toLowerCase();
            const taken = await User.findOne({ username: normalisedUsername, _id: { $ne: userId } });
            if (taken) {
                return res.status(409).json({
                    success: false,
                    message: 'Username is already taken',
                    data: null
                });
            }
            updateData.username = normalisedUsername;
        }

        if (Object.keys(updateData).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Only name, username, bio, and theme can be updated',
                data: null
            });
        }

        const updatedUser = await User.findByIdAndUpdate(userId, updateData, {
            new: true,
            runValidators: true
        });

        return res.status(200).json({
            success: true,
            message: 'User updated successfully',
            data: privateUser(updatedUser)
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Username is already taken',
                data: null
            });
        }
        next(error);
    }
};

exports.updateProfilePicture = async (req, res) => {
    try {
        const userId = req.user._id;
        const { file } = req.body;

        const stored = saveUpload(file);
        if (stored.error) {
            return res.status(400).json({
                success: false,
                message: stored.error
            });
        }

        const media = await Media.create({
            name: file.name,
            size: stored.size,
            filename: stored.filename,
            mimeType: file.mimeType,
            owner: userId,
            usage: 'avatar'
        });

        const previous = await Media.findById(req.user.profilePicture).select('+filename');
        await User.findByIdAndUpdate(userId, { profilePicture: media._id });

        if (previous) {
            deleteUpload(previous.filename);
            await Media.findByIdAndDelete(previous._id);
        }

        return res.status(200).json({
            success: true,
            message: 'Profile picture updated successfully',
            data: { _id: media._id, name: media.name, size: media.size, mimeType: media.mimeType }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update profile picture',
            error: error.message
        });
    }
};

exports.deleteUser = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
                data: null
            });
        }

        // communities they own go to the longest standing other member, or are removed
        const ownedCommunities = await Community.find({ owner: userId });
        for (const community of ownedCommunities) {
            const heir = community.members.find((member) => member.toString() !== userId.toString());
            if (heir) {
                community.owner = heir;
                community.members = community.members.filter((member) => member.toString() !== userId.toString());
                await community.save();
            } else {
                await Community.findByIdAndDelete(community._id);
            }
        }

        await Community.updateMany({ members: userId }, { $pull: { members: userId } });
        await Invitation.deleteMany({ $or: [{ sender: userId }, { receiver: userId }] });
        await Notification.deleteMany({ $or: [{ recipient: userId }, { triggeredBy: userId }] });

        const avatar = await Media.findById(user.profilePicture).select('+filename');
        if (avatar) {
            deleteUpload(avatar.filename);
            await Media.findByIdAndDelete(avatar._id);
        }

        // messages, comments and likes stay and are rendered as Unknown User
        user.isDeleted = true;
        user.name = 'Unknown User';
        // short prefix keeps the placeholder within the 30 char username limit
        user.username = `del_${user._id}`;
        user.email = `deleted_${user._id}@deleted.invalid`;
        user.password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        user.bio = '';
        user.profilePicture = null;
        user.resetTokenHash = null;
        user.resetTokenExpiry = null;
        user.communities = [];
        user.notifications = [];
        user.invitationsSend = [];
        user.invitationsReceived = [];
        await user.save();

        res.clearCookie('token', clearCookieOptions());

        return res.status(200).json({
            success: true,
            message: 'Account deleted, your contributions are now shown as Unknown User',
            data: null
        });
    } catch (error) {
        next(error);
    }
};
