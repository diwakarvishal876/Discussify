const jwt = require('jsonwebtoken');
const User = require('../model/User');
const Community = require('../model/Community');
require('dotenv').config();

// verifies JWT from cookie (or Authorization header) and attaches user to req
exports.isAuthenticated = async (req, res, next) => {
    try {
        const token =
            req.cookies?.token ||
            (req.headers.authorization?.startsWith('Bearer ') &&
                req.headers.authorization.split(' ')[1]);

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authenticated. Please login.'
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.id);
        if (!user || user.isDeleted) {
            return res.status(401).json({
                success: false,
                message: 'User no longer exists.'
            });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Invalid or expired token.'
        });
    }
};

// restricts access to site admins only
exports.isAdmin = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Not authenticated. Please login.'
        });
    }

    if (req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'You are not authorized to access this resource.'
        });
    }

    next();
};

// loads req.params.community and allows only its owner (or a site admin) through
exports.isCommunityOwner = async (req, res, next) => {
    try {
        const community = await Community.findById(req.params.community);
        if (!community) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        const isOwner = community.owner.toString() === req.user._id.toString();
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Only the community owner can perform this action'
            });
        }

        req.community = community;
        next();
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to verify community ownership',
            error: error.message
        });
    }
};
