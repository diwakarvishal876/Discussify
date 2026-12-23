const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');

const authRouter = require('./router/auth');
const userRouter = require('./router/user');
const chatsRouter = require('./router/chats');
const publicRouter = require('./router/public');

const app = express();

// raised limit so base64-encoded media attachments fit in the request body
app.use(express.json({ limit: '10mb' }));

// express 5 leaves req.body undefined when no parser matched the Content-Type,
// which makes every controller that destructures it throw a 500 instead of validating
app.use((req, res, next) => {
    if (req.body === undefined) req.body = {};
    next();
});

app.use(cookieParser());
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));

// uploads are never served statically, they go through an access checked controller
app.use('/api/public', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/user', userRouter);
app.use('/api/chats', chatsRouter);

app.use((req, res) => {
    return res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'Request body is not valid JSON'
        });
    }

    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            success: false,
            message: 'Request body is too large, the limit is 10MB including base64 encoding'
        });
    }

    return res.status(500).json({
        success: false,
        message: err.message || 'Internal server error'
    });
});

module.exports = app;
