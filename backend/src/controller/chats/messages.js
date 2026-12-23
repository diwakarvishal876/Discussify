const mongoose = require('mongoose');
const Message = require('../../model/Message');
const Comment = require('../../model/Comment');
const Like = require('../../model/Like');
const Community = require('../../model/Community');
const User = require('../../model/User');
const Media = require('../../model/Media');
const { saveUpload, deleteUpload } = require('../../utils/fileStorage');
const { publicUser, isMember, isOwner } = require('../../utils/helpers');
const { paginate, mediaInfo } = require('./common');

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

