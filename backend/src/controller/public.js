const fs = require('fs');
const Community = require('../model/Community');
const Message = require('../model/Message');
const Comment = require('../model/Comment');
const Media = require('../model/Media');
const { publicUser } = require('../utils/helpers');
const { resolveUpload } = require('../utils/fileStorage');

const paginate = (req) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    return { page, limit, skip: (page - 1) * limit };
};

// anonymous callers get media through /api/public so the authenticated url is never leaked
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

// browsing for logged out visitors, exposes nothing beyond the public listing fields
exports.browsePublicCommunities = async (req, res) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const { category, sort, search } = req.query;
        console.log(req.query)

        const filter = { type: 'public' };
        if (category) filter.category = category;

        if (search) {
            filter.name = { $regex: search, $options: "i" }
        }

        console.log(filter)

        const order =
            sort === 'oldest' ? { createdAt: 1 }
                : sort === 'active' ? { discussionCount: -1 }
                    : { createdAt: -1 };

        const total = await Community.countDocuments(filter);
        const communities = await Community.aggregate([
            { $match: filter },
            { $addFields: { discussionCount: { $size: '$messages' } } },
            { $sort: order },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $project: { name: 1, category: 1, createdAt: 1, discussionCount: 1 } }
        ]);

        return res.status(200).json({
            success: true,
            message: 'Public communities fetched successfully',
            data: communities,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch public communities',
            error: error.message
        });
    }
};

// read only detail for logged out visitors, the member list stays private
exports.getPublicCommunity = async (req, res) => {
    try {
        const community = await loadPublicCommunity(req.params.community);
        if (!community) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Community fetched successfully',
            data: {
                _id: community._id,
                name: community.name,
                description: community.description,
                category: community.category,
                type: community.type,
                picture: community.picture,
                createdAt: community.createdAt,
                memberCount: (community.members || []).length,
                messageCount: (community.messages || []).length
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch community',
            error: error.message
        });
    }
};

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
exports.streamPublicMedia = async (req, res) => {
    try {
        const file = await Media.findById(req.params.media).select('+filename');
        if (!file || !file.community) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        const community = await loadPublicCommunity(file.community);
        if (!community) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        const filePath = resolveUpload(file.filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: 'File is no longer available'
            });
        }

        res.setHeader('Content-Type', file.mimeType);
        return res.sendFile(filePath);
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch media',
            error: error.message
        });
    }
};
