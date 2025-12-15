export default () => ({
  app: {
    port: parseInt(process.env.PORT ?? '3000', 10),
    url: process.env.APP_URL ?? 'http://localhost:3000',
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'change_me',
    expiresInSeconds: parseInt(
      process.env.JWT_EXPIRES_IN_SECONDS ?? String(60 * 60 * 24),
      10,
    ),
  },
  mail: {
    host: process.env.MAIL_HOST,
    port: process.env.MAIL_PORT ? parseInt(process.env.MAIL_PORT, 10) : 587,
    secure: process.env.MAIL_SECURE === 'true',
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
    from: process.env.MAIL_FROM,
  },
  otp: {
    length: process.env.OTP_LENGTH ? parseInt(process.env.OTP_LENGTH, 10) : 6,
    ttlMinutes: process.env.OTP_TTL_MINUTES
      ? parseInt(process.env.OTP_TTL_MINUTES, 10)
      : 10,
    resendIntervalSeconds: process.env.OTP_RESEND_INTERVAL_SECONDS
      ? parseInt(process.env.OTP_RESEND_INTERVAL_SECONDS, 10)
      : 60,
  },
  auth: {
    resetTokenTtlMinutes: process.env.RESET_TOKEN_TTL_MINUTES
      ? parseInt(process.env.RESET_TOKEN_TTL_MINUTES, 10)
      : 30,
    googleRedirectSuccess:
      process.env.GOOGLE_REDIRECT_SUCCESS ?? 'http://localhost:3000',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackUrl: process.env.GOOGLE_CALLBACK_URL,
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL ?? 'gemini-2.0-flash-exp',
  },
});
