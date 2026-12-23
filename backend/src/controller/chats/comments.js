const mongoose = require('mongoose');
const Message = require('../../model/Message');
const Comment = require('../../model/Comment');
const Like = require('../../model/Like');
const Community = require('../../model/Community');
const User = require('../../model/User');
const { publicUser, isMember, isOwner } = require('../../utils/helpers');
const { paginate, notify } = require('./common');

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
        if (recipient && !recipient.isDeleted && recipient.notificationPermission) {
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

        const likedComments = await Like.find({
            user: userId,
            comment: { $in: comments.map((comment) => comment._id) }
        }).select('comment').lean();
        const likedIds = new Set(likedComments.map((like) => like.comment.toString()));

        const data = comments.map((comment) => ({
            _id: comment._id,
            content: comment.content,
            createdAt: comment.createdAt,
            user: publicUser(comment.user),
            likeCount: comment.likes.length,
            likedByMe: likedIds.has(comment._id.toString())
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

