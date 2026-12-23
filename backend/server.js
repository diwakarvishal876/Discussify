require('dotenv').config();
const app = require('./src/app');
const dbConnect = require('./src/config/dbConnect');

const PORT = process.env.PORT || 4000;

dbConnect();

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
