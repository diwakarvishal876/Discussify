const User = require('../../model/User');
const Notification = require('../../model/Notification');
const { publicUser } = require('../../utils/helpers');
const { paginate } = require('../../utils/pagination');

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
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        user.notificationPermission = !user.notificationPermission;
        await user.save();
        return res.status(200).json({
            success: true,
            message: 'Notification setting updated',
            notificationPermission: user.notificationPermission
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Failed to update notification setting'
        });
    }
};

