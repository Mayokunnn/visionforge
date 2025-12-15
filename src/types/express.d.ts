import 'express-session';
import { SessionUser } from '../auth/auth.service';

declare module 'express-session' {
  interface SessionData {
    passport?: { user: string };
  }
}

declare global {
  namespace Express {
    type User = SessionUser;
  }
}

export {};
