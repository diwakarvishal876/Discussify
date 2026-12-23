const mongoose = require('mongoose');
require('dotenv').config();

const dbConnect = () => {
    mongoose.connect(process.env.MONGODB_URL)
        .then(() => console.log('Database connected'))
        .catch((error) => {
            console.error('Database connection failed:', error.message);
            process.exit(1);
        });
};

module.exports = dbConnect;
