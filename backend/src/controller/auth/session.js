const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../../model/User');
const { privateUser } = require('../../utils/helpers');
const { isValidEmail, validatePassword } = require('../../utils/validator');
const { authCookieOptions, clearCookieOptions } = require('../../config/cookie');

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
        console.error('Login failed:', error);
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to login'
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
