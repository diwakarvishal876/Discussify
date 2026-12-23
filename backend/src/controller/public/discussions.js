const Community = require('../../model/Community');
const Message = require('../../model/Message');
const Comment = require('../../model/Comment');
const { publicUser } = require('../../utils/helpers');
const { paginate, publicMediaInfo, loadPublicCommunity } = require('./common');

exports.getPublicMessages = async (req, res) => {
    try {
        const { community } = req.params;
        const { page, limit, skip } = paginate(req);

        const existingCommunity = await loadPublicCommunity(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        const total = await Message.countDocuments({ community });
        const messages = await Message.find({ community })
            .populate('user', 'name username isDeleted')
            .populate('mediaFile', 'name size mimeType content')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const data = messages.map((message) => ({
            _id: message._id,
            content: message.content,
            createdAt: message.createdAt,
            user: publicUser(message.user),
            commentCount: message.comments.length,
            media: (message.mediaFile || []).map(publicMediaInfo)
        }));

        return res.status(200).json({
            success: true,
            message: 'Messages fetched successfully',
            data,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch messages',
            error: error.message
        });
    }
};


exports.getPublicComments = async (req, res) => {
    try {
        const { message } = req.params;
        const { page, limit, skip } = paginate(req);

        const existingMessage = await Message.findById(message).lean();
        if (!existingMessage) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        const community = await loadPublicCommunity(existingMessage.community);
        if (!community) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        const total = await Comment.countDocuments({ message });
        const comments = await Comment.find({ message })
            .populate('user', 'name username isDeleted')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const data = comments.map((comment) => ({
            _id: comment._id,
            content: comment.content,
            createdAt: comment.createdAt,
            user: publicUser(comment.user),
            likeCount: comment.likes.length
        }));

        return res.status(200).json({
            success: true,
            message: 'Comments fetched successfully',
            data,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch comments',
            error: error.message
        });
    }
};

// only files that belong to a public community, avatars and private files are never served here
