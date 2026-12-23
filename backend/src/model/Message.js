const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
    content: {
        type: String,
        required: [true, 'Message content is required'],
        trim: true,
        maxlength: [1000, 'Message content cannot exceed 1000 characters']
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Sender is required']
    },
    community: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Community',
        required: [true, 'Community is required']
    },
    mediaFile: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Media'
    }],
    comments: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Comment'
    }]
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

MessageSchema.index({ community: 1, createdAt: -1 });
MessageSchema.index({ user: 1 });

module.exports = mongoose.model('Message', MessageSchema);
