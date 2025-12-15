import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma, User as PrismaUser } from '@prisma/client';
import { OtpState, ResetTokenState } from './entities/user.entity';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  // create user
  async create(payload: {
    email: string;
    passwordHash: string | null;
    displayName?: string;
  }): Promise<PrismaUser> {
    const now = new Date();

    return this.prisma.user.create({
      data: {
        email: payload.email.toLowerCase(),
        passwordHash: payload.passwordHash,
        displayName: payload.displayName,
        isVerified: false,
        createdAt: now,
        updatedAt: now,
      },
    });
  }

  async findByEmail(email: string): Promise<PrismaUser | null> {
    return this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  }

  async findById(id: string): Promise<PrismaUser | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async findByGoogleId(googleId: string): Promise<PrismaUser | null> {
    return this.prisma.user.findUnique({ where: { googleId } });
  }

  async list(): Promise<PrismaUser[]> {
    return this.prisma.user.findMany();
  }

  async update(
    id: string,
    changes: Partial<Omit<Prisma.UserUpdateInput, 'id'>>,
  ): Promise<PrismaUser> {
    return this.prisma.user.update({
      where: { id },
      data: {
        ...changes,
      },
    });
  }

  // helper to update OTP state
  async updateOtp(id: string, otp: OtpState | null) {
    return this.prisma.user.update({
      where: { id },
      data: {
        pendingOtp: otp ? (otp as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }

  // helper to update reset token
  async updateResetToken(id: string, token: ResetTokenState | null) {
    return this.prisma.user.update({
      where: { id },
      data: {
        resetToken: token ? (token as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }
}
