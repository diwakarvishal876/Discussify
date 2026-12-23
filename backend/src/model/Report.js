const mongoose = require('mongoose');

const ReportSchema = new mongoose.Schema({
    community: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Community',
        required: [true, 'Community is required']
    },
    reporter: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Reporter is required']
    },
    targetType: {
        type: String,
        enum: ['message', 'comment'],
        required: [true, 'Target type is required']
    },
    target: {
        type: mongoose.Schema.Types.ObjectId,
        required: [true, 'Target is required']
    },
    reason: {
        type: String,
        required: [true, 'Reason is required'],
        trim: true,
        maxlength: [500, 'Reason cannot exceed 500 characters']
    },
    status: {
        type: String,
        enum: ['pending', 'resolved', 'dismissed'],
        default: 'pending'
    },
    handledBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    }
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

module.exports = mongoose.model('Report', ReportSchema);
