const mongoose = require('mongoose');
const Community = require('../../model/Community');
const User = require('../../model/User');
const { isMember, isOwner } = require('../../utils/helpers');

exports.joinCommunity = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;

        const existingCommunity = await Community.findById(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (existingCommunity.type !== 'public') {
            return res.status(403).json({
                success: false,
                message: 'This community is private, you need an invitation to join'
            });
        }

        if (isMember(existingCommunity, userId)) {
            return res.status(400).json({
                success: false,
                message: 'You are already a member of this community'
            });
        }

        existingCommunity.members.push(userId);
        await existingCommunity.save();
        await User.findByIdAndUpdate(userId, { $addToSet: { communities: community } });

        return res.status(200).json({
            success: true,
            message: 'Joined community successfully',
            data: existingCommunity
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to join community',
            error: error.message
        });
    }
};


exports.leaveCommunity = async (req, res) => {
    try {
        const { community } = req.params;
        const userId = req.user._id;

        const existingCommunity = await Community.findById(community);
        if (!existingCommunity) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        if (isOwner(existingCommunity, userId)) {
            return res.status(400).json({
                success: false,
                message: 'Owner cannot leave the community, delete it instead'
            });
        }

        existingCommunity.members = existingCommunity.members.filter(
            (id) => id.toString() !== userId.toString()
        );
        await existingCommunity.save();
        await User.findByIdAndUpdate(userId, { $pull: { communities: community } });

        return res.status(200).json({
            success: true,
            message: 'Left community successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to leave community',
            error: error.message
        });
    }
};


exports.removeMember = async (req, res) => {
    try {
        const { member } = req.body;
        const existingCommunity = req.community;

        if (!member || !mongoose.Types.ObjectId.isValid(member)) {
            return res.status(400).json({
                success: false,
                message: 'A valid member id is required'
            });
        }

        if (isOwner(existingCommunity, member)) {
            return res.status(400).json({
                success: false,
                message: 'Owner cannot be removed from the community'
            });
        }

        existingCommunity.members = existingCommunity.members.filter(
            (id) => id.toString() !== member.toString()
        );
        await existingCommunity.save();
        await User.findByIdAndUpdate(member, { $pull: { communities: existingCommunity._id } });

        return res.status(200).json({
            success: true,
            message: 'Member removed successfully'
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to remove member',
            error: error.message
        });
    }
};

