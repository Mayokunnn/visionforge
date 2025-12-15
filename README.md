## Vision Forge API

Session-based authentication and messaging backend for Vision Forge. Users can sign up with email + OTP, login with email/password or Google OAuth, and recover passwords through secure email flows. All transactional mail is delivered with Nodemailer, and credentials/configuration is resolved from environment variables.

> **Note:** The current user repository is in-memory to keep the sample self-contained. Swap `UsersRepository` with a database-backed implementation before going to production.

---

## Getting Started

```bash
pnpm install
cp env.sample .env        # fill with your real secrets
pnpm start:dev
```

The service listens on `PORT` (default `3000`) and exposes the auth routes under `/auth`.

### Environment Variables

All secrets live in `.env`. Use `env.sample` as reference:

| Variable                                                          | Purpose                                  |
| ----------------------------------------------------------------- | ---------------------------------------- |
| `SESSION_SECRET`, `SESSION_COOKIE_*`                              | Express-session configuration            |
| `MAIL_*`                                                          | SMTP credentials for Nodemailer          |
| `OTP_*`, `RESET_TOKEN_TTL_MINUTES`                                | OTP length/expiry + reset token TTL      |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google OAuth                             |
| `GOOGLE_REDIRECT_SUCCESS`                                         | Where to send users after Google sign-in |

---

## Auth Flows

- **Signup (`POST /auth/signup`)** – creates/updates a pending user, hashes the password, and emails a verification OTP.
- **Verify OTP (`POST /auth/verify-otp`)** – validates the code, activates the user, and clears pending OTP state.
- **Resend OTP (`POST /auth/resend-otp`)** – rate-limited resend using the configured cooldown.
- **Login (`POST /auth/login`)** – Passport local strategy + sessions; returns the session user object.
- **Google Login (`GET /auth/google` / `GET /auth/google/callback`)** – OAuth 2.0 via `passport-google-oauth20`. Successful logins reuse existing users or create a verified Google-linked user, then place them in the session and redirect to `GOOGLE_REDIRECT_SUCCESS`.
- **Forgot/Reset Password** – `POST /auth/forgot-password` emails a short-lived reset token, `POST /auth/reset-password` validates it and sets a new password.
- **Logout (`POST /auth/logout`)** – destroys the session.
- **Session Status (`GET /auth/me`)** – returns the authenticated session payload; guarded by a session-only auth guard.

All controllers use DTOs with `class-validator`, and the global `ValidationPipe` strips unknown properties.

---

## Mail Service

`MailService` wraps Nodemailer and exposes:

- `sendOtpEmail(email, otp)` – used for signup verification.
- `sendPasswordResetEmail(email, token)` – embeds the token link using `APP_URL`.

Update `MAIL_*` variables to point at your SMTP relay (Gmail App Passwords, SendGrid, Mailgun, etc.).

---

## Development Commands

```bash
pnpm start        # production mode
pnpm start:dev    # watch mode with HMR
pnpm build        # compile to dist/
pnpm test         # run unit tests (placeholders today)
```

---

## Next Steps

- Replace the in-memory `UsersRepository` with a persistent data source (Prisma, TypeORM, etc.).
- Add rate limiting / captcha around OTP endpoints for production hardening.
- Wire Gemini + Google Nano “Banana” prompt/image workflows on top of the authenticated session APIs.
