const fs = require('fs');
const Media = require('../../model/Media');
const { resolveUpload } = require('../../utils/fileStorage');
const { loadPublicCommunity } = require('./common');

exports.streamPublicMedia = async (req, res) => {
    try {
        const file = await Media.findById(req.params.media).select('+filename');
        if (!file || !file.community) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
        }

        const community = await loadPublicCommunity(file.community);
        if (!community) {
            return res.status(404).json({
                success: false,
                message: 'Media not found'
            });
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
