const mongoose = require('mongoose');

const CommunitySchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Community name is required'],
        trim: true,
        unique: true
    },
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Owner is required']
    },
    members: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }],
    messages: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message'
    }],
    description: {
        type: String,
        default: '',
        trim: true,
        maxlength: [500, 'Description cannot exceed 500 characters']
    },
    type: {
        type: String,
        enum: ['public', 'private'],
        default: 'public'
    },
    category: {
        type: String,
        enum: ['general', 'technology', 'gaming', 'music', 'sports', 'education', 'art', 'news', 'other'],
        default: 'general'
    },
    picture: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Media',
        default: null
    },
    reports: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Report'
    }],
    invitations: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Invitation'
    }]
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

CommunitySchema.index({ type: 1, createdAt: -1 });
CommunitySchema.index({ type: 1, category: 1, createdAt: -1 });
CommunitySchema.index({ members: 1, createdAt: -1 });
CommunitySchema.index({ owner: 1 });

module.exports = mongoose.model('Community', CommunitySchema);
