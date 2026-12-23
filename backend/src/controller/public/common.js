const Community = require('../../model/Community');
const { paginate } = require('../../utils/pagination');

const publicMediaInfo = (media) => ({
    _id: media._id,
    name: media.name,
    size: media.size,
    mimeType: media.mimeType,
    caption: media.content,
    url: `/api/public/media/${media._id}/file`
});

// private communities must be indistinguishable from missing ones for anonymous callers
const loadPublicCommunity = async (id) => {
    const community = await Community.findById(id).lean();
    if (!community || community.type !== 'public') return null;
    return community;
};

module.exports = { paginate, publicMediaInfo, loadPublicCommunity };
