# Discussify frontend

React and Vite client for the Discussify API.

## Run locally

1. Start MongoDB and the backend on port 4000 (`cd ../backend && npm start`).
2. From this folder run `npm install` and `npm run dev`.
3. Open http://localhost:5173. Vite proxies `/api` to the backend, so authentication cookies work without storing tokens in the browser.

The backend's `CLIENT_URL` should be `http://localhost:5173` for password reset links and CORS. Registration requires an emailed verification code. Configure the backend's mail settings before using it.

Run `npm run build` to check and create a production bundle. In production, serve the frontend and API from the same origin, or configure the backend CORS and cookie settings for the frontend origin.
