const bcrypt = require('bcrypt');
const crypto = require('crypto');
const User = require('../../model/User');
const Media = require('../../model/Media');
const Community = require('../../model/Community');
const Invitation = require('../../model/Invitation');
const Notification = require('../../model/Notification');
const { saveUpload, deleteUpload } = require('../../utils/fileStorage');
const { privateUser } = require('../../utils/helpers');
const { validateName, validateUsername, validateBio, validateTheme } = require('../../utils/validator');
const { clearCookieOptions } = require('../../config/cookie');
const { deleteCommunityWithContent } = require('../../services/communityCleanup');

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
                await deleteCommunityWithContent(community._id);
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
