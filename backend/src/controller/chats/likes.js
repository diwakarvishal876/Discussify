const mongoose = require('mongoose');
const Comment = require('../../model/Comment');
const Like = require('../../model/Like');
const Community = require('../../model/Community');
const { isMember } = require('../../utils/helpers');
const { notify } = require('./common');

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

