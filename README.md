# GSEN — Global Startup Exchange Network

GSEN is a role-based networking web application for startups, investors, mentors and local partners.

## Included features
- Registration and login for four member types, with bcrypt password hashing and JWT authentication.
- Role-aware member directory with search, filters and member profile details.
- Direct one-to-one messaging between any two registered members.
- Real-time message delivery with Socket.IO, online/offline presence, typing indicators, unread counts and read receipts.
- Startup funding request submission, document uploads and request history.
- Responsive landing page, dashboard, directory, messaging, information and policy pages.

## Technology
- Frontend: HTML, CSS and vanilla JavaScript
- Backend: Node.js, Express and Socket.IO
- Database: MySQL (`mysql2`)
- Authentication: bcrypt password hashing and JWT sessions

## Setup on Windows
1. Install Node.js LTS and MySQL Server.
2. Open MySQL Workbench or the MySQL command line and import `database.sql`.
3. In this `gsen` folder, copy `.env.example` to `.env`.
4. Update `.env` with your MySQL username/password and a long random `JWT_SECRET`.
5. Open PowerShell in this folder and run:
   ```powershell
   npm install
   npm start
   ```
   For development with automatic restart, run `npm run dev`.
6. Open `http://localhost:3000`.

## Important folder
Run npm commands inside the `gsen` folder because that is where `package.json` and `server.js` are located.

## Pages
- `/` — public landing page
- `/register.html` — create a Startup, Investor, Mentor or Local Partner account
- `/login.html` — sign in
- `/dashboard.html` — member dashboard
- `/users.html` — discover and filter network members
- `/chat.html` — direct messaging between all member types
- `/startup/fund-request.html` — startup funding request form and history
- `/about.html`, `/contact.html`, `/privacy.html`, `/terms.html` — information pages

## Messaging behaviour
A signed-in member can open Messages, search the member directory, choose any other registered member and start a conversation. Message history is stored in MySQL. Socket.IO delivers messages live while both members are connected. The socket handshake uses the same JWT as the REST API.

## API overview
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/users/current`, `GET /api/users`, `GET /api/users/:id`
- `GET /api/chat/contacts`, `GET /api/chat/history/:userId`, `POST /api/chat/read/:userId`
- Socket.IO events: `sendMessage`, `message`, `typing`, `userTyping`, `markAsRead`, `messagesRead`, `userStatus`
- `POST /api/fund-requests`, `GET /api/fund-requests/history`
- `GET /api/health` — checks the database connection

Protected API requests use `Authorization: Bearer <token>`.

## Before public deployment
This is a working project build, not a production-audited service. Configure HTTPS, a strong unique JWT secret, restricted CORS, secure database credentials, rate limiting, email verification, password reset, account/report moderation, upload access controls, backups and a legally reviewed privacy policy/terms. The current password-reset page explains that email delivery is not configured. Funding request approval workflows and investor/admin review permissions are not included.

## Resource Library

The authenticated Resource Library is available at `/resources.html` and from the member dashboard. It includes eight bundled PDF guides and templates across startup planning, investor due diligence, mentoring, and local partnerships.

- `GET /api/resources` returns the resource catalogue and is protected by the JWT authentication middleware.
- `GET /api/resources/:id/download` streams an allow-listed PDF only to authenticated users.
- Resource files are stored in the project-level `resources/` directory, outside `public/`, so they are not exposed as public static files.
- The browser sends the user's bearer token when downloading; unauthenticated users are redirected to login.

Run `npm install` and `npm start` as usual. No additional database tables or migrations are required for the bundled resource catalogue.
