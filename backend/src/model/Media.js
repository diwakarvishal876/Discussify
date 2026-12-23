const mongoose = require('mongoose');

const MediaSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Media name is required'],
        trim: true,
        maxlength: [255, 'Media name cannot exceed 255 characters']
    },
    size: {
        type: Number,
        required: [true, 'Media size is required'],
        min: [0, 'Media size cannot be negative']
    },
    filename: {
        type: String,
        required: [true, 'Stored filename is required'],
        select: false
    },
    mimeType: {
        type: String,
        required: [true, 'Mime type is required']
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'User is required']
    },
    message: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message',
        default: null
    },
    community: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Community',
        default: null
    },
    content: {
        type: String,
        trim: true,
        maxlength: [1000, 'Content message cannot exceed 1000 characters']
    },
    usage: {
        type: String,
        enum: ['message', 'avatar', 'communityPicture'],
        default: 'message'
    }
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

MediaSchema.index({ owner: 1, usage: 1, createdAt: -1 });
MediaSchema.index({ community: 1 });
MediaSchema.index({ message: 1 });

module.exports = mongoose.model('Media', MediaSchema);
