require('dotenv').config();

const bcrypt = require('bcrypt');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../src/model/User');
const Community = require('../src/model/Community');
const Message = require('../src/model/Message');
const Comment = require('../src/model/Comment');
const Like = require('../src/model/Like');
const Invitation = require('../src/model/Invitation');
const Notification = require('../src/model/Notification');
const Report = require('../src/model/Report');

const demoPeople = [
    { name: 'Maya Chen', username: 'maya_demo' },
    { name: 'Arjun Rao', username: 'arjun_demo' },
    { name: 'Noor Khan', username: 'noor_demo' }
];

const communityData = [
    {
        name: 'Frontend Forge', category: 'technology', owner: 'you',
        members: ['you', 'maya_demo', 'arjun_demo'],
        description: 'A practical space for UI ideas, web development, and the little details that make products feel good.'
    },
    {
        name: 'The Creative Break', category: 'art', owner: 'maya_demo',
        members: ['maya_demo', 'you', 'noor_demo'],
        description: 'Share work in progress, trade inspiration, and make room for creative experiments.'
    },
    {
        name: 'Weekend Game Club', category: 'gaming', owner: 'arjun_demo',
        members: ['arjun_demo', 'you', 'maya_demo'],
        description: 'Cozy game recommendations, memorable moments, and good company for the weekend.'
    },
    {
        name: 'Soundcheck Society', category: 'music', owner: 'noor_demo',
        members: ['noor_demo', 'maya_demo'],
        description: 'New finds, old favorites, and conversations about the music that stays with us.'
    },
    {
        name: 'Study Circle', category: 'education', owner: 'maya_demo',
        members: ['maya_demo', 'arjun_demo'],
        description: 'A calm corner for learning goals, helpful resources, and questions worth asking.'
    },
    {
        name: 'Design Crit Circle', category: 'art', type: 'private', owner: 'noor_demo',
        members: ['noor_demo', 'maya_demo'],
        description: 'A small private group for thoughtful feedback on work in progress.'
    }
];

const discussions = [
    ['Frontend Forge', 'maya_demo', 'What is one tiny interaction that made an app feel unexpectedly delightful? I am collecting examples for a design review.', 4],
    ['Frontend Forge', 'arjun_demo', 'I have been simplifying a dashboard this week. What do you remove first when a screen starts to feel crowded?', 2],
    ['Frontend Forge', 'maya_demo', 'Sharing a quick reminder: accessible focus states make keyboard navigation much easier. What patterns have worked well for your projects?', 1],
    ['The Creative Break', 'noor_demo', 'A ten-minute sketch before work has helped me create without overthinking. Does anyone else have a small creative ritual?', 5],
    ['The Creative Break', 'maya_demo', 'This week’s prompt: make something using only two colors. Tell us what you chose and why.', 1],
    ['Weekend Game Club', 'arjun_demo', 'What game do you return to when you want to relax for an hour?', 3],
    ['Weekend Game Club', 'maya_demo', 'Looking for a co-op game that is easy to pick up. Any favorites for a quiet weekend?', 1],
    ['Soundcheck Society', 'noor_demo', 'Which album has been on repeat for you lately? I am looking for something new to hear on my commute.', 2],
    ['Soundcheck Society', 'maya_demo', 'I love finding songs through friends. Share one track you would put on a community playlist.', 1],
    ['Study Circle', 'arjun_demo', 'What is one learning habit you have actually managed to keep?', 2],
    ['Design Crit Circle', 'noor_demo', 'Welcome! Share one thing you are making and the kind of feedback that would help.', 1]
];

const replies = [
    [0, 'arjun_demo', 'A button that confirms an action without interrupting the whole flow. Subtle, but reassuring.'],
    [1, 'maya_demo', 'I start by removing repeated labels and grouping related actions. That usually reveals the real priority.'],
    [3, 'maya_demo', 'I put on the same playlist and sketch for a few minutes. It makes starting feel less intimidating.'],
    [4, 'noor_demo', 'I chose coral and dark blue. The contrast made even a simple shape feel lively.'],
    [5, 'maya_demo', 'A Short Hike is my comfort pick. It is easy to revisit and always makes me smile.'],
    [6, 'arjun_demo', 'Try Overcooked if you enjoy a little chaos with your co-op sessions.'],
    [7, 'maya_demo', 'I keep going back to mellow instrumentals while I work. I need a new favorite too.'],
    [9, 'maya_demo', 'A short daily review works better for me than one long session at the end of the week.']
];

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function getDemoUser(person) {
    const email = `${person.username}@example.invalid`;
    const existing = await User.findOne({ username: person.username });
    if (existing) {
        if (existing.email !== email) throw new Error(`Username ${person.username} belongs to another account`);
        return existing;
    }
    const password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
    return User.create({ ...person, email, password });
}

async function getCommunity(data, people) {
    let community = await Community.findOne({ name: data.name });
    if (community && community.owner.toString() !== people[data.owner]._id.toString()) {
        throw new Error(`Community ${data.name} already belongs to another owner`);
    }
    if (!community) {
        community = await Community.create({
            name: data.name, description: data.description, category: data.category,
            type: data.type || 'public', owner: people[data.owner]._id,
            members: data.members.map((key) => people[key]._id)
        });
    }
    await Community.updateOne({ _id: community._id }, {
        $addToSet: { members: { $each: data.members.map((key) => people[key]._id) } }
    });
    for (const key of data.members) {
        await User.updateOne({ _id: people[key]._id }, { $addToSet: { communities: community._id } });
    }
    return community;
}

async function addMessage(community, author, content, age) {
    let message = await Message.findOne({ community: community._id, user: author._id, content });
    if (!message) message = await Message.create({ community: community._id, user: author._id, content, createdAt: daysAgo(age) });
    await Community.updateOne({ _id: community._id }, { $addToSet: { messages: message._id } });
    return message;
}

async function addComment(message, author, content) {
    let comment = await Comment.findOne({ message: message._id, user: author._id, content });
    if (!comment) comment = await Comment.create({ message: message._id, user: author._id, content, createdAt: new Date(message.createdAt.getTime() + 60 * 60 * 1000) });
    await Message.updateOne({ _id: message._id }, { $addToSet: { comments: comment._id } });
    return comment;
}

async function addLike(comment, author) {
    let like = await Like.findOne({ comment: comment._id, user: author._id });
    if (!like) like = await Like.create({ comment: comment._id, user: author._id });
    await Comment.updateOne({ _id: comment._id }, { $addToSet: { likes: like._id } });
}

async function addNotification(recipient, actor, content) {
    let notification = await Notification.findOne({ recipient: recipient._id, triggeredBy: actor._id, content });
    if (!notification) notification = await Notification.create({ recipient: recipient._id, triggeredBy: actor._id, content });
    await User.updateOne({ _id: recipient._id }, { $addToSet: { notifications: notification._id } });
}

async function main() {
    if (!process.env.MONGODB_URL) throw new Error('MONGODB_URL is required');
    await mongoose.connect(process.env.MONGODB_URL);
    const activeUsers = await User.find({ isDeleted: false, username: { $nin: demoPeople.map((person) => person.username) } }).select('_id name username');
    const selected = process.argv[2]
        ? activeUsers.find((user) => user.username === process.argv[2])
        : activeUsers.length === 1 ? activeUsers[0] : null;
    if (!selected) throw new Error('Pass the username to seed for, for example: npm run seed:demo -- vishal');

    const people = { you: selected };
    for (const person of demoPeople) people[person.username] = await getDemoUser(person);

    const communities = {};
    for (const data of communityData) communities[data.name] = await getCommunity(data, people);

    const messages = [];
    for (const [name, author, content, age] of discussions) {
        messages.push(await addMessage(communities[name], people[author], content, age));
    }

    const comments = [];
    for (const [index, author, content] of replies) {
        comments.push(await addComment(messages[index], people[author], content));
    }
    await addLike(comments[0], people.maya_demo);
    await addLike(comments[1], people.arjun_demo);
    await addLike(comments[2], people.noor_demo);
    await addLike(comments[4], people.arjun_demo);
    await addLike(comments[7], people.arjun_demo);

    const privateCommunity = communities['Design Crit Circle'];
    let invitation = await Invitation.findOne({ receiver: selected._id, community: privateCommunity._id });
    if (!invitation) invitation = await Invitation.create({ sender: people.noor_demo._id, receiver: selected._id, community: privateCommunity._id });
    await User.updateOne({ _id: selected._id }, { $addToSet: { invitationsReceived: invitation._id } });
    await User.updateOne({ _id: people.noor_demo._id }, { $addToSet: { invitationsSend: invitation._id } });
    await Community.updateOne({ _id: privateCommunity._id }, { $addToSet: { invitations: invitation._id } });

    await addNotification(selected, people.maya_demo, 'Demo update: Maya shared a new discussion in Frontend Forge.');
    await addNotification(selected, people.arjun_demo, 'Demo update: Arjun started a conversation in Weekend Game Club.');
    await addNotification(selected, people.noor_demo, 'Demo invitation: Noor invited you to Design Crit Circle.');

    let report = await Report.findOne({ community: communities['Frontend Forge']._id, reporter: people.arjun_demo._id, target: messages[0]._id });
    if (!report) report = await Report.create({ community: communities['Frontend Forge']._id, reporter: people.arjun_demo._id, targetType: 'message', target: messages[0]._id, reason: 'Demo report for trying the moderation workflow.' });
    await Community.updateOne({ _id: communities['Frontend Forge']._id }, { $addToSet: { reports: report._id } });

    console.log(`Demo data ready for @${selected.username}: ${communityData.length} communities, ${discussions.length} discussions, ${replies.length} comments, 1 invitation.`);
}

main().catch((error) => {
    console.error('Demo seed failed:', error.message);
    process.exitCode = 1;
}).finally(() => mongoose.disconnect());
