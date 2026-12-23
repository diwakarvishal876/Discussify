const mongoose = require('mongoose');

// used with router.param so a malformed id returns 400 instead of a CastError 500
module.exports = (req, res, next, value) => {
    if (!mongoose.Types.ObjectId.isValid(value)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid id'
        });
    }
    next();
};
