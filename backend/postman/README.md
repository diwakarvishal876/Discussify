# Discussify API in Postman

Import [Discussify.postman_collection.json](./Discussify.postman_collection.json) into Postman. The collection covers all 53 routes in `src/router` and defaults to `http://localhost:4000`. Set `baseUrl` if the server runs elsewhere.

## Login and IDs

1. Call **Auth / Send signup OTP**, then **Auth / Sign up** with the emailed code. Existing users can start with **Auth / Log in**.
2. Login sets a `token` cookie. Keep Postman's cookie jar enabled; protected requests will then send it automatically. The backend also accepts `Authorization: Bearer <JWT>` if you already have a token.
3. Replace collection variables such as `communityId`, `messageId`, and `commentId` with IDs returned by create or list requests. The default IDs are examples, not real records.

All request bodies use `Content-Type: application/json`. Requests without a body should be sent without one. A protected request without a valid login returns HTTP 401.

JSON responses generally contain `success` and `message`; list responses also include `data`, `page`, `totalPages`, and `total`. For example, browsing an empty public community list returns:

```json
{
  "success": true,
  "message": "Public communities fetched successfully",
  "data": [],
  "page": 1,
  "totalPages": 0,
  "total": 0
}
```

## Common request bodies

| Request | Required JSON fields | Optional fields / notes |
| --- | --- | --- |
| Send signup OTP | `email` | Six digit code expires after 10 minutes. |
| Sign up | `name`, `username`, `email`, `password`, `otp` | `bio` |
| Log in | `email`, `password` | Sets the login cookie. |
| Reset password | `email`, `token`, `password` | Token comes from the reset email. |
| Update profile | At least one of `name`, `username`, `bio`, `theme` | `theme`: `light` or `dark`. |
| Create community | `name` | `description`, `type`, `category` |
| Send invitation | `username`, `community` | `community` is an ID. |
| Accept invitation | `invitation` | Invitation ID. |
| Post message | `content`, `community` | `media` image object. |
| Post comment | `content`, `message` | `message` is an ID. |
| Like / unlike comment | `comment` | Unlike uses a JSON body on DELETE. |
| Report content | `targetType`, `target`, `reason` | `targetType`: `message` or `comment`. |
| Update report | `status` | `resolved` or `dismissed`. |

Community `type` is `public` or `private`. Categories are `general`, `technology`, `gaming`, `music`, `sports`, `education`, `art`, `news`, and `other`.

## Images and pagination

Profile pictures, community pictures, and message attachments are JSON image objects, not multipart uploads:

```json
{
  "file": {
    "name": "photo.png",
    "mimeType": "image/png",
    "data": "{{base64Image}}"
  }
}
```

For a message attachment, use the same object under `media` alongside `content` and `community`. `media.caption` is optional. `data` can be raw base64 or a data URI. Accepted MIME types: JPEG, PNG, WebP, GIF. Maximum decoded file size: 5 MB; overall JSON request limit: 10 MB.

List endpoints that expose pagination accept `page` and `limit` query parameters. Defaults are page 1 and limit 10; limit is capped at 50. The collection includes examples for endpoint-specific query parameters.

To rebuild the collection after route changes, run `node postman/generate.js` from the backend directory.
