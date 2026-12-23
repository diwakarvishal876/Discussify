const express = require('express');
const { isAuthenticated } = require('../middleware/auth');
const validateId = require('../middleware/validateId');
const notifications = require('../controller/user/notifications');
const invitations = require('../controller/user/invitations');

const router = express.Router();

router.use(isAuthenticated);

router.param('notification', validateId);
router.param('invitation', validateId);

router.get('/notifications', notifications.getNotifications);
router.patch('/update_notification_setting', notifications.updateNotificationSetting);
router.patch('/notifications/read', notifications.markAllNotificationsRead);
router.patch('/notifications/:notification/read', notifications.markNotificationRead);
router.delete('/notifications', notifications.clearNotifications);
router.delete('/notifications/:notification', notifications.deleteNotification);

router.get('/invitations', invitations.getInvitations);
router.post('/invitations', invitations.sendInvitation);
router.post('/invitations/accept', invitations.acceptInvitation);
router.delete('/invitations/:invitation', invitations.deleteInvitation);

module.exports = router;
