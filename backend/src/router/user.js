const express = require('express');
const { isAuthenticated } = require('../middleware/auth');
const validateId = require('../middleware/validateId');
const user = require('../controller/user');

const router = express.Router();

router.use(isAuthenticated);

router.param('notification', validateId);
router.param('invitation', validateId);

router.get('/notifications', user.getNotifications);
router.patch('/update_notification_setting', user.updateNotificationSetting);
router.patch('/notifications/read', user.markAllNotificationsRead);
router.patch('/notifications/:notification/read', user.markNotificationRead);
router.delete('/notifications', user.clearNotifications);
router.delete('/notifications/:notification', user.deleteNotification);

router.get('/invitations', user.getInvitations);
router.post('/invitations', user.sendInvitation);
router.post('/invitations/accept', user.acceptInvitation);
router.delete('/invitations/:invitation', user.deleteInvitation);

module.exports = router;
