const mongoose = require('mongoose');

const LikeSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User is required']
    },
    comment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Comment',
        required: [true, 'Comment is required']
    }
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

LikeSchema.index({ user: 1, comment: 1 });
LikeSchema.index({ comment: 1 });

module.exports = mongoose.model('Like', LikeSchema);
