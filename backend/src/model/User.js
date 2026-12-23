const mongoose = require('mongoose');
const { USERNAME_REGEX, isValidEmail } = require('../utils/validator');

const UserSchema = new mongoose.Schema({
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true
    },
    username: {
        type: String,
        required: [true, 'Username is required'],
        unique: true,
        trim: true,
        lowercase: true,
        minlength: [3, 'Username must be at least 3 characters'],
        maxlength: [30, 'Username cannot exceed 30 characters'],
        match: [USERNAME_REGEX, 'Username can only contain letters, numbers and underscores']
    },
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        trim: true,
        lowercase: true,
        validate: [isValidEmail, 'A valid email is required']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        select: false
    },
    bio: {
        type: String,
        default: '',
        trim: true,
        maxlength: [200, 'Bio cannot exceed 200 characters']
    },
    profilePicture: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Media',
        default: null
    },
    role: {
        type: String,
        enum: ['user', 'admin'],
        default: 'user'
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    resetTokenHash: {
        type: String,
        default: null,
        select: false
    },
    resetTokenExpiry: {
        type: Date,
        default: null,
        select: false
    },
    communities: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Community'
    }],
    theme: {
        type: String,
        enum: ['light', 'dark'],
        default: 'light'
    },
    notifications: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Notification'
    }],
    invitationsSend: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Invitation'
    }],
    invitationsReceived: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Invitation'
    }],
    media: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Media'
    }],
    notificationPermission: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true,
    // strict: true,
    // strictQuery: true
});

module.exports = mongoose.model('User', UserSchema);
