const Notification = require('../../model/Notification');
const User = require('../../model/User');
const { paginate } = require('../../utils/pagination');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const mediaInfo = (media) => ({
    _id: media._id,
    name: media.name,
    size: media.size,
    mimeType: media.mimeType,
    caption: media.content,
    url: `/api/chats/media/${media._id}/file`
});

const notify = async (recipient, triggeredBy, content) => {
    if (recipient.toString() === triggeredBy.toString()) return;
    const notification = await Notification.create({ recipient, triggeredBy, content });
    await User.findByIdAndUpdate(recipient, { $push: { notifications: notification._id } });
};

module.exports = { paginate, escapeRegex, mediaInfo, notify };
