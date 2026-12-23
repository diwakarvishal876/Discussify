const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');

const ALLOWED = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif'
};

const MAX_BYTES = 5 * 1024 * 1024;

// accepts { name, mimeType, data } where data is base64, optionally a data URI
const saveUpload = (file) => {
    if (!file || !file.name || !file.mimeType || !file.data) {
        return { error: 'Media name, mimeType and data are required' };
    }

    const extension = ALLOWED[file.mimeType];
    if (!extension) {
        return { error: 'Only JPEG, PNG, WebP and GIF images are allowed' };
    }

    const base64 = String(file.data).split(',').pop();
    const buffer = Buffer.from(base64, 'base64');

    if (buffer.length === 0) {
        return { error: 'Uploaded file is empty' };
    }
    if (buffer.length > MAX_BYTES) {
        return { error: 'File is larger than the 5 MB limit' };
    }

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = crypto.randomUUID() + extension;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

    return { filename, size: buffer.length };
};

const deleteUpload = (filename) => {
    if (!filename) return;
    const filePath = path.join(UPLOADS_DIR, path.basename(filename));
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
};

// basename guards against a stored value trying to escape the uploads folder
const resolveUpload = (filename) => path.join(UPLOADS_DIR, path.basename(filename));

module.exports = { saveUpload, deleteUpload, resolveUpload, UPLOADS_DIR };
