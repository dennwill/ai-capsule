# AI Capsule

AI Capsule is a personal library for saving, reviewing and managing useful AI prompts. Each prompt is stored as a "capsule" with its project, version, category, a summary of the response, a usefulness rating and reviewed/improved flags. Capsules are private to the GitHub account that created them.

- **Deployed URL:** https://aicapsule-eub4dmeqh4gzbqb7.malaysiawest-01.azurewebsites.net
- **Cloud platform:** Azure App Service (Linux, Node 22, Free F1 plan, Malaysia West region)
- **Stack:** React (Vite) frontend, Node.js + Express backend, SQLite (`better-sqlite3`), GitHub OAuth 2.0, application JWT in an HttpOnly cookie

The first request after the app has been idle can take several seconds, because the Free plan has no Always On.

## Installation and running locally

Requires Node 20.18 or later.

```bash
npm install
cp .env.example .env     # then fill in JWT_SECRET and the GitHub OAuth values
npm run build            # builds the React app into client/dist
npm start                # Express serves the API and the built frontend on http://localhost:3000
```

For development with hot reload (React on 5173, API on 3000, Vite proxies `/api`):

```bash
npm run dev
```

For local GitHub login, create a GitHub OAuth app with the callback URL `http://localhost:3000/api/auth/github/callback`. When running the production build locally, set `CLIENT_URL=http://localhost:3000`. `npm run dev` uses `CLIENT_URL=http://localhost:5173`.

Tests (Node's built-in test runner, 25 tests covering auth, validation and ownership):

```bash
npm test
```

## Frontend routes

| Route | Access | Purpose |
|-------|--------|---------|
| `/` | Public | Landing page |
| `/login` | Public | Redirects to `/api/auth/github` to start OAuth |
| `/dashboard` | Protected | Create, read, update and delete the signed-in user's capsules. Signed-out users are redirected away |

## API routes

| Method | Route | Access | Description |
|--------|-------|--------|-------------|
| GET | `/api/health` | Public | Returns `200` and `{ "status": "ok" }` |
| GET | `/api/capsules` | Protected | List the authenticated user's capsules |
| POST | `/api/capsules` | Protected | Create a capsule owned by the authenticated user |
| PUT | `/api/capsules/:id` | Protected | Update a capsule (ownership checked) |
| DELETE | `/api/capsules/:id` | Protected | Delete a capsule (ownership checked) |
| GET | `/api/auth/github` | Public | Redirects to the GitHub consent screen |
| GET | `/api/auth/github/callback` | Public | Exchanges the code, issues the JWT cookie, redirects to `/dashboard` |
| POST | `/api/auth/logout` | Public | Clears the `token` cookie |
| GET | `/api/auth/me` | Protected | Returns the user from the verified JWT |

`project_name`, `prompt_title` and `prompt_text` are required on POST and PUT, otherwise the API returns `400`.

### How React talks to Express

In production Express serves the built React app from `client/dist` and the API from `/api/*` on the same origin, so there is no CORS and the cookie is first-party. Every request goes through one helper, [client/src/api.js](client/src/api.js), which calls `fetch` with `credentials: 'include'` so the browser sends the `token` cookie. The frontend never reads or stores the token. During development, Vite proxies `/api` to the Express server on port 3000.

## Authentication

**Provider:** GitHub OAuth 2.0, handled directly by Express (no Firebase).

1. `/api/auth/github` creates a random `state` value, stores it in a short-lived HttpOnly cookie and redirects to GitHub.
2. GitHub redirects back to `/api/auth/github/callback` with a `code`. Express checks the `state` matches the cookie, then exchanges the code for a GitHub access token.
3. Express fetches the GitHub profile and signs its **own** JWT with `JWT_SECRET`. The payload holds the GitHub user `id` (as a string), `login` and `avatar_url`, and the token expires in 7 days. The GitHub access token is discarded and is never used as the session.
4. The JWT is stored in a cookie named `token` with `httpOnly: true`, `sameSite: 'lax'` and `secure: true` when `NODE_ENV=production`. `app.set('trust proxy', 1)` is enabled so secure cookies work behind Azure's reverse proxy.
5. Auth middleware reads `req.cookies.token`, runs `jwt.verify(token, JWT_SECRET)` and puts the payload on `req.user`. A missing, invalid, expired or tampered token returns `401 { "error": "Unauthorized" }`.

The JWT is never put in `localStorage`, `sessionStorage` or an `Authorization` header.

## Environment variables

Names only. Real values are set in `.env` locally (gitignored) and in the Azure App Service environment variables in production.

| Name | Purpose |
|------|---------|
| `PORT` | Server port (local only, Azure provides its own) |
| `NODE_ENV` | `production` on Azure, enables secure cookies |
| `JWT_SECRET` | Signs and verifies the application JWT |
| `GITHUB_CLIENT_ID` | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app client secret |
| `GITHUB_CALLBACK_URL` | Must match the callback URL registered on the GitHub OAuth app |
| `CLIENT_URL` | Origin the server redirects to after login |
| `DATABASE_PATH` | Location of the SQLite file |

## Database

The database is SQLite, accessed with `better-sqlite3`. [server/db.js](server/db.js) opens the file at `DATABASE_PATH` and runs `CREATE TABLE IF NOT EXISTS capsules (...)` on startup, so a fresh deployment creates the table automatically with no manual migration.

**Ownership:** each capsule has a `user_id` column holding the GitHub user id. It is set only from the verified JWT (`req.user.id`), never from the request body, query or params. Every query is scoped to that user:

- `SELECT * FROM capsules WHERE user_id = ? ORDER BY created_at DESC`
- `UPDATE ... WHERE id = ? AND user_id = ?`
- `DELETE ... WHERE id = ? AND user_id = ?`

If an update or delete changes zero rows (missing capsule or someone else's), the API returns `404`.

**Storage in the cloud:** on Azure, `DATABASE_PATH` is `/home/database.sqlite`. App Service on Linux keeps `/home` across restarts, so storage is **persistent**: I created a capsule, restarted the app from the portal, and the capsule was still there. It is not shared across instances, see the limitation below.

## cURL tests

Run against the deployed URL.

**Health check**

```bash
curl -i https://aicapsule-eub4dmeqh4gzbqb7.malaysiawest-01.azurewebsites.net/api/health
```

```
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ok"}
```

**Test 1: no authentication**

```bash
curl -i https://aicapsule-eub4dmeqh4gzbqb7.malaysiawest-01.azurewebsites.net/api/capsules
```

```
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8

{"error":"Unauthorized"}
```

**Test 2: fake JWT**

```bash
curl -i -H "Cookie: token=fake-token-123" https://aicapsule-eub4dmeqh4gzbqb7.malaysiawest-01.azurewebsites.net/api/capsules
```

```
HTTP/1.1 401 Unauthorized
Content-Type: application/json; charset=utf-8

{"error":"Unauthorized"}
```

## Limitation

The data lives in a single SQLite file on the App Service instance's disk. This works for one instance, but it cannot scale out to several instances, because each would have its own copy of the file. Moving to a hosted database such as PostgreSQL would fix that.

## AI-assisted development statement

**AI tools used:** Claude Code (Claude Sonnet) in VS Code for scaffolding, code and debugging help.

**Problems found and corrected in AI-generated code or config:**

1. `npm start` failed with "JWT_SECRET is not set". Only the `dev` script loaded `.env` (`--env-file-if-exists`), while `start` ran plain `node index.js`. I added the same flag to `start`. It does nothing on Azure, where no `.env` file exists and the real environment variables are used.
2. Opening `localhost:3000` showed "Cannot GET /". The Express server only served the API and never served the built React app. I added static serving of `client/dist` with an `index.html` fallback for React Router paths, and made unknown `/api/*` paths return a JSON 404 instead of the HTML page.
3. After GitHub login the user was redirected to a dead port, because `CLIENT_URL` still pointed at the Vite dev server (`localhost:5173`) instead of the single-origin server on `3000`.
4. Azure deployment issues: a subscription policy rejected my first region, then the App Service plan was created as B1 instead of Free F1 and failed on a quota of 0, and the GitHub Actions deployment setup using a user-assigned identity (OIDC) failed to verify my private repository.

**How I verified the security behaviour:**

- *OAuth:* I ran the full GitHub login on the deployed URL and confirmed I landed on `/dashboard` with my GitHub avatar and username, and that the `state` check rejects a mismatched or missing state (covered in the tests).
- *JWT verification:* the two cURL tests above return `401` on the deployed app. The test suite also checks a token signed with the wrong secret, an expired token, a token with no id and an unsigned `alg: none` token, which are all rejected.
- *CRUD ownership isolation:* automated tests create capsules as one user and confirm another user cannot list, update or delete them (the API returns `404`), and that a `user_id` sent in the request body is ignored. I also ran create, read, update and delete by hand on the deployed app after logging in.

**One independent decision:** I deployed as a single service where Express serves both the API and the built React app, instead of hosting the frontend separately. That keeps everything on one origin, so there is no CORS to configure and `SameSite=Lax` cookies work. On Azure I also set `DATABASE_PATH` to `/home/database.sqlite` instead of a subfolder, because `/home` already exists and persists, and the database code does not create missing directories.
