const mongoose = require('mongoose');
const Message = require('../../model/Message');
const Comment = require('../../model/Comment');
const Community = require('../../model/Community');
const Report = require('../../model/Report');
const { publicUser, isMember } = require('../../utils/helpers');
const { paginate } = require('./common');

exports.createReport = async (req, res) => {
    try {
        const { targetType, target, reason } = req.body;
        const userId = req.user._id;

        if (!targetType || !target || !reason) {
            return res.status(400).json({
                success: false,
                message: 'Target type, target and reason are required'
            });
        }

        if (!['message', 'comment'].includes(targetType) || !mongoose.Types.ObjectId.isValid(target)) {
            return res.status(400).json({
                success: false,
                message: 'Target type must be message or comment with a valid id'
            });
        }

        let communityId;
        if (targetType === 'message') {
            const message = await Message.findById(target).select('community').lean();
            if (!message) {
                return res.status(404).json({
                    success: false,
                    message: 'Message not found'
                });
            }
            communityId = message.community;
        } else {
            const comment = await Comment.findById(target).populate('message', 'community').lean();
            if (!comment || !comment.message) {
                return res.status(404).json({
                    success: false,
                    message: 'Comment not found'
                });
            }
            communityId = comment.message.community;
        }

        const community = await Community.findById(communityId);
        if (!community || (community.type === 'private' && !isMember(community, userId))) {
            return res.status(403).json({
                success: false,
                message: 'You cannot report content in this community'
            });
        }

        const report = await Report.create({
            community: communityId,
            reporter: userId,
            targetType,
            target,
            reason
        });

        community.reports.push(report._id);
        await community.save();

        return res.status(201).json({
            success: true,
            message: 'Report submitted successfully',
            data: report
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to submit report',
            error: error.message
        });
    }
};


exports.getCommunityReports = async (req, res) => {
    try {
        const { page, limit, skip } = paginate(req);
        const filter = { community: req.community._id };
        if (req.query.status) filter.status = req.query.status;

        const total = await Report.countDocuments(filter);
        const reports = await Report.find(filter)
            .populate('reporter', 'name username isDeleted')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        return res.status(200).json({
            success: true,
            message: 'Reports fetched successfully',
            data: reports.map((report) => ({ ...report, reporter: publicUser(report.reporter) })),
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch reports',
            error: error.message
        });
    }
};


exports.updateReport = async (req, res) => {
    try {
        const { report } = req.params;
        const { status } = req.body;

        if (!['resolved', 'dismissed'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Status must be resolved or dismissed'
            });
        }

        const existingReport = await Report.findById(report);
        if (!existingReport || existingReport.community.toString() !== req.community._id.toString()) {
            return res.status(404).json({
                success: false,
                message: 'Report not found in this community'
            });
        }

        existingReport.status = status;
        existingReport.handledBy = req.user._id;
        await existingReport.save();

        return res.status(200).json({
            success: true,
            message: 'Report updated successfully',
            data: existingReport
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to update report',
            error: error.message
        });
    }
};

