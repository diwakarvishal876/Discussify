const fs = require('fs');
const path = require('path');

const image = { name: 'photo.png', mimeType: 'image/png', data: '{{base64Image}}' };
const paging = { page: '1', limit: '10' };

const groups = [
  ['Public', [
    ['GET', '/api/public/communities', 'Browse communities', null, { ...paging, category: 'general', sort: 'newest', search: '' }, 'No login required. sort: newest, oldest, or active. category and search are optional. Search is literal and limited to 100 characters.'],
    ['GET', '/api/public/communities/{{communityId}}', 'Public community', null, null, 'Only public communities are visible.'],
    ['GET', '/api/public/communities/{{communityId}}/messages', 'Public messages', null, paging],
    ['GET', '/api/public/messages/{{messageId}}/comments', 'Public comments', null, paging],
    ['GET', '/api/public/media/{{mediaId}}/file', 'Public media file', null, null, 'Returns image bytes for media in a public community.']
  ]],
  ['Auth', [
    ['POST', '/api/auth/send-otp', 'Send signup OTP', { email: 'alex@example.com' }, null, 'Sends a six digit code; it expires after 10 minutes.'],
    ['POST', '/api/auth/signup', 'Sign up', { name: 'Alex Doe', username: 'alex_doe', email: 'alex@example.com', password: 'StrongPassword123!', otp: '123456', bio: 'Hello!' }, null, 'Use the code from Send signup OTP. bio is optional.'],
    ['POST', '/api/auth/login', 'Log in', { email: 'alex@example.com', password: 'StrongPassword123!' }, null, 'Sets an HTTP-only token cookie. Postman stores and sends it automatically when the cookie jar is enabled.'],
    ['GET', '/api/auth/auto-login', 'Check login', null, null, 'Requires the login cookie.'],
    ['POST', '/api/auth/logout', 'Log out', null, null, 'Clears the login cookie.'],
    ['POST', '/api/auth/forgot-password', 'Request password reset', { email: 'alex@example.com' }, null, 'Sends a reset link if the email exists. The token expires after 30 minutes.'],
    ['POST', '/api/auth/reset-password', 'Reset password', { email: 'alex@example.com', token: '{{resetToken}}', password: 'NewStrongPassword123!' }],
    ['GET', '/api/auth/me', 'Get my profile'],
    ['PUT', '/api/auth/me', 'Update my profile', { name: 'Alex Doe', username: 'alex_doe', bio: 'Updated bio', theme: 'dark' }, null, 'All body fields are optional; supply at least one. theme: light or dark.'],
    ['PUT', '/api/auth/me/picture', 'Update profile picture', { file: image }, null, 'JSON image object; JPEG, PNG, WebP, or GIF; up to 5 MB decoded. data is base64 or a data URI.'],
    ['DELETE', '/api/auth/me', 'Delete my account', null, null, 'Permanently deletes the account and related data.']
  ]],
  ['User', [
    ['GET', '/api/user/notifications', 'List notifications', null, paging],
    ['PATCH', '/api/user/update_notification_setting', 'Toggle notification setting', null, null, 'No request body; flips the current notificationPermission value.'],
    ['PATCH', '/api/user/notifications/read', 'Mark all notifications read'],
    ['PATCH', '/api/user/notifications/{{notificationId}}/read', 'Mark notification read'],
    ['DELETE', '/api/user/notifications', 'Clear notifications'],
    ['DELETE', '/api/user/notifications/{{notificationId}}', 'Delete notification'],
    ['GET', '/api/user/invitations', 'List received invitations'],
    ['POST', '/api/user/invitations', 'Send invitation', { username: 'jane_doe', community: '{{communityId}}' }, null, 'Private communities: owner or admin only. Public communities: members can invite.'],
    ['POST', '/api/user/invitations/accept', 'Accept invitation', { invitation: '{{invitationId}}' }, null, 'The logged-in user must be the receiver.'],
    ['DELETE', '/api/user/invitations/{{invitationId}}', 'Decline invitation']
  ]],
  ['Chats / Communities', [
    ['POST', '/api/chats/communities', 'Create community', { name: 'General Chat', description: 'A place to talk', type: 'public', category: 'general' }, null, 'name is required. type: public or private. category: general, technology, gaming, music, sports, education, art, news, or other.'],
    ['GET', '/api/chats/communities', 'My communities', null, paging],
    ['GET', '/api/chats/communities/search', 'Search communities', null, { query: 'general', type: 'name', ...paging }, 'query and type are required. type: name or owner. Searches public communities.'],
    ['GET', '/api/chats/communities/{{communityId}}', 'Community details'],
    ['PUT', '/api/chats/communities/{{communityId}}', 'Update community', { name: 'General Chat', description: 'Updated description', type: 'public', category: 'general' }, null, 'Owner or admin only. All fields optional.'],
    ['PUT', '/api/chats/communities/{{communityId}}/picture', 'Update community picture', { file: image }, null, 'Owner or admin only. JSON image object; JPEG, PNG, WebP, or GIF; up to 5 MB decoded.'],
    ['DELETE', '/api/chats/communities/{{communityId}}', 'Delete community', null, null, 'Owner or admin only. Deletes community content.'],
    ['POST', '/api/chats/communities/{{communityId}}/join', 'Join public community'],
    ['POST', '/api/chats/communities/{{communityId}}/leave', 'Leave community', null, null, 'Owner must delete the community instead.'],
    ['POST', '/api/chats/communities/{{communityId}}/remove-member', 'Remove member', { member: '{{memberId}}' }, null, 'Owner or admin only.']
  ]],
  ['Chats / Reports', [
    ['POST', '/api/chats/reports', 'Report content', { targetType: 'message', target: '{{messageId}}', reason: 'Spam' }, null, 'targetType: message or comment. target must be that item’s ID.'],
    ['GET', '/api/chats/communities/{{communityId}}/reports', 'Community reports', null, { ...paging, status: 'pending' }, 'Owner or admin only. status is optional: pending, resolved, or dismissed.'],
    ['PATCH', '/api/chats/communities/{{communityId}}/reports/{{reportId}}', 'Resolve report', { status: 'resolved' }, null, 'Owner or admin only. status: resolved or dismissed.']
  ]],
  ['Chats / Messages', [
    ['POST', '/api/chats/messages', 'Post message', { content: 'Hello community!', community: '{{communityId}}' }, null, 'content and community are required. To attach an image, add media: { name, mimeType, data, caption? } to the JSON body.'],
    ['GET', '/api/chats/messages/{{communityId}}', 'Community messages', null, paging],
    ['PUT', '/api/chats/messages/{{messageId}}', 'Edit message', { content: 'Updated message' }],
    ['DELETE', '/api/chats/messages/{{messageId}}', 'Delete message']
  ]],
  ['Chats / Comments', [
    ['POST', '/api/chats/comments', 'Post comment', { content: 'Nice post!', message: '{{messageId}}' }],
    ['GET', '/api/chats/comments/{{messageId}}', 'Message comments', null, paging],
    ['PUT', '/api/chats/comments/{{commentId}}', 'Edit comment', { content: 'Updated comment' }],
    ['DELETE', '/api/chats/comments/{{commentId}}', 'Delete comment']
  ]],
  ['Chats / Likes', [
    ['POST', '/api/chats/likes', 'Like comment', { comment: '{{commentId}}' }],
    ['DELETE', '/api/chats/likes', 'Unlike comment', { comment: '{{commentId}}' }, null, 'DELETE accepts a JSON request body.']
  ]],
  ['Chats / Media and Activity', [
    ['GET', '/api/chats/media', 'My message media', null, paging],
    ['GET', '/api/chats/media/{{mediaId}}/file', 'Media file', null, null, 'Returns image bytes; access depends on community membership.'],
    ['DELETE', '/api/chats/media/{{mediaId}}', 'Delete media'],
    ['GET', '/api/chats/activity', 'My activity', null, null, 'Returns messages, comments, and likes.']
  ]]
];

function request([method, route, name, body, query, description]) {
  const url = {
    raw: `{{baseUrl}}${route}` + (query ? `?${Object.entries(query).map(([key, value]) => `${key}=${value}`).join('&')}` : ''),
    host: ['{{baseUrl}}'],
    path: route.slice(1).split('/')
  };
  if (query) url.query = Object.entries(query).map(([key, value]) => ({ key, value }));
  const req = { method, header: [], url, description: description || '' };
  if (body) {
    req.header.push({ key: 'Content-Type', value: 'application/json' });
    req.body = { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } };
  }
  return { name, request: req, response: [] };
}

const collection = {
  info: {
    name: 'Discussify Backend API',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    description: 'Import into Postman. Base URL defaults to http://localhost:4000. Run Auth / Log in to set the token cookie; protected routes also accept Authorization: Bearer <JWT>. Request bodies use application/json. Image uploads use base64 JSON objects, not multipart/form-data. page defaults to 1 and limit to 10 (maximum 50). Replace ID variables with IDs returned by create/list requests.'
  },
  item: groups.map(([name, specs]) => ({ name, item: specs.map(request) })),
  variable: [
    ['baseUrl', 'http://localhost:4000'], ['communityId', '507f1f77bcf86cd799439011'],
    ['messageId', '507f1f77bcf86cd799439012'], ['commentId', '507f1f77bcf86cd799439013'],
    ['mediaId', '507f1f77bcf86cd799439014'], ['memberId', '507f1f77bcf86cd799439015'],
    ['notificationId', '507f1f77bcf86cd799439016'], ['invitationId', '507f1f77bcf86cd799439017'],
    ['reportId', '507f1f77bcf86cd799439018'], ['resetToken', 'paste-token-from-email'],
    ['base64Image', 'paste-base64-image-data']
  ].map(([key, value]) => ({ key, value }))
};

const output = path.join(__dirname, 'Discussify.postman_collection.json');
fs.writeFileSync(output, JSON.stringify(collection, null, 2) + '\n');
console.log(`Wrote ${groups.reduce((count, [, specs]) => count + specs.length, 0)} requests to ${output}`);
