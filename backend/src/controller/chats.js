const mongoose = require('mongoose');
const fs = require('fs');
const Message = require('../model/Message');
const Comment = require('../model/Comment');
const Like = require('../model/Like');
const Community = require('../model/Community');
const Notification = require('../model/Notification');
const User = require('../model/User');
const Media = require('../model/Media');
const Invitation = require('../model/Invitation');
const Report = require('../model/Report');
const { saveUpload, deleteUpload, resolveUpload } = require('../utils/fileStorage');
const { publicUser, isMember, isOwner } = require('../utils/helpers');

const paginate = (req) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    return { page, limit, skip: (page - 1) * limit };
};

// user supplied search terms are matched literally, never as a regular expression
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const mediaInfo = (media) => ({
    _id: media._id,
    name: media.name,
    size: media.size,
    mimeType: media.mimeType,
    caption: media.content,
    url: `/api/chats/media/${media._id}/file`
});

const notify = async (recipient, triggeredBy, content) => {
    if (recipient.toString() === triggeredBy.toString()) return;
    const notification = await Notification.create({ recipient, triggeredBy, content });
    await User.findByIdAndUpdate(recipient, { $push: { notifications: notification._id } });
};

// ------------------------------------------------------------------ communities

exports.createCommunity = async (req, res) => {
    try {
        const { name, description, type, category } = req.body;
        const userId = req.user._id;

        if (!name) {
            return res.status(400).json({
                success: false,
                message: 'Community name is required'
            });
        }

        const community = await Community.create({
            name,
            description,
            type,
            category,
            owner: userId,
            members: [userId]
        });

        await User.findByIdAndUpdate(userId, { $push: { communities: community._id } });

        return res.status(201).json({
            success: true,
            message: 'Community created successfully',
            data: community
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'A community with this name already exists'
            });
        }
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to create community',
            error: error.message
        });
    }
};

// public community browsing lives at GET /api/public/communities so there is one contract

exports.searchCommunity = async (req, res) => {
    try {
        const { query, type } = req.query;
        const { page, limit, skip } = paginate(req);

        if (!query || !type) {
            return res.status(400).json({
                success: false,
                message: 'Search query and type are required'
            });
        }

        const filter = { type: 'public' };
        if (type === 'owner') {
            const owners = await User.find({
                username: { $regex: escapeRegex(query), $options: 'i' },
                isDeleted: false
            }).select('_id');
            filter.owner = { $in: owners.map((owner) => owner._id) };
        } else if (type === 'name') {
            filter.name = { $regex: escapeRegex(query), $options: 'i' };
        } else {
            return res.status(400).json({
                success: false,
                message: "Type must be either 'name' or 'owner'"
            });
        }

        const total = await Community.countDocuments(filter);
        const communities = await Community.find(filter)
            .select('name description category picture createdAt members messages')
            .populate('owner', 'name username')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Communities fetched successfully',
            data: communities,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to search communities',
            error: error.message
        });
    }
};

exports.getUserCommunities = async (req, res) => {
    try {
        const { page, limit, skip } = paginate(req);

        const filter = { members: req.user._id };
        const total = await Community.countDocuments(filter);
        const communities = await Community.find(filter)
            // owner is included so the client can label each community as owner or member
            .select('name description type category picture createdAt owner')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'User communities fetched successfully',
            data: communities,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch user communities',
            error: error.message
        });
    }
};

exports.getCommunityDetails = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;

        const existingCommunity = await Community.findById(community)
            .populate('owner', 'name username isDeleted')
            .populate('members', 'name username isDeleted')
            .lean();

        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (existingCommunity.type === 'private' && !isMember(existingCommunity, userId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this private community to view its details'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Community details fetched successfully',
            data: {
                ...existingCommunity,
                owner: publicUser(existingCommunity.owner),
                members: existingCommunity.members.map(publicUser)
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch community details',
            error: error.message
        });
    }
};

exports.updateCommunity = async (req, res) => {
    try {
        const { name, description, type, category } = req.body;
        const existingCommunity = req.community;

        if (name) existingCommunity.name = name;
        if (description !== undefined) existingCommunity.description = description;
        if (type) existingCommunity.type = type;
        if (category) existingCommunity.category = category;
        await existingCommunity.save();

        return res.status(200).json({
            success: true,
            message: 'Community updated successfully',
            data: existingCommunity
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'A community with this name already exists'
            });
        }
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update community',
            error: error.message
        });
    }
};

exports.updateCommunityPicture = async (req, res) => {
    try {
        const existingCommunity = req.community;
        const { file } = req.body;

        const stored = saveUpload(file);
        if (stored.error) {
            return res.status(400).json({
                success: false,
                message: stored.error
            });
        }

        const media = await Media.create({
            name: file.name,
            size: stored.size,
            filename: stored.filename,
            mimeType: file.mimeType,
            owner: req.user._id,
            community: existingCommunity._id,
            usage: 'communityPicture'
        });

        const previous = await Media.findById(existingCommunity.picture).select('+filename');
        existingCommunity.picture = media._id;
        await existingCommunity.save();

        if (previous) {
            deleteUpload(previous.filename);
            await Media.findByIdAndDelete(previous._id);
        }

        return res.status(200).json({
            success: true,
            message: 'Community picture updated successfully',
            data: mediaInfo(media)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update community picture',
            error: error.message
        });
    }
};

exports.deleteCommunity = async (req, res) => {
    try {
        const { community } = req.params;

        const files = await Media.find({ community }).select('+filename');
        files.forEach((file) => deleteUpload(file.filename));

        const messageIds = await Message.find({ community }).distinct('_id');
        const commentIds = await Comment.find({ message: { $in: messageIds } }).distinct('_id');

        await Like.deleteMany({ comment: { $in: commentIds } });
        await Comment.deleteMany({ message: { $in: messageIds } });
        await Message.deleteMany({ community });
        await Media.deleteMany({ community });
        await Invitation.deleteMany({ community });
        await Report.deleteMany({ community });
        await Community.findByIdAndDelete(community);
        await User.updateMany({ communities: community }, { $pull: { communities: community } });

        return res.status(200).json({
            success: true,
            message: 'Community deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete community',
            error: error.message
        });
    }
};

exports.joinCommunity = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;

        const existingCommunity = await Community.findById(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (existingCommunity.type !== 'public') {
            return res.status(403).json({
                success: false,
                message: 'This community is private, you need an invitation to join'
            });
        }

        if (isMember(existingCommunity, userId)) {
            return res.status(400).json({
                success: false,
                message: 'You are already a member of this community'
            });
        }

        existingCommunity.members.push(userId);
        await existingCommunity.save();
        await User.findByIdAndUpdate(userId, { $addToSet: { communities: community } });

        return res.status(200).json({
            success: true,
            message: 'Joined community successfully',
            data: existingCommunity
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to join community',
            error: error.message
        });
    }
};

exports.leaveCommunity = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;

        const existingCommunity = await Community.findById(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (isOwner(existingCommunity, userId)) {
            return res.status(400).json({
                success: false,
                message: 'Owner cannot leave the community, delete it instead'
            });
        }

        existingCommunity.members = existingCommunity.members.filter(
            (id) => id.toString() !== userId.toString()
        );
        await existingCommunity.save();
        await User.findByIdAndUpdate(userId, { $pull: { communities: community } });

        return res.status(200).json({
            success: true,
            message: 'Left community successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to leave community',
            error: error.message
        });
    }
};

exports.removeMember = async (req, res) => {
    try {
        const { member } = req.body;
        const existingCommunity = req.community;

        if (!member || !mongoose.Types.ObjectId.isValid(member)) {
            return res.status(400).json({
                success: false,
                message: 'A valid member id is required'
            });
        }

        if (isOwner(existingCommunity, member)) {
            return res.status(400).json({
                success: false,
                message: 'Owner cannot be removed from the community'
            });
        }

        existingCommunity.members = existingCommunity.members.filter(
            (id) => id.toString() !== member.toString()
        );
        await existingCommunity.save();
        await User.findByIdAndUpdate(member, { $pull: { communities: existingCommunity._id } });

        return res.status(200).json({
            success: true,
            message: 'Member removed successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to remove member',
            error: error.message
        });
    }
};

// ------------------------------------------------------------------ messages

exports.postMessage = async (req, res) => {
    try {
        const { content, community, media } = req.body;
        const userId = req.user._id;

        if (!content || !community) {
            return res.status(400).json({
                success: false,
                message: 'Content and community are required'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(community)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid community id'
            });
        }

        const existingCommunity = await Community.findById(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (!isMember(existingCommunity, userId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this community to post a message'
            });
        }

        let stored = null;
        if (media) {
            stored = saveUpload(media);
            if (stored.error) {
                return res.status(400).json({
                    success: false,
                    message: stored.error
                });
            }
        }

        const message = await Message.create({ content, user: userId, community });
        let attachment = null;

        if (stored) {
            attachment = await Media.create({
                name: media.name,
                size: stored.size,
                filename: stored.filename,
                mimeType: media.mimeType,
                owner: userId,
                message: message._id,
                community,
                content: media.caption,
                usage: 'message'
            });

            message.mediaFile.push(attachment._id);
            await message.save();
            await User.findByIdAndUpdate(userId, { $push: { media: attachment._id } });
        }

        existingCommunity.messages.push(message._id);
        await existingCommunity.save();

        return res.status(201).json({
            success: true,
            message: 'Message posted successfully',
            data: {
                _id: message._id,
                content: message.content,
                community: message.community,
                createdAt: message.createdAt,
                media: attachment ? [mediaInfo(attachment)] : []
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to post message',
            error: error.message
        });
    }
};

exports.getMessages = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;
        const { page, limit, skip } = paginate(req);

        const existingCommunity = await Community.findById(community).lean();
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (existingCommunity.type === 'private' && !isMember(existingCommunity, userId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this private community to view its messages'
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

        // comments are only counted here, the frontend loads them when a message is opened
        const data = messages.map((message) => ({
            _id: message._id,
            content: message.content,
            createdAt: message.createdAt,
            user: publicUser(message.user),
            commentCount: message.comments.length,
            media: (message.mediaFile || []).map(mediaInfo)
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

exports.editMessage = async (req, res) => {
    try {
        const { message } = req.params;
        const { content } = req.body;
        const userId = req.user._id;

        if (!content || !String(content).trim()) {
            return res.status(400).json({
                success: false,
                message: 'Content is required'
            });
        }

        const existingMessage = await Message.findById(message);
        if (!existingMessage) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        if (existingMessage.user.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'You can only edit your own message'
            });
        }

        existingMessage.content = content;
        await existingMessage.save();

        return res.status(200).json({
            success: true,
            message: 'Message updated successfully',
            data: existingMessage
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update message',
            error: error.message
        });
    }
};

exports.deleteMessage = async (req, res) => {
    try {
        const { message } = req.params;
        const userId = req.user._id;

        const existingMessage = await Message.findById(message);
        if (!existingMessage) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        const community = await Community.findById(existingMessage.community);
        const ownsMessage = existingMessage.user.toString() === userId.toString();
        const moderates = community && (isOwner(community, userId) || req.user.role === 'admin');

        if (!ownsMessage && !moderates) {
            return res.status(403).json({
                success: false,
                message: 'You can only delete your own message'
            });
        }

        const files = await Media.find({ message }).select('+filename');
        files.forEach((file) => deleteUpload(file.filename));

        const commentIds = await Comment.find({ message }).distinct('_id');
        await Like.deleteMany({ comment: { $in: commentIds } });
        await Comment.deleteMany({ message });
        await Media.deleteMany({ message });
        await Message.findByIdAndDelete(message);
        await Community.findByIdAndUpdate(existingMessage.community, { $pull: { messages: message } });

        return res.status(200).json({
            success: true,
            message: 'Message deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete message',
            error: error.message
        });
    }
};

// ------------------------------------------------------------------ comments

exports.postComment = async (req, res) => {
    try {
        const { content, message } = req.body;
        const userId = req.user._id;

        if (!content || !message) {
            return res.status(400).json({
                success: false,
                message: 'Content and message are required'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(message)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid message id'
            });
        }

        const existingMessage = await Message.findById(message);
        if (!existingMessage) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        const existingCommunity = await Community.findById(existingMessage.community);
        if (!existingCommunity || !isMember(existingCommunity, userId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this community to comment'
            });
        }

        const comment = await Comment.create({ content, user: userId, message });
        existingMessage.comments.push(comment._id);
        await existingMessage.save();

        const recipient = await User.findById(existingMessage.user);
        console.log("permission", recipient.notificationPermission)

        if (recipient.notificationPermission) {
            await notify(existingMessage.user, userId, `${req.user.username} commented on your message`);
        }

        return res.status(201).json({
            success: true,
            message: 'Comment posted successfully',
            data: comment
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to post comment',
            error: error.message
        });
    }
};

exports.getComments = async (req, res) => {
    try {
        const { message } = req.params;
        const userId = req.user._id;
        const { page, limit, skip } = paginate(req);

        const existingMessage = await Message.findById(message).lean();
        if (!existingMessage) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        const community = await Community.findById(existingMessage.community).lean();
        if (!community || (community.type === 'private' && !isMember(community, userId))) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this private community to view its comments'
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

exports.editComment = async (req, res) => {
    try {
        const { comment } = req.params;
        const { content } = req.body;
        const userId = req.user._id;

        if (!content || !String(content).trim()) {
            return res.status(400).json({
                success: false,
                message: 'Content is required'
            });
        }

        const existingComment = await Comment.findById(comment);
        if (!existingComment) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found'
            });
        }

        if (existingComment.user.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: 'You can only edit your own comment'
            });
        }

        existingComment.content = content;
        await existingComment.save();

        return res.status(200).json({
            success: true,
            message: 'Comment updated successfully',
            data: existingComment
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update comment',
            error: error.message
        });
    }
};

exports.deleteComment = async (req, res) => {
    try {
        const { comment } = req.params;
        const userId = req.user._id;

        const existingComment = await Comment.findById(comment).populate('message', 'community');
        if (!existingComment) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found'
            });
        }

        const community = existingComment.message
            ? await Community.findById(existingComment.message.community)
            : null;
        const ownsComment = existingComment.user.toString() === userId.toString();
        const moderates = community && (isOwner(community, userId) || req.user.role === 'admin');

        if (!ownsComment && !moderates) {
            return res.status(403).json({
                success: false,
                message: 'You can only delete your own comment'
            });
        }

        await Comment.findByIdAndDelete(comment);
        await Like.deleteMany({ comment });
        await Message.findByIdAndUpdate(existingComment.message, { $pull: { comments: comment } });

        return res.status(200).json({
            success: true,
            message: 'Comment deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete comment',
            error: error.message
        });
    }
};

// ------------------------------------------------------------------ likes

exports.likeComment = async (req, res) => {
    try {
        const { comment } = req.body;
        const userId = req.user._id;

        if (!comment || !mongoose.Types.ObjectId.isValid(comment)) {
            return res.status(400).json({
                success: false,
                message: 'A valid comment id is required'
            });
        }

        const existingComment = await Comment.findById(comment).populate('message', 'community');
        if (!existingComment || !existingComment.message) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found'
            });
        }

        const existingCommunity = await Community.findById(existingComment.message.community);
        if (!existingCommunity || !isMember(existingCommunity, userId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this community to like a comment'
            });
        }

        const alreadyLiked = await Like.findOne({ user: userId, comment });
        if (alreadyLiked) {
            return res.status(400).json({
                success: false,
                message: 'You have already liked this comment'
            });
        }

        const like = await Like.create({ user: userId, comment });
        existingComment.likes.push(like._id);
        await existingComment.save();

        await notify(existingComment.user, userId, `${req.user.username} liked your comment`);

        return res.status(201).json({
            success: true,
            message: 'Comment liked successfully',
            data: like
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to like comment',
            error: error.message
        });
    }
};

exports.unlikeComment = async (req, res) => {
    try {
        const { comment } = req.body;
        const userId = req.user._id;

        if (!comment || !mongoose.Types.ObjectId.isValid(comment)) {
            return res.status(400).json({
                success: false,
                message: 'A valid comment id is required'
            });
        }

        const like = await Like.findOne({ user: userId, comment });
        if (!like) {
            return res.status(404).json({
                success: false,
                message: 'You have not liked this comment'
            });
        }

        await Like.findByIdAndDelete(like._id);
        await Comment.findByIdAndUpdate(comment, { $pull: { likes: like._id } });

        return res.status(200).json({
            success: true,
            message: 'Comment unliked successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to unlike comment',
            error: error.message
        });
    }
};

// ------------------------------------------------------------------ media

exports.getUserMedia = async (req, res) => {
    try {
        const userId = req.user._id;
        const { page, limit, skip } = paginate(req);

        const filter = { owner: userId, usage: 'message' };
        const total = await Media.countDocuments(filter);
        const media = await Media.find(filter)
            .populate('community', 'name')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'User media fetched successfully',
            data: media.map((file) => ({ ...mediaInfo(file), community: file.community })),
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch user media',
            error: error.message
        });
    }
};

exports.streamMedia = async (req, res) => {
    try {
        const { media } = req.params;
        const userId = req.user._id;

        const file = await Media.findById(media).select('+filename');
        if (!file) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        // files inside a private community are only served to members, its owner or a site admin
        if (file.community) {
            const community = await Community.findById(file.community).lean();
            const allowed =
                !community ||
                community.type !== 'private' ||
                isMember(community, userId) ||
                isOwner(community, userId) ||
                req.user.role === 'admin';

            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message: 'You must be a member of this private community to view this file'
                });
            }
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

exports.deleteMedia = async (req, res) => {
    try {
        const { media } = req.params;
        const userId = req.user._id;

        const existingMedia = await Media.findById(media).select('+filename');
        if (!existingMedia) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        if (existingMedia.owner.toString() !== userId.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'You can only delete your own media'
            });
        }

        deleteUpload(existingMedia.filename);
        await Message.findByIdAndUpdate(existingMedia.message, { $pull: { mediaFile: media } });
        await User.findByIdAndUpdate(existingMedia.owner, { $pull: { media: media } });
        await Media.findByIdAndDelete(media);

        return res.status(200).json({
            success: true,
            message: 'Media deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete media',
            error: error.message
        });
    }
};

// ------------------------------------------------------------------ reports

exports.createReport = async (req, res) => {
    try {
        const { targetType, target, reason } = req.body;
        const userId = req.user._id;

        if (!targetType || !target || !reason) {
            return res.status(400).json({
                success: false,
                message: 'Target type, target and reason are required'
            });
        }

        if (!['message', 'comment'].includes(targetType) || !mongoose.Types.ObjectId.isValid(target)) {
            return res.status(400).json({
                success: false,
                message: 'Target type must be message or comment with a valid id'
            });
        }

        let communityId;
        if (targetType === 'message') {
            const message = await Message.findById(target).select('community').lean();
            if (!message) {
                return res.status(404).json({
                    success: false,
                    message: 'Message not found'
                });
            }
            communityId = message.community;
        } else {
            const comment = await Comment.findById(target).populate('message', 'community').lean();
            if (!comment || !comment.message) {
                return res.status(404).json({
                    success: false,
                    message: 'Comment not found'
                });
            }
            communityId = comment.message.community;
        }

        const community = await Community.findById(communityId);
        if (!community || (community.type === 'private' && !isMember(community, userId))) {
            return res.status(403).json({
                success: false,
                message: 'You cannot report content in this community'
            });
        }

        const report = await Report.create({
            community: communityId,
            reporter: userId,
            targetType,
            target,
            reason
        });

        community.reports.push(report._id);
        await community.save();

        return res.status(201).json({
            success: true,
            message: 'Report submitted successfully',
            data: report
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to submit report',
            error: error.message
        });
    }
};

exports.getCommunityReports = async (req, res) => {
    try {
        const { page, limit, skip } = paginate(req);
        const filter = { community: req.community._id };
        if (req.query.status) filter.status = req.query.status;

        const total = await Report.countDocuments(filter);
        const reports = await Report.find(filter)
            .populate('reporter', 'name username isDeleted')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Reports fetched successfully',
            data: reports.map((report) => ({ ...report, reporter: publicUser(report.reporter) })),
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch reports',
            error: error.message
        });
    }
};

exports.updateReport = async (req, res) => {
    try {
        const { report } = req.params;
        const { status } = req.body;

        if (!['resolved', 'dismissed'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Status must be resolved or dismissed'
            });
        }

        const existingReport = await Report.findById(report);
        if (!existingReport || existingReport.community.toString() !== req.community._id.toString()) {
            return res.status(404).json({
                success: false,
                message: 'Report not found in this community'
            });
        }

        existingReport.status = status;
        existingReport.handledBy = req.user._id;
        await existingReport.save();

        return res.status(200).json({
            success: true,
            message: 'Report updated successfully',
            data: existingReport
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update report',
            error: error.message
        });
    }
};

// ------------------------------------------------------------------ activity

exports.getUserActivity = async (req, res) => {
    try {
        const userId = req.user._id;

        const [messages, comments, likes] = await Promise.all([
            Message.find({ user: userId }).select('content community createdAt').lean(),
            Comment.find({ user: userId }).select('content message createdAt').lean(),
            Like.find({ user: userId }).select('comment createdAt').lean()
        ]);

        return res.status(200).json({
            success: true,
            message: 'User activity fetched successfully',
            data: { messages, comments, likes }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch user activity',
            error: error.message
        });
    }
};
