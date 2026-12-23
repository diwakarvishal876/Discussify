const Community = require('../../model/Community');
const { loadPublicCommunity } = require('./common');

exports.browsePublicCommunities = async (req, res) => {
    try {
        const page = Math.max(Number(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
        const { category, sort, search } = req.query;
        console.log(req.query)

        const filter = { type: 'public' };
        if (category) filter.category = category;

        if (search) {
            filter.name = { $regex: search, $options: "i" }
        }

        console.log(filter)

        const order =
            sort === 'oldest' ? { createdAt: 1 }
                : sort === 'active' ? { discussionCount: -1 }
                    : { createdAt: -1 };

        const total = await Community.countDocuments(filter);
        const communities = await Community.aggregate([
            { $match: filter },
            { $addFields: { discussionCount: { $size: '$messages' } } },
            { $sort: order },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $project: { name: 1, category: 1, createdAt: 1, discussionCount: 1 } }
        ]);

        return res.status(200).json({
            success: true,
            message: 'Public communities fetched successfully',
            data: communities,
            page,
            totalPages: Math.ceil(total / limit),
            total
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch public communities',
            error: error.message
        });
    }
};

// read only detail for logged out visitors, the member list stays private

exports.getPublicCommunity = async (req, res) => {
    try {
        const community = await loadPublicCommunity(req.params.community);
        if (!community) {
            return res.status(404).json({
                success: false,
                message: 'Community not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Community fetched successfully',
            data: {
                _id: community._id,
                name: community.name,
                description: community.description,
                category: community.category,
                type: community.type,
                picture: community.picture,
                createdAt: community.createdAt,
                memberCount: (community.members || []).length,
                messageCount: (community.messages || []).length
            }
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server Error, unable to fetch community',
            error: error.message
        });
    }
};
