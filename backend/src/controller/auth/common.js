const crypto = require('crypto');

const OTP_TTL_MINUTES = 10;
const RESET_TTL_MINUTES = 30;
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

module.exports = { OTP_TTL_MINUTES, RESET_TTL_MINUTES, hash };
