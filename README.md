# Full-Stack Authentication Starter

Complete authentication flow built with **React + Vite**, **Node.js + Express**, and **MongoDB (Mongoose)**.

## Features

- **Login page** (`/login`) with email, password, show/hide password toggle, loading spinner, and link to create an account
- **Create account page** (`/signup`) with name, email, password, and confirm password (plus show/hide toggles)
- **Protected Home page** (`/`) displaying `Welcome, <name>` and a Logout button
- **Secure auth backend**:
  - Passwords hashed with `bcrypt` (12 salt rounds)
  - JWT stored in an `httpOnly`, `SameSite=Lax` cookie so sessions survive page refreshes
  - Protected routes block logged-out users; logged-in users automatically skip `/login` and `/signup`
  - Rate limiting on `POST /api/auth/login` (10 failed attempts per 15 minutes per IP)
  - Clear errors for wrong email/password, duplicate email, weak password (< 8 characters), mismatched passwords, and unreachable server

## Folder Structure

```text
.
├── frontend/
│   ├── src/
│   │   ├── auth/                # Isolated auth module (API, context, guards, pages)
│   │   │   ├── components/      # AuthLayout, PasswordInput, Spinner
│   │   │   ├── pages/           # LoginPage, SignupPage
│   │   │   ├── authApi.js
│   │   │   ├── AuthContext.jsx
│   │   │   ├── GuestRoute.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── validation.js
│   │   ├── config/brand.js      # Project name, tagline, and logo mark
│   │   ├── pages/HomePage.jsx   # Your authenticated app screens start here
│   │   ├── styles/              # theme.css (colors) & global.css (layout/motion)
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── vite.config.js           # Proxies /api to http://localhost:5000 in dev
└── backend/
    ├── .env.example             # MONGODB_URI, JWT_SECRET, CLIENT_URL template
    └── src/
        ├── config/db.js
        ├── controllers/authController.js
        ├── middleware/
        │   ├── authMiddleware.js
        │   └── rateLimiters.js
        ├── models/User.js
        ├── routes/authRoutes.js
        ├── utils/jwt.js
        ├── app.js
        └── server.js
```

## Prerequisites

- **Node.js** 18+
- **MongoDB** running locally (or a MongoDB Atlas connection URI)

## Setup & Run

### 1. Configure the backend environment

```bash
cd backend
cp .env.example .env
```

On Windows PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
```

Open `backend/.env` and set your values:

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | `development` or `production` | `development` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/my_project_auth` |
| `JWT_SECRET` | Random secret (16+ chars) | Generate via `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `CLIENT_URL` | Allowed frontend origin & base URL for reset links | `http://localhost:5173` |
| `EMAIL_USER` | Gmail address used by Nodemailer | `you@gmail.com` |
| `EMAIL_PASS` | 16-character Gmail App Password (not your normal password) | `abcd efgh ijkl mnop` |

### Setting up a Gmail App Password

1. Go to your Google Account → **Security**.
2. Turn on **2-Step Verification** (required before creating App Passwords).
3. Visit **Security → App passwords** (or search "App passwords" in Google Account settings).
4. Create a new app password (e.g. name it `MyProject Auth`) and copy the 16-character code.
5. Paste your Gmail address into `EMAIL_USER` and the app password into `EMAIL_PASS` in `backend/.env`, then restart the server.

### 2. Install dependencies and start the server

```bash
cd backend
npm install
npm run dev
```

The API runs on `http://localhost:5000` (`GET /api/health` confirms it is up).

### 3. Install dependencies and start the client

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Production build (optional)

```bash
cd frontend
npm run build
```

When deploying in production with `NODE_ENV=production`, cookies automatically set `Secure=true` (HTTPS required). If the frontend and backend live on different origins, set `VITE_API_URL` when building the client and set `CLIENT_URL` on the server to match.

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | Creates `USER` account (ignores client-supplied `role`), hashes password, sets httpOnly JWT cookie |
| `POST` | `/api/auth/login` | Public (rate limited) | Verifies credentials, reads current role from MongoDB, sets httpOnly JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clears the auth cookie |
| `POST` | `/api/auth/forgot-password` | Public (rate limited) | Emails a 15-minute single-use password reset link |
| `POST` | `/api/auth/reset-password` | Public (rate limited) | Verifies reset token, updates bcrypt password, logs out all sessions |
| `GET` | `/api/auth/me` | `authenticateToken` | Returns the signed-in user and current role from MongoDB |
| `GET` | `/api/admin/overview` | `authenticateToken` + `requireAdmin` | Account counts and current admin info |
| `GET` | `/api/admin/users` | `authenticateToken` + `requireAdmin` | Safe list of registered users |
| `DELETE` | `/api/admin/users/:id` | `authenticateToken` + `requireAdmin` | Deletes a standard `USER` account (blocks deleting `ADMIN`) |
| `GET` | `/api/health` | Public | Health check |

## Role-Based Access Control (RBAC)

- Roles are `ADMIN` and `USER` (default: `USER`).
- Public registration always assigns `USER` and ignores any `role` field in the request body.
- There is no HTTP endpoint for changing roles; users cannot promote themselves.
- MongoDB enforces **at most one `ADMIN` account** via the `unique_single_admin` partial unique index.
- Every protected request verifies the JWT and reads the user's **current** role directly from MongoDB (`authenticateToken` + `requireAdmin`).

### Migrate Existing Users (one-time)

Backfills any existing user missing a valid `role` field to `USER` and creates the `unique_single_admin` index:

```bash
cd backend
npm run migrate-roles
```

### Promote One Existing Account to ADMIN

1. Register the target account normally through `/signup`.
2. Add `ADMIN_EMAIL` to `backend/.env` (or pass it in the shell):
   ```env
   ADMIN_EMAIL=your-admin-email@example.com
   ```
3. Run the promotion script:
   ```bash
   cd backend
   npm run promote-admin
   ```
4. Log in with that account — it will redirect to `/admin`. Any previous session for that account is signed out automatically. Running the script again for the same email is a safe no-op; attempting to promote a second account is refused.

## Deployment (Vercel + Render)

- **Backend (Render Web Service):**
  - Root Directory: `backend`
  - Build Command: `npm install`
  - Start Command: `npm start`
  - Environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (your Vercel URL), `EMAIL_USER`, `EMAIL_PASS`
  - Production uses `SameSite=None; Secure` `httpOnly` cookies and `trust proxy: 1`.
- **Frontend (Vercel):**
  - Root Directory: `frontend`
  - Environment variable: `VITE_API_URL` (your Render URL, no trailing slash and no `/api`)
  - `frontend/vercel.json` handles SPA rewrites so refreshing `/admin`, `/dashboard`, `/login`, or `/reset-password?token=...` never 404s.

## Customizing for Your Project

- **Name, tagline & logo mark**: edit `frontend/src/config/brand.js`
- **Colors & feel**: edit CSS variables in `frontend/src/styles/theme.css`
- **Add new authenticated pages**: create pages in `frontend/src/pages/` and nest their `<Route>` inside `<Route element={<ProtectedRoute />}>` (or `allowedRoles={[ROLES.ADMIN]}` for admin-only pages) in `frontend/src/App.jsx`
- **Add new protected API endpoints**: mount a new router in `backend/src/app.js` and protect it with `authenticateToken` (and `requireAdmin` for admin-only routes) from `backend/src/middleware/authMiddleware.js`
