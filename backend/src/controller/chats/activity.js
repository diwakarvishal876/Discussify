const Message = require('../../model/Message');
const Comment = require('../../model/Comment');
const Like = require('../../model/Like');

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
