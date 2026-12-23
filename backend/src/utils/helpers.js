// shapes user documents for API responses so passwords and tokens never leak
const publicUser = (user) => {
    if (!user) return null;
    if (user.isDeleted) {
        return { _id: user._id, name: 'Unknown User', username: null, profilePicture: null };
    }
    return {
        _id: user._id,
        name: user.name,
        username: user.username,
        bio: user.bio,
        profilePicture: user.profilePicture
    };
};

const privateUser = (user) => ({
    ...publicUser(user),
    notificationPermission: user.notificationPermission,
    email: user.email,
    theme: user.theme,
    role: user.role,
    createdAt: user.createdAt
});

const isMember = (community, userId) =>
    community.members.some((member) => (member._id || member).toString() === userId.toString());

const isOwner = (community, userId) =>
    (community.owner._id || community.owner).toString() === userId.toString();

module.exports = { publicUser, privateUser, isMember, isOwner };
