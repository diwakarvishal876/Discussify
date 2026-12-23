const mongoose = require('mongoose');
const User = require('../model/User');
const Invitation = require('../model/Invitation');
const Community = require('../model/Community');
const Notification = require('../model/Notification');
const { publicUser, isMember, isOwner } = require('../utils/helpers');

const paginate = (req) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    return { page, limit, skip: (page - 1) * limit };
};

// ------------------------------------------------------------------ notifications

exports.getNotifications = async (req, res) => {
    try {
        const userId = req.user._id;
        const { page, limit, skip } = paginate(req);

        const total = await Notification.countDocuments({ recipient: userId });
        const unread = await Notification.countDocuments({ recipient: userId, read: false });
        const notifications = await Notification.find({ recipient: userId })
            .populate('triggeredBy', 'name username isDeleted')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Notifications fetched successfully',
            data: notifications.map((notification) => ({
                _id: notification._id,
                content: notification.content,
                read: notification.read,
                createdAt: notification.createdAt,
                triggeredBy: publicUser(notification.triggeredBy)
            })),
            unread,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch notifications',
            error: error.message
        });
    }
};

exports.markNotificationRead = async (req, res) => {
    try {
        const { notification } = req.params;
        const userId = req.user._id;

        const existing = await Notification.findById(notification);
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        if (existing.recipient.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'This notification does not belong to you'
            });
        }

        existing.read = true;
        await existing.save();

        return res.status(200).json({
            success: true,
            message: 'Notification marked as read',
            data: existing
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update notification',
            error: error.message
        });
    }
};

exports.markAllNotificationsRead = async (req, res) => {
    try {
        await Notification.updateMany({ recipient: req.user._id, read: false }, { $set: { read: true } });

        return res.status(200).json({
            success: true,
            message: 'All notifications marked as read'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update notifications',
            error: error.message
        });
    }
};

exports.deleteNotification = async (req, res) => {
    try {
        const { notification } = req.params;
        const userId = req.user._id;

        const existingNotification = await Notification.findById(notification);
        if (!existingNotification) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        if (existingNotification.recipient.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'This notification does not belong to you'
            });
        }

        await Notification.findByIdAndDelete(notification);
        await User.findByIdAndUpdate(userId, { $pull: { notifications: notification } });

        return res.status(200).json({
            success: true,
            message: 'Notification deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete notification',
            error: error.message
        });
    }
};

exports.clearNotifications = async (req, res) => {
    try {
        const userId = req.user._id;

        await Notification.deleteMany({ recipient: userId });
        await User.findByIdAndUpdate(userId, { $set: { notifications: [] } });

        return res.status(200).json({
            success: true,
            message: 'Notifications cleared successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to clear notifications',
            error: error.message
        });
    }
};

exports.updateNotificationSetting = async (req, res) => {
    try {
        const userId = req.user._id;
        const user = await User.findById(userId);
        user.notificationPermission = !user.notificationPermission;
        user.save();
        return res.status(200).json({
            success: true,
            message: "notification setting updated"
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "failed to update notification setting"
        })
    }
}

// ------------------------------------------------------------------ invitations

exports.getInvitations = async (req, res) => {
    try {
        const userId = req.user._id;

        const invitations = await Invitation.find({ receiver: userId })
            .populate('sender', 'name username isDeleted')
            .populate('community', 'name category type')
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Invitations fetched successfully',
            data: invitations.map((invitation) => ({
                _id: invitation._id,
                sender: publicUser(invitation.sender),
                community: invitation.community,
                date: invitation.createdAt
            }))
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch invitations',
            error: error.message
        });
    }
};

exports.sendInvitation = async (req, res) => {
    try {
        const { username, community } = req.body;
        const senderId = req.user._id;

        if (!username || !community) {
            return res.status(400).json({
                success: false,
                message: 'Username and community are required'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(community)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid community id'
            });
        }

        const receiver = await User.findOne({ username: String(username).toLowerCase(), isDeleted: false });
        if (!receiver) {
            return res.status(404).json({
                success: false,
                message: 'No user found with that username'
            });
        }

        if (receiver._id.toString() === senderId.toString()) {
            return res.status(400).json({
                success: false,
                message: 'You cannot invite yourself'
            });
        }

        const existingCommunity = await Community.findById(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        // private communities can only be grown by their owner, public ones by any member
        if (existingCommunity.type === 'private') {
            if (!isOwner(existingCommunity, senderId) && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'Only the owner can invite people to a private community'
                });
            }
        } else if (!isMember(existingCommunity, senderId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this community to send invitations'
            });
        }

        if (isMember(existingCommunity, receiver._id)) {
            return res.status(400).json({
                success: false,
                message: 'User is already a member of this community'
            });
        }

        const alreadyInvited = await Invitation.findOne({ receiver: receiver._id, community });
        if (alreadyInvited) {
            return res.status(400).json({
                success: false,
                message: 'An invitation is already pending for this user'
            });
        }

        const invitation = await Invitation.create({
            sender: senderId,
            receiver: receiver._id,
            community
        });

        const notification = await Notification.create({
            recipient: receiver._id,
            triggeredBy: senderId,
            content: `${req.user.username} invited you to join ${existingCommunity.name}`
        });

        await User.findByIdAndUpdate(receiver._id, {
            $push: { invitationsReceived: invitation._id, notifications: notification._id }
        });
        await User.findByIdAndUpdate(senderId, { $push: { invitationsSend: invitation._id } });
        existingCommunity.invitations.push(invitation._id);
        await existingCommunity.save();

        return res.status(201).json({
            success: true,
            message: 'Invitation sent successfully',
            data: invitation
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to send invitation',
            error: error.message
        });
    }
};

exports.acceptInvitation = async (req, res) => {
    try {
        const { invitation } = req.body;
        const userId = req.user._id;

        if (!invitation || !mongoose.Types.ObjectId.isValid(invitation)) {
            return res.status(400).json({
                success: false,
                message: 'A valid invitation id is required'
            });
        }

        const existingInvitation = await Invitation.findById(invitation);
        if (!existingInvitation) {
            return res.status(404).json({
                success: false,
                message: 'Invitation not found'
            });
        }

        if (existingInvitation.receiver.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'This invitation does not belong to you'
            });
        }

        const existingCommunity = await Community.findById(existingInvitation.community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (!isMember(existingCommunity, userId)) {
            existingCommunity.members.push(userId);
        }
        existingCommunity.invitations = existingCommunity.invitations.filter(
            (id) => id.toString() !== invitation.toString()
        );
        await existingCommunity.save();

        await User.findByIdAndUpdate(userId, {
            $addToSet: { communities: existingCommunity._id },
            $pull: { invitationsReceived: invitation }
        });
        await User.findByIdAndUpdate(existingInvitation.sender, {
            $pull: { invitationsSend: invitation }
        });
        await Invitation.findByIdAndDelete(invitation);

        return res.status(200).json({
            success: true,
            message: 'Invitation accepted, joined community successfully',
            data: existingCommunity
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to accept invitation',
            error: error.message
        });
    }
};

exports.deleteInvitation = async (req, res) => {
    try {
        const { invitation } = req.params;
        const userId = req.user._id;

        const existingInvitation = await Invitation.findById(invitation);
        if (!existingInvitation) {
            return res.status(404).json({
                success: false,
                message: 'Invitation not found'
            });
        }

        if (existingInvitation.receiver.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'This invitation does not belong to you'
            });
        }

        await Invitation.findByIdAndDelete(invitation);
        await User.findByIdAndUpdate(userId, { $pull: { invitationsReceived: invitation } });
        await User.findByIdAndUpdate(existingInvitation.sender, { $pull: { invitationsSend: invitation } });
        await Community.findByIdAndUpdate(existingInvitation.community, {
            $pull: { invitations: invitation }
        });

        return res.status(200).json({
            success: true,
            message: 'Invitation deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete invitation',
            error: error.message
        });
    }
};