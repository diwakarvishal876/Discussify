const nodemailer = require('nodemailer');

let transporter = null;

console.log('SMTP setting loaded:', {
    host: Boolean(process.env.SMTP_HOST),
    user: Boolean(process.env.SMTP_USER),
    pass: Boolean(process.env.SMTP_PASS)
});
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    });
    transporter.verify()
        .then(() => console.log('SMTP connection and login is OK'))
        .catch(err => console.error('SMTP check failed:', err.message));
}

const sendMail = async ({ to, subject, text }) => {
    if (!transporter) {
        throw new Error('SMTP is not configured');
    }

    return transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject,
        text
    });
};

module.exports = { sendMail };
