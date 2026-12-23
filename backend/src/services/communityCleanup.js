const Message = require('../model/Message');
const Comment = require('../model/Comment');
const Like = require('../model/Like');
const Community = require('../model/Community');
const User = require('../model/User');
const Media = require('../model/Media');
const Invitation = require('../model/Invitation');
const Report = require('../model/Report');
const { deleteUpload } = require('../utils/fileStorage');

// Keep both community deletion paths in sync, including references on users.
const deleteCommunityWithContent = async (communityId) => {
    const files = await Media.find({ community: communityId }).select('_id +filename');
    const mediaIds = files.map((file) => file._id);
    const invitationIds = await Invitation.find({ community: communityId }).distinct('_id');
    const messageIds = await Message.find({ community: communityId }).distinct('_id');
    const commentIds = await Comment.find({ message: { $in: messageIds } }).distinct('_id');

    await Like.deleteMany({ comment: { $in: commentIds } });
    await Comment.deleteMany({ message: { $in: messageIds } });
    await Message.deleteMany({ community: communityId });
    await Media.deleteMany({ community: communityId });
    await Invitation.deleteMany({ community: communityId });
    await Report.deleteMany({ community: communityId });
    await User.updateMany(
        { $or: [
            { communities: communityId },
            { media: { $in: mediaIds } },
            { invitationsSend: { $in: invitationIds } },
            { invitationsReceived: { $in: invitationIds } }
        ] },
        { $pull: {
            communities: communityId,
            media: { $in: mediaIds },
            invitationsSend: { $in: invitationIds },
            invitationsReceived: { $in: invitationIds }
        } }
    );
    await Community.findByIdAndDelete(communityId);

    for (const file of files) deleteUpload(file.filename);
};

module.exports = { deleteCommunityWithContent };
