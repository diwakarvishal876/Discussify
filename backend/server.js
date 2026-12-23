require('dotenv').config();

if (!process.env.JWT_SECRET || !process.env.MONGODB_URL) {
    console.error('JWT_SECRET and MONGODB_URL must be set in the backend environment');
    process.exit(1);
}

const app = require('./src/app');
const dbConnect = require('./src/config/dbConnect');

const PORT = process.env.PORT || 4000;

dbConnect();

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
