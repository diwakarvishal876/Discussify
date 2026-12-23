const express = require('express');
const communities = require('../controller/public/communities');
const discussions = require('../controller/public/discussions');
const media = require('../controller/public/media');
const validateId = require('../middleware/validateId');

const router = express.Router();

router.param('community', validateId);
router.param('message', validateId);
router.param('media', validateId);

router.get('/communities', communities.browsePublicCommunities);
router.get('/communities/:community', communities.getPublicCommunity);
router.get('/communities/:community/messages', discussions.getPublicMessages);
router.get('/messages/:message/comments', discussions.getPublicComments);
router.get('/media/:media/file', media.streamPublicMedia);

module.exports = router;
