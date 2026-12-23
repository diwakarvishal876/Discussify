const nodemailer = require('nodemailer');

let transporter = null;

console.log('SMTP setting loaded:', {
    host: Boolean(process.env.SMTP_HOST),
    user: Boolean(process.env.SMTP_USER),
    pass: Boolean(process.env.SMTP_PASS)
});
// without SMTP credentials the mail is logged instead, so the app still runs locally
if (process.env.SMTP_HOST && process.env.SMTP_USER) {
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
    console.log(text);
    if (!transporter) {
        console.log(`[mail disabled] to=${to} subject=${subject}\n${text}`);
        return;
    }

    try {
        await transporter.sendMail({
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            to,
            subject,
            text
        });
    } catch (error) {
        console.error('Unable to send email:', error.message, error.stack);
    }
};

module.exports = { sendMail };
