const Message = require('../../model/Message');
const Comment = require('../../model/Comment');
const Like = require('../../model/Like');
const Community = require('../../model/Community');
const User = require('../../model/User');
const Media = require('../../model/Media');
const Invitation = require('../../model/Invitation');
const Report = require('../../model/Report');
const { saveUpload, deleteUpload } = require('../../utils/fileStorage');
const { publicUser, isMember } = require('../../utils/helpers');
const { paginate, escapeRegex, mediaInfo } = require('./common');

exports.createCommunity = async (req, res) => {
    try {
        const { name, description, type, category } = req.body;
        const userId = req.user._id;

        if (!name) {
            return res.status(400).json({
                success: false,
                message: 'Community name is required'
            });
        }

        const community = await Community.create({
            name,
            description,
            type,
            category,
            owner: userId,
            members: [userId]
        });

        await User.findByIdAndUpdate(userId, { $push: { communities: community._id } });

        return res.status(201).json({
            success: true,
            message: 'Community created successfully',
            data: community
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'A community with this name already exists'
            });
        }
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to create community',
            error: error.message
        });
    }
};

// public community browsing lives at GET /api/public/communities so there is one contract


exports.searchCommunity = async (req, res) => {
    try {
        const { query, type } = req.query;
        const { page, limit, skip } = paginate(req);

        if (!query || !type) {
            return res.status(400).json({
                success: false,
                message: 'Search query and type are required'
            });
        }

        const filter = { type: 'public' };
        if (type === 'owner') {
            const owners = await User.find({
                username: { $regex: escapeRegex(query), $options: 'i' },
                isDeleted: false
            }).select('_id');
            filter.owner = { $in: owners.map((owner) => owner._id) };
        } else if (type === 'name') {
            filter.name = { $regex: escapeRegex(query), $options: 'i' };
        } else {
            return res.status(400).json({
                success: false,
                message: "Type must be either 'name' or 'owner'"
            });
        }

        const total = await Community.countDocuments(filter);
        const communities = await Community.find(filter)
            .select('name description category picture createdAt members messages')
            .populate('owner', 'name username')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Communities fetched successfully',
            data: communities,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to search communities',
            error: error.message
        });
    }
};


exports.getUserCommunities = async (req, res) => {
    try {
        const { page, limit, skip } = paginate(req);

        const filter = { members: req.user._id };
        const total = await Community.countDocuments(filter);
        const communities = await Community.find(filter)
            // owner is included so the client can label each community as owner or member
            .select('name description type category picture createdAt owner')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'User communities fetched successfully',
            data: communities,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch user communities',
            error: error.message
        });
    }
};


exports.getCommunityDetails = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;

        const existingCommunity = await Community.findById(community)
            .populate('owner', 'name username isDeleted')
            .populate('members', 'name username isDeleted')
            .lean();

        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (existingCommunity.type === 'private' && !isMember(existingCommunity, userId)) {
            return res.status(403).json({
                success: false,
                message: 'You must be a member of this private community to view its details'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Community details fetched successfully',
            data: {
                ...existingCommunity,
                owner: publicUser(existingCommunity.owner),
                members: existingCommunity.members.map(publicUser)
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch community details',
            error: error.message
        });
    }
};


exports.updateCommunity = async (req, res) => {
    try {
        const { name, description, type, category } = req.body;
        const existingCommunity = req.community;

        if (name) existingCommunity.name = name;
        if (description !== undefined) existingCommunity.description = description;
        if (type) existingCommunity.type = type;
        if (category) existingCommunity.category = category;
        await existingCommunity.save();

        return res.status(200).json({
            success: true,
            message: 'Community updated successfully',
            data: existingCommunity
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'A community with this name already exists'
            });
        }
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update community',
            error: error.message
        });
    }
};


exports.updateCommunityPicture = async (req, res) => {
    try {
        const existingCommunity = req.community;
        const { file } = req.body;

        const stored = saveUpload(file);
        if (stored.error) {
            return res.status(400).json({
                success: false,
                message: stored.error
            });
        }

        const media = await Media.create({
            name: file.name,
            size: stored.size,
            filename: stored.filename,
            mimeType: file.mimeType,
            owner: req.user._id,
            community: existingCommunity._id,
            usage: 'communityPicture'
        });

        const previous = await Media.findById(existingCommunity.picture).select('+filename');
        existingCommunity.picture = media._id;
        await existingCommunity.save();

        if (previous) {
            deleteUpload(previous.filename);
            await Media.findByIdAndDelete(previous._id);
        }

        return res.status(200).json({
            success: true,
            message: 'Community picture updated successfully',
            data: mediaInfo(media)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update community picture',
            error: error.message
        });
    }
};


exports.deleteCommunity = async (req, res) => {
    try {
        const { community } = req.params;

        const files = await Media.find({ community }).select('+filename');
        files.forEach((file) => deleteUpload(file.filename));

        const messageIds = await Message.find({ community }).distinct('_id');
        const commentIds = await Comment.find({ message: { $in: messageIds } }).distinct('_id');

        await Like.deleteMany({ comment: { $in: commentIds } });
        await Comment.deleteMany({ message: { $in: messageIds } });
        await Message.deleteMany({ community });
        await Media.deleteMany({ community });
        await Invitation.deleteMany({ community });
        await Report.deleteMany({ community });
        await Community.findByIdAndDelete(community);
        await User.updateMany({ communities: community }, { $pull: { communities: community } });

        return res.status(200).json({
            success: true,
            message: 'Community deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to delete community',
            error: error.message
        });
    }
};
