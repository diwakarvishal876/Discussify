const express = require('express');
const { isAuthenticated, isCommunityOwner } = require('../middleware/auth');
const validateId = require('../middleware/validateId');
const communities = require('../controller/chats/communities');
const membership = require('../controller/chats/membership');
const reports = require('../controller/chats/reports');
const messages = require('../controller/chats/messages');
const comments = require('../controller/chats/comments');
const likes = require('../controller/chats/likes');
const media = require('../controller/chats/media');
const activity = require('../controller/chats/activity');

const router = express.Router();

router.use(isAuthenticated);

router.param('community', validateId);
router.param('message', validateId);
router.param('comment', validateId);
router.param('media', validateId);
router.param('report', validateId);

// communities (browsing public communities is unauthenticated at GET /api/public/communities)
router.post('/communities', communities.createCommunity);
router.get('/communities', communities.getUserCommunities);
router.get('/communities/search', communities.searchCommunity);
router.get('/communities/:community', communities.getCommunityDetails);
router.put('/communities/:community', isCommunityOwner, communities.updateCommunity);
router.put('/communities/:community/picture', isCommunityOwner, communities.updateCommunityPicture);
router.delete('/communities/:community', isCommunityOwner, communities.deleteCommunity);
router.post('/communities/:community/join', membership.joinCommunity);
router.post('/communities/:community/leave', membership.leaveCommunity);
router.post('/communities/:community/remove-member', isCommunityOwner, membership.removeMember);

// moderation
router.post('/reports', reports.createReport);
router.get('/communities/:community/reports', isCommunityOwner, reports.getCommunityReports);
router.patch('/communities/:community/reports/:report', isCommunityOwner, reports.updateReport);

// messages
router.post('/messages', messages.postMessage);
router.get('/messages/:community', messages.getMessages);
router.put('/messages/:message', messages.editMessage);
router.delete('/messages/:message', messages.deleteMessage);

// comments
router.post('/comments', comments.postComment);
router.get('/comments/:message', comments.getComments);
router.put('/comments/:comment', comments.editComment);
router.delete('/comments/:comment', comments.deleteComment);

// likes
router.post('/likes', likes.likeComment);
router.delete('/likes', likes.unlikeComment);

// media & activity
router.get('/media', media.getUserMedia);
router.get('/media/:media/file', media.streamMedia);
router.delete('/media/:media', media.deleteMedia);
router.get('/activity', activity.getUserActivity);

module.exports = router;
