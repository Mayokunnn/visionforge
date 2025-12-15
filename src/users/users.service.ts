/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Injectable } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import {
  User,
  createUser,
  OtpState,
  ResetTokenState,
} from './entities/user.entity';
import { User as PrismaUser } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  private toDomain(prismaUser: PrismaUser): User {
    return {
      id: prismaUser.id,
      email: prismaUser.email,
      passwordHash: prismaUser.passwordHash,
      displayName: prismaUser.displayName ?? undefined,
      isVerified: prismaUser.isVerified,
      googleId: prismaUser.googleId ?? undefined,
      pendingOtp: prismaUser.pendingOtp
        ? this.parsePendingOtp(prismaUser.pendingOtp)
        : undefined,
      resetToken: prismaUser.resetToken
        ? this.parseResetToken(prismaUser.resetToken)
        : undefined,
      lastLoginAt: prismaUser.lastLoginAt ?? undefined,
      createdAt: prismaUser.createdAt,
      updatedAt: prismaUser.updatedAt,
    };
  }

  private parsePendingOtp(json: any): OtpState {
    return {
      hash: json.hash,
      purpose: json.purpose,
      expiresAt: new Date(json.expiresAt),
      lastSentAt: new Date(json.lastSentAt),
      attempts: json.attempts,
    };
  }

  private parseResetToken(json: any): ResetTokenState {
    return {
      hash: json.hash,
      expiresAt: new Date(json.expiresAt),
    };
  }

  async create(
    email: string,
    passwordHash: string | null,
    displayName?: string,
  ): Promise<User> {
    const user = createUser({ email, passwordHash, displayName });
    const prismaUser = await this.repository.create(user);
    return this.toDomain(prismaUser);
  }

  async findByEmail(email: string): Promise<User | null> {
    const prismaUser = await this.repository.findByEmail(email);
    return prismaUser ? this.toDomain(prismaUser) : null;
  }

  async findById(id: string): Promise<User | null> {
    const prismaUser = await this.repository.findById(id);
    return prismaUser ? this.toDomain(prismaUser) : null;
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    const prismaUser = await this.repository.findByGoogleId(googleId);
    return prismaUser ? this.toDomain(prismaUser) : null;
  }

  async list(): Promise<User[]> {
    const prismaUsers = await this.repository.list();
    return prismaUsers.map((u) => this.toDomain(u));
  }

  async updateProfile(
    id: string,
    profile: Partial<Pick<User, 'displayName'>>,
  ): Promise<User> {
    const prismaUser = await this.repository.update(id, { ...profile });
    return this.toDomain(prismaUser);
  }

  async setPassword(id: string, passwordHash: string): Promise<User> {
    const prismaUser = await this.repository.update(id, { passwordHash });
    return this.toDomain(prismaUser);
  }

  async markVerified(id: string): Promise<User> {
    const prismaUser = await this.repository.updateOtp(id, null);
    await this.repository.update(prismaUser.id, { isVerified: true });
    const updated = await this.repository.findById(id);
    return this.toDomain(updated!);
  }

  async touchLogin(id: string): Promise<User> {
    const prismaUser = await this.repository.update(id, {
      lastLoginAt: new Date(),
    });
    return this.toDomain(prismaUser);
  }

  async setPendingOtp(id: string, otp: OtpState): Promise<User> {
    const prismaUser = await this.repository.updateOtp(id, otp);
    return this.toDomain(prismaUser);
  }

  async clearPendingOtp(id: string): Promise<User> {
    const prismaUser = await this.repository.updateOtp(id, null);
    return this.toDomain(prismaUser);
  }

  async setResetToken(id: string, token: ResetTokenState): Promise<User> {
    const prismaUser = await this.repository.updateResetToken(id, token);
    return this.toDomain(prismaUser);
  }

  async clearResetToken(id: string): Promise<User> {
    const prismaUser = await this.repository.updateResetToken(id, null);
    return this.toDomain(prismaUser);
  }

  async linkGoogleAccount(
    id: string,
    payload: { googleId: string; displayName?: string },
  ): Promise<User> {
    const prismaUser = await this.repository.update(id, {
      googleId: payload.googleId,
      displayName: payload.displayName ?? undefined,
      isVerified: true,
    });
    return this.toDomain(prismaUser);
  }

  async createFromGoogle(payload: {
    email: string;
    googleId: string;
    displayName?: string;
  }): Promise<User> {
    const user = createUser({
      email: payload.email,
      passwordHash: null,
      displayName: payload.displayName,
    });
    user.googleId = payload.googleId;
    user.isVerified = true;
    const prismaUser = await this.repository.create(user);
    return this.toDomain(prismaUser);
  }
}
