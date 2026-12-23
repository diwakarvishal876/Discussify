const express = require('express');
const { isAuthenticated, isCommunityOwner } = require('../middleware/auth');
const validateId = require('../middleware/validateId');
const chats = require('../controller/chats');

const router = express.Router();

router.use(isAuthenticated);

router.param('community', validateId);
router.param('message', validateId);
router.param('comment', validateId);
router.param('media', validateId);
router.param('report', validateId);

// communities (browsing public communities is unauthenticated at GET /api/public/communities)
router.post('/communities', chats.createCommunity);
router.get('/communities', chats.getUserCommunities);
router.get('/communities/search', chats.searchCommunity);
router.get('/communities/:community', chats.getCommunityDetails);
router.put('/communities/:community', isCommunityOwner, chats.updateCommunity);
router.put('/communities/:community/picture', isCommunityOwner, chats.updateCommunityPicture);
router.delete('/communities/:community', isCommunityOwner, chats.deleteCommunity);
router.post('/communities/:community/join', chats.joinCommunity);
router.post('/communities/:community/leave', chats.leaveCommunity);
router.post('/communities/:community/remove-member', isCommunityOwner, chats.removeMember);

// moderation
router.post('/reports', chats.createReport);
router.get('/communities/:community/reports', isCommunityOwner, chats.getCommunityReports);
router.patch('/communities/:community/reports/:report', isCommunityOwner, chats.updateReport);

// messages
router.post('/messages', chats.postMessage);
router.get('/messages/:community', chats.getMessages);
router.put('/messages/:message', chats.editMessage);
router.delete('/messages/:message', chats.deleteMessage);

// comments
router.post('/comments', chats.postComment);
router.get('/comments/:message', chats.getComments);
router.put('/comments/:comment', chats.editComment);
router.delete('/comments/:comment', chats.deleteComment);

// likes
router.post('/likes', chats.likeComment);
router.delete('/likes', chats.unlikeComment);

// media & activity
router.get('/media', chats.getUserMedia);
router.get('/media/:media/file', chats.streamMedia);
router.delete('/media/:media', chats.deleteMedia);
router.get('/activity', chats.getUserActivity);

module.exports = router;
