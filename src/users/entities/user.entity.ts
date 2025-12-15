import { randomUUID } from 'node:crypto';

export type OtpPurpose = 'signup' | 'login';

export interface OtpState {
  hash: string;
  purpose: OtpPurpose;
  expiresAt: Date;
  lastSentAt: Date;
  attempts: number;
  [key: string]: any;
}

export interface ResetTokenState {
  hash: string;
  expiresAt: Date;
  [key: string]: any;
}

export interface User {
  id: string;
  email: string;
  passwordHash: string | null;
  displayName?: string;
  isVerified: boolean;
  googleId?: string;
  pendingOtp?: OtpState;
  resetToken?: ResetTokenState;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

export const createUser = (payload: {
  email: string;
  passwordHash: string | null;
  displayName?: string;
}): User => {
  const now = new Date();

  return {
    id: randomUUID(),
    email: payload.email.toLowerCase(),
    passwordHash: payload.passwordHash,
    displayName: payload.displayName,
    isVerified: false,
    createdAt: now,
    updatedAt: now,
  };
};
