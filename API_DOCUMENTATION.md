# Vision Forge API Documentation

## Overview

Vision Forge is a lightweight Figma-style AI workspace backend built with NestJS. Users can upload images or enter text prompts, and the system uses **Google Gemini AI** for reasoning, image analysis, explanations, and general chat capabilities.

## Features

✅ **Authentication System** (Fixed & Secure)

- Email/password signup with OTP verification
- JWT-based authentication (proper expiry in seconds)
- Google OAuth login
- Password reset flow
- Comprehensive security logging

✅ **AI-Powered Analysis** (Gemini)

- General chat and conversation
- Image analysis and understanding
- Concept explanations
- Information extraction
- Content summarization
- Question answering
- Sketch description

✅ **Asset Management**

- Image upload to Cloudinary
- Asset tracking in database
- Analysis history
- Thumbnail generation

---

## API Endpoints

### Authentication

#### `POST /auth/signup`

Create a new account with email verification.

```json
{
  "email": "user@example.com",
  "password": "SecurePass123!",
  "fullName": "John Doe"
}
```

#### `POST /auth/verify-otp`

Verify OTP sent to email after signup.

```json
{
  "email": "user@example.com",
  "otp": "123456"
}
```

**Response:** JWT token

#### `POST /auth/login`

Login with email and password.

```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:** JWT token

#### `GET /auth/me`

Get current user profile (requires JWT).

#### `POST /auth/logout`

Logout (logs the event, JWT remains valid until expiry).

#### `GET /auth/google`

Initiate Google OAuth login.

#### `GET /auth/google/callback`

Google OAuth callback endpoint.

#### `POST /auth/forgot-password`

Request password reset email.

```json
{
  "email": "user@example.com"
}
```

#### `POST /auth/reset-password`

Reset password with token from email.

```json
{
  "token": "reset-token-from-email",
  "password": "NewSecurePass123!"
}
```

---

### AI Features (Requires JWT)

All AI endpoints require `Authorization: Bearer <token>` header.

#### `POST /ai/chat`

General conversation with Gemini.

```json
{
  "prompt": "How does AI work?"
}
```

**Response:**

```json
{
  "response": "AI works by..."
}
```

#### `POST /ai/analyze-image`

Analyze an image in detail.

```json
{
  "imageUrl": "https://example.com/image.jpg",
  "prompt": "What is in this image?" // optional
}
```

**Response:**

```json
{
  "response": "This image contains...",
  "assetId": "uuid-of-asset"
}
```

#### `POST /ai/explain`

Explain a concept or image content.

```json
{
  "input": "Explain quantum computing",
  "imageUrl": "https://example.com/diagram.jpg" // optional
}
```

#### `POST /ai/extract`

Extract specific information from text or images.

```json
{
  "extractionType": "ideas", // or "keywords", "concepts", "structure"
  "input": "Extract key ideas from this content...",
  "imageUrl": "https://example.com/content.jpg" // optional
}
```

#### `POST /ai/summarize`

Summarize content or images.

```json
{
  "content": "Long text to summarize...",
  "imageUrl": "https://example.com/diagram.jpg" // optional
}
```

#### `POST /ai/answer`

Answer questions about text or images.

```json
{
  "question": "What are the main components?",
  "context": "Additional context...", // optional
  "imageUrl": "https://example.com/diagram.jpg" // optional
}
```

#### `POST /ai/describe-sketch`

Describe and structure a sketch or drawing.

```json
{
  "imageUrl": "https://example.com/sketch.jpg"
}
```

**Response:**

```json
{
  "response": "This sketch represents...",
  "assetId": "uuid-of-asset"
}
```

#### `POST /ai/upload-image`

Upload an image file (multipart/form-data).

```
file: <binary image data>
```

**Response:**

```json
{
  "assetId": "uuid",
  "url": "https://cloudinary.com/...",
  "thumbnailUrl": "https://cloudinary.com/.../thumbnail",
  "width": 1920,
  "height": 1080
}
```

---

## Database Schema

### User

- `id`: UUID
- `email`: Unique email
- `passwordHash`: Bcrypt hashed password
- `displayName`: User's name
- `isVerified`: Email verification status
- `googleId`: Google OAuth ID (optional)
- `pendingOtp`: OTP verification state (JSON)
- `resetToken`: Password reset token (JSON)
- `lastLoginAt`: Last login timestamp

### Asset

- `id`: UUID
- `userId`: Owner
- `type`: IMAGE | SKETCH | GENERATED
- `url`: Cloudinary URL
- `thumbnailUrl`: Thumbnail URL
- `prompt`: Associated prompt (optional)
- `description`: Description (optional)
- `metadata`: Additional data (JSON)

### Analysis

- `id`: UUID
- `assetId`: Related asset
- `userId`: User who requested analysis
- `analysisType`: "analyze", "explain", "extract", "summarize", "answer", "describe-sketch"
- `prompt`: User's prompt
- `response`: AI response
- `metadata`: Additional data (JSON)

### Generation

- `id`: UUID
- `userId`: User who generated
- `sourceAssetId`: Source image (optional, for transformations)
- `prompt`: Generation prompt
- `resultUrl`: Generated image URL
- `style`: Style used (optional)
- `metadata`: Additional data (JSON)

### SystemLog

- Comprehensive security and activity logging
- Tracks all auth events, AI requests, failures

---

## Setup Instructions

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Cloudinary account
- Google Gemini API key
- Google OAuth credentials (for OAuth login)

### Installation

1. **Install dependencies:**

```bash
pnpm install
```

2. **Configure environment:**
   Copy `.env.sample` to `.env` and fill in:

```env
DATABASE_URL="postgresql://user:pass@localhost:5432/visionforge"

JWT_SECRET=your-secret-key-here
JWT_EXPIRES_IN_SECONDS=86400

GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.0-flash-exp

CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_USER=your-email@example.com
MAIL_PASS=your-app-password

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

3. **Run database migrations:**

```bash
npx prisma migrate dev
```

4. **Start the server:**

```bash
pnpm start:dev
```

Server runs on `http://localhost:3000`

---

## Recent Fixes Applied

### Authentication Fixes

✅ **JWT Expiry:** Fixed milliseconds-to-seconds conversion bug. Tokens now properly expire after 24 hours instead of ~1000 days.

✅ **ConfigService Consistency:** `JwtStrategy` now uses `ConfigService` instead of direct `process.env` access for consistent secret handling.

✅ **Session Cleanup:** Removed unnecessary `req.login()` calls since the app uses stateless JWT authentication.

✅ **Environment Variables:** Fixed typos and formatting in `.env` file.

### AI Implementation

✅ **Gemini Integration:** Properly implemented Google GenAI SDK with correct API usage patterns.

✅ **Image Analysis:** Support for image uploads with base64 encoding for Gemini Vision analysis.

✅ **Removed Nano Banana:** Simplified to focus on Gemini's capabilities for reasoning and analysis.

✅ **ESLint Suppressions:** Added appropriate suppressions for external API type safety.

---

## Security Notes

- **OTP Security:** OTPs are bcrypt-hashed before storage; raw OTPs only sent via email.
- **Password Security:** Bcrypt with cost factor 12.
- **Reset Tokens:** UUID-based tokens, bcrypt-hashed, with expiry.
- **JWT:** Stateless tokens with configurable expiry.
- **Logging:** All auth events logged with IP, user agent, and outcome.

---

## API Testing Examples

### Using cURL

**Signup:**

```bash
curl -X POST http://localhost:3000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!",
    "fullName": "Test User"
  }'
```

**Chat with AI:**

```bash
curl -X POST http://localhost:3000/ai/chat \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "prompt": "Explain how neural networks work"
  }'
```

**Analyze Image:**

```bash
curl -X POST http://localhost:3000/ai/analyze-image \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "imageUrl": "https://example.com/image.jpg",
    "prompt": "What objects are in this image?"
  }'
```

---

## Development

**Run tests:**

```bash
pnpm test
```

**View database:**

```bash
npx prisma studio
```

**Generate Prisma Client:**

```bash
npx prisma generate
```

**Create migration:**

```bash
npx prisma migrate dev --name description_of_changes
```

---

## Tech Stack

- **Framework:** NestJS
- **Database:** PostgreSQL + Prisma ORM
- **Authentication:** Passport (JWT + Google OAuth)
- **AI:** Google Gemini 2.0 Flash
- **Storage:** Cloudinary
- **Email:** Nodemailer
- **Validation:** class-validator, class-transformer

---

## Next Steps (Recommended)

1. **Rate Limiting:** Add rate limits for AI endpoints to prevent abuse.
2. **OTP Attempt Tracking:** Implement lockout after N failed OTP attempts.
3. **Reset Token Optimization:** Create dedicated `PasswordReset` table for efficient lookups.
4. **Refresh Tokens:** Implement refresh token rotation for better security.
5. **WebSocket:** Add real-time updates for long-running AI operations.
6. **Cost Tracking:** Monitor and track AI API usage per user.
7. **Frontend:** Build React/Next.js frontend for the AI workspace.

---

## License

UNLICENSED - Private project
