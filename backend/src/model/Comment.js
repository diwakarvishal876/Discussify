const mongoose = require('mongoose');

const CommentSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User is required']
    },
    message: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        required: [true, 'Message is required']
    },
    content: {
        type: String,
        required: [true, 'Comment content is required'],
        trim: true,
        maxlength: [500, 'Comment content cannot exceed 500 characters']
    },
    likes: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Like'
    }]
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

module.exports = mongoose.model('Comment', CommentSchema);
