const test = require('node:test');
const assert = require('node:assert/strict');
const { mock } = require('node:test');

const Media = require('../src/model/Media');
const Community = require('../src/model/Community');
const User = require('../src/model/User');
const Invitation = require('../src/model/Invitation');
const Message = require('../src/model/Message');
const Comment = require('../src/model/Comment');
const Like = require('../src/model/Like');
const Report = require('../src/model/Report');
const { streamMedia } = require('../src/controller/chats/media');
const { browsePublicCommunities } = require('../src/controller/public/communities');
const { updateNotificationSetting } = require('../src/controller/user/notifications');
const { deleteCommunityWithContent } = require('../src/services/communityCleanup');
const nodemailer = require('nodemailer');

const response = () => ({
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});

test('media from a deleted community is not served', async (t) => {
    t.mock.method(Media, 'findById', () => ({ select: async () => ({ community: 'missing', filename: 'file.png' }) }));
    t.mock.method(Community, 'findById', () => ({ lean: async () => null }));
    const res = response();
    await streamMedia({ params: { media: 'media-id' }, user: { _id: 'user-id', role: 'user' } }, res);
    assert.equal(res.statusCode, 404);
    assert.equal(res.body.message, 'Media not found');
});

test('public search treats regex characters literally', async (t) => {
    let pipeline;
    t.mock.method(Community, 'countDocuments', async () => 0);
    t.mock.method(Community, 'aggregate', async (value) => { pipeline = value; return []; });
    const res = response();
    await browsePublicCommunities({ query: { search: 'a(b).*' } }, res);
    assert.equal(res.statusCode, 200);
    const expression = new RegExp(pipeline[0].$match.name.$regex);
    assert.equal(expression.test('a(b).*'), true);
    assert.equal(expression.test('axbzzz'), false);
});

test('notification setting responds only after saving', async (t) => {
    let finishSave;
    const user = {
        notificationPermission: true,
        save: () => new Promise((resolve) => { finishSave = resolve; })
    };
    t.mock.method(User, 'findById', async () => user);
    const res = response();
    const pending = updateNotificationSetting({ user: { _id: 'user-id' } }, res);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(res.statusCode, null);
    finishSave();
    await pending;
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.notificationPermission, false);
});

test('community cleanup removes content and user references', async (t) => {
    t.mock.method(Media, 'find', () => ({ select: async () => [{ _id: 'media-id', filename: 'missing.png' }] }));
    t.mock.method(Invitation, 'find', () => ({ distinct: async () => ['invitation-id'] }));
    t.mock.method(Message, 'find', () => ({ distinct: async () => ['message-id'] }));
    t.mock.method(Comment, 'find', () => ({ distinct: async () => ['comment-id'] }));
    for (const model of [Like, Comment, Message, Media, Invitation, Report]) {
        t.mock.method(model, 'deleteMany', async () => {});
    }
    let userUpdate;
    t.mock.method(User, 'updateMany', async (filter, update) => { userUpdate = { filter, update }; });
    let deletedCommunity;
    t.mock.method(Community, 'findByIdAndDelete', async (id) => { deletedCommunity = id; });

    await deleteCommunityWithContent('community-id');
    assert.equal(deletedCommunity, 'community-id');
    assert.deepEqual(userUpdate.update.$pull.media.$in, ['media-id']);
    assert.deepEqual(userUpdate.update.$pull.invitationsReceived.$in, ['invitation-id']);
    assert.deepEqual(userUpdate.update.$pull.invitationsSend.$in, ['invitation-id']);
    assert.equal(userUpdate.update.$pull.communities, 'community-id');
});

test('mail delivery failure propagates without logging message content', async (t) => {
    const previous = {
        host: process.env.SMTP_HOST,
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    };
    t.after(() => {
        for (const [key, value] of Object.entries({ SMTP_HOST: previous.host, SMTP_USER: previous.user, SMTP_PASS: previous.pass })) {
            if (value === undefined) delete process.env[key];
            else process.env[key] = value;
        }
        delete require.cache[require.resolve('../src/utils/mailer')];
    });
    process.env.SMTP_HOST = 'smtp.example.test';
    process.env.SMTP_USER = 'user@example.test';
    process.env.SMTP_PASS = 'test-password';
    t.mock.method(nodemailer, 'createTransport', () => ({
        verify: async () => {},
        sendMail: async () => { throw new Error('delivery failed'); }
    }));
    const logs = [];
    t.mock.method(console, 'log', (...args) => { logs.push(args.join(' ')); });
    delete require.cache[require.resolve('../src/utils/mailer')];
    const { sendMail } = require('../src/utils/mailer');
    await assert.rejects(sendMail({ to: 'recipient@example.test', subject: 'Reset', text: 'secret-reset-token' }), /delivery failed/);
    assert.equal(logs.some((line) => line.includes('secret-reset-token')), false);
});
