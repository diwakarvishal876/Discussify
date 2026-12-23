const mongoose = require('mongoose');

const InvitationSchema = new mongoose.Schema({
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Sender is required']
    },
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Receiver is required']
    },
    community: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Community',
        required: [true, 'Community is required']
    }
}, {
    timestamps: true,
    strict: true,
    strictQuery: true
});

module.exports = mongoose.model('Invitation', InvitationSchema);
