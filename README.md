# DevTinder API

An Express and MongoDB API for a developer networking app: create a profile, discover developers, send connection requests, and chat with accepted connections.

[Frontend repository](https://github.com/Anant23452/Devtinder) · [Authentication design](docs/authentication.md) · [Test suite](test)

## Project status

This is a course-based learning project with AI-assisted development and documentation. It is a place to practice backend design and explain implementation decisions. It is not a claim of a production service or a completed payment product.

| Area | Implemented behavior |
| --- | --- |
| Accounts | Signup, bcrypt password hashing, login, logout, safe profile responses |
| Sessions | Signed JWT in an HttpOnly cookie, eight-hour expiry, protected API routes |
| Profiles | Profile viewing and edits restricted to an explicit field allowlist |
| Connections | Send, ignore, accept, and reject requests; discover developers with pagination |
| Chat | Live Socket.IO messaging between accepted connections, with no stored history |
| Payments | Create and store a Razorpay order when credentials are configured |
| Verification | HTTP authentication and Socket.io regression tests; CI runs on pushes and pull requests |

**Payment status:** order creation does not confirm that a payment succeeded. Signature verification, webhook processing, idempotency, and membership activation are not implemented. The companion frontend shows a premium preview.

## Stack and structure

Node.js · Express · MongoDB/Mongoose · bcrypt · JSON Web Tokens · Socket.io · Razorpay

- `src/app.js`: application middleware, routes, and server startup.
- `src/routes/`: HTTP endpoints.
- `src/models/`: database schemas and user password/JWT methods.
- `src/middlewares/auth.js`: authenticated HTTP requests.
- `src/utils/session.js`: cookie policy and shared session verification.
- `src/utils/chatAccess.js`, `chatHandlers.js`, and `socket.js`: conversation authorization and real-time events.
- `test/`: regression tests using Node's test runner, real HTTP requests, and a Socket.io client. Database persistence is mocked; tests do not need external credentials.

## Run locally

Use Node.js 22.12 or later and a running MongoDB database.

```bash
git clone https://github.com/Anant23452/Devtinder-backend.git
cd Devtinder-backend
npm ci
cp .env.example .env
```

On PowerShell, use `Copy-Item .env.example .env` for the last command.

Edit the ignored `.env` file. Set `DB_CONNECTION_SECRET` to your database URI and replace `JWT_SECRET` with a unique random value. You can generate one locally with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Then start the API:

```bash
npm run dev
```

The default port is `7777`. Start the [frontend](https://github.com/Anant23452/Devtinder) separately on `localhost:5173`. Use the same hostname for both services; avoid mixing `localhost` and `127.0.0.1`.

### Run chat without MongoDB

From this backend directory, run `npm run chat:demo`. From the frontend directory, run `npm run dev -- --port 5173 --strictPort`. Open `http://localhost:5173/chat-demo?as=alice` and `http://localhost:5173/chat-demo?as=bob` in separate tabs. Wait for **Connected** in both tabs, then send a message from each. Refresh either tab to clear its conversation and rejoin.

The loopback demo on port 7778 uses two built-in identities and the same room and message handlers as the main app. The main app on port 7777 uses MongoDB for accounts and accepted connections. Both modes deliver messages to currently joined sockets and discard the text after broadcasting.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development` locally; `production` for HTTPS deployment |
| `PORT` | HTTP and Socket.io server port; defaults to `7777` |
| `DB_CONNECTION_SECRET` | MongoDB connection URI; server only |
| `JWT_SECRET` | Random signing key; server only; at least 32 characters in production |
| `CLIENT_ORIGINS` | Comma-separated allowed browser origins, including scheme and port |
| `RAZORPAY_KEY_ID` | Optional payment key ID; needed only for order creation |
| `RAZORPAY_KEY_SECRET` | Optional payment secret; server only |

Payment credentials are optional at startup. Without them, the order endpoint returns `503`; accounts, profiles, and connections can still be used.

Never put database credentials, JWT signing keys, or payment secrets in frontend environment variables or Git commits. The example contains placeholders, and local environment files are ignored.

## API overview

| Method | Path | Session required |
| --- | --- | --- |
| POST | `/signup`, `/login`, `/logout` | No |
| GET | `/profile/view` | Yes |
| PATCH | `/profile/edit` | Yes |
| GET | `/feed`, `/user/connections`, `/user/requests/received` | Yes |
| POST | `/request/send/:status/:toUserId` | Yes |
| POST | `/request/review/:status/:requestId` | Yes; recipient must own the request |
| GET | `/chat/:targetUserId` | Yes; an accepted connection is required. Returns an empty message list. |
| POST | `/payment/create` | Yes; creates an order only |

Signup accepts `firstName`, `lastName`, `emailId`, and `password`. Login accepts `emailId` and `password`. Invalid credentials and missing, expired, or invalid sessions return `401`.

## Verify changes

```bash
npm test
```

The tests cover password hashing, safe API responses, cookie attributes, token expiry/signature failures, expired-session status codes, WebSocket handshake authentication, connection authorization, forged sender fields, and optional payment configuration. CI uses a clean dependency installation.

## Deployment assumptions

The companion frontend uses relative `/api` requests outside local development. Serve it over HTTPS and configure your reverse proxy to forward `/api/*` to this API while removing the `/api` prefix. Forward `/socket.io/*` with WebSocket upgrade support for clients that use chat.

Set `NODE_ENV=production` and `CLIENT_ORIGINS` to the actual HTTPS browser origin. Cookies use `HttpOnly`, `Secure` in production, `SameSite=Lax`, and path `/`. A separate cross-site frontend requires a deliberate cookie and CSRF design; changing CORS alone is insufficient.

## Next engineering work

- Add rate limits and operational monitoring before accepting untrusted public traffic.
- Add persistent session revocation. Logout currently clears the browser cookie; a copied token remains valid until its eight-hour deadline.
- Finish and test payment verification before enabling purchases.

## Learning context

Built while following the Namaste Node.js / DevTinder learning path, with further work on session handling, chat authorization, testing, and documentation. The code and tests are the evidence of the current implementation; feature lists above distinguish implemented behavior from planned work.
