const express = require('express');
const {
    browsePublicCommunities,
    getPublicCommunity,
    getPublicMessages,
    getPublicComments,
    streamPublicMedia
} = require('../controller/public');
const validateId = require('../middleware/validateId');

const router = express.Router();

router.param('community', validateId);
router.param('message', validateId);
router.param('media', validateId);

router.get('/communities', browsePublicCommunities);
router.get('/communities/:community', getPublicCommunity);
router.get('/communities/:community/messages', getPublicMessages);
router.get('/messages/:message/comments', getPublicComments);
router.get('/media/:media/file', streamPublicMedia);

module.exports = router;
