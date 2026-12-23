const fs = require('fs');
const Message = require('../../model/Message');
const Community = require('../../model/Community');
const User = require('../../model/User');
const Media = require('../../model/Media');
const { deleteUpload, resolveUpload } = require('../../utils/fileStorage');
const { isMember, isOwner } = require('../../utils/helpers');
const { paginate, mediaInfo } = require('./common');

exports.getUserMedia = async (req, res) => {
    try {
        const userId = req.user._id;
        const { page, limit, skip } = paginate(req);

        const filter = { owner: userId, usage: 'message' };
        const total = await Media.countDocuments(filter);
        const media = await Media.find(filter)
            .populate('community', 'name')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'User media fetched successfully',
            data: media.map((file) => ({ ...mediaInfo(file), community: file.community })),
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch user media',
            error: error.message
        });
    }
};


exports.streamMedia = async (req, res) => {
    try {
        const { media } = req.params;
        const userId = req.user._id;

        const file = await Media.findById(media).select('+filename');
        if (!file) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        // files inside a private community are only served to members, its owner or a site admin
        if (file.community) {
            const community = await Community.findById(file.community).lean();
            if (!community) {
                return res.status(404).json({ success: false, message: 'Media not found' });
            }
            const allowed =
                community.type !== 'private' ||
                isMember(community, userId) ||
                isOwner(community, userId) ||
                req.user.role === 'admin';

            if (!allowed) {
                return res.status(403).json({
                    success: false,
                    message: 'You must be a member of this private community to view this file'
                });
            }
        }

        const filePath = resolveUpload(file.filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: 'File is no longer available'
            });
        }

        res.setHeader('Content-Type', file.mimeType);
        return res.sendFile(filePath);
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch media',
            error: error.message
        });
    }
};


exports.deleteMedia = async (req, res) => {
    try {
        const { media } = req.params;
        const userId = req.user._id;

        const existingMedia = await Media.findById(media).select('+filename');
        if (!existingMedia) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        if (existingMedia.owner.toString() !== userId.toString() && req.user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'You can only delete your own media'
            });
        }

        deleteUpload(existingMedia.filename);
        await Message.findByIdAndUpdate(existingMedia.message, { $pull: { mediaFile: media } });
        await User.findByIdAndUpdate(existingMedia.owner, { $pull: { media: media } });
        await Media.findByIdAndDelete(media);

        return res.status(200).json({
            success: true,
            message: 'Media deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete media',
            error: error.message
        });
    }
};

