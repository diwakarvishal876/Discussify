const paginate = (req) => {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    return { page, limit, skip: (page - 1) * limit };
};

module.exports = { paginate };
