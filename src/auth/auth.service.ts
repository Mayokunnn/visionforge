import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcrypt';
import { randomInt, randomUUID } from 'node:crypto';
import { UsersService } from '../users/users.service';
import { MailService } from '../mail/mail.service';
import { SignupDto } from './dto/signup.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { User } from '../users/entities/user.entity';
import { LoggingService } from '../logging/logging.service';
import { JwtService } from '@nestjs/jwt';

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
  isVerified: boolean;
  token: string;
}

@Injectable()
export class AuthService {
  private readonly otpLength: number;
  private readonly otpTtlMs: number;
  private readonly otpResendIntervalMs: number;
  private readonly resetTokenTtlMs: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly logging: LoggingService,
  ) {
    this.otpLength = this.configService.get<number>('otp.length', 6);
    this.otpTtlMs =
      this.configService.get<number>('otp.ttlMinutes', 10) * 60 * 1000;
    this.otpResendIntervalMs =
      this.configService.get<number>('otp.resendIntervalSeconds', 60) * 1000;
    this.resetTokenTtlMs =
      this.configService.get<number>('auth.resetTokenTtlMinutes', 30) *
      60 *
      1000;
  }

  async signup(dto: SignupDto) {
    const existing = await this.usersService.findByEmail(dto.email);

    if (existing && existing.isVerified) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    let user: User;
    if (existing && !existing.isVerified) {
      await this.usersService.setPassword(existing.id, passwordHash);
      user = await this.usersService.updateProfile(existing.id, {
        displayName: dto.fullName,
      });
    } else {
      user = await this.usersService.create(
        dto.email,
        passwordHash,
        dto.fullName,
      );
    }

    await this.generateAndSendOtp(user, 'signup');

    await this.logging.authSuccess('signup.request', 'Signup OTP sent', {
      userId: user.id,
      email: user.email,
    });

    return { message: 'OTP sent to email for verification' };
  }

  async verifyOtp(dto: VerifyOtpDto, ip?: string, userAgent?: string) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.pendingOtp) {
      await this.logging.authFailure(
        'signup.verifyOtp',
        'No pending verification',
        {
          email: dto.email,
        },
      );
      throw new BadRequestException('No pending verification for this email');
    }

    if (user.pendingOtp.expiresAt.getTime() < Date.now()) {
      await this.logging.authFailure('signup.verifyOtp', 'OTP expired', {
        userId: user.id,
        email: user.email,
      });
      throw new BadRequestException('OTP expired');
    }

    const matches = await bcrypt.compare(dto.otp, user.pendingOtp.hash);
    if (!matches) {
      await this.logging.authFailure('signup.verifyOtp', 'Invalid OTP', {
        userId: user.id,
        email: user.email,
      });
      throw new BadRequestException('Invalid OTP');
    }

    const updated = await this.usersService.markVerified(user.id);

    await this.logging.authSuccess(
      'signup.verifyOtp',
      'User verified successfully',
      {
        userId: updated.id,
        email: updated.email,
      },
    );

    const payload = {
      sub: user.id,
      email: user.email,
      isVerified: user.isVerified,
      ip,
      userAgent,
    };
    const token = this.jwtService.sign(payload);

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      isVerified: user.isVerified,
      token,
    };
  }

  async resendOtp(dto: ResendOtpDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      await this.logging.authFailure('signup.resendOtp', 'User not found', {
        email: dto.email,
      });
      throw new BadRequestException('User not found');
    }

    if (user.isVerified) {
      await this.logging.authFailure(
        'signup.resendOtp',
        'User already verified',
        { userId: user.id, email: user.email },
      );
      throw new BadRequestException('User already verified');
    }

    if (
      user.pendingOtp &&
      Date.now() - user.pendingOtp.lastSentAt.getTime() <
        this.otpResendIntervalMs
    ) {
      await this.logging.authFailure(
        'signup.resendOtp',
        'OTP resend too soon',
        { userId: user.id, email: user.email },
      );
      throw new BadRequestException(
        'OTP was recently sent. Please wait before requesting again.',
      );
    }

    await this.generateAndSendOtp(user, 'signup');

    await this.logging.authSuccess('signup.resendOtp', 'OTP resent', {
      userId: user.id,
      email: user.email,
    });

    return { message: 'OTP resent' };
  }

  async validateUser(
    email: string,
    password: string,
    ip?: string,
    userAgent?: string,
  ): Promise<AuthUser> {
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.passwordHash) {
      await this.logging.authFailure(
        'login.local',
        'User not found or no password',
        {
          email,
        },
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      await this.logging.authFailure('login.local', 'Invalid password', {
        userId: user.id,
        email: user.email,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isVerified) {
      await this.logging.authFailure('login.local', 'User not verified', {
        userId: user.id,
        email: user.email,
      });
      throw new ForbiddenException('Please verify your account');
    }

    await this.usersService.touchLogin(user.id);

    await this.logging.authSuccess('login.local', 'User logged in', {
      userId: user.id,
      email: user.email,
    });

    const payload = {
      sub: user.id,
      email: user.email,
      isVerified: user.isVerified,
      ip,
      userAgent,
    };
    const token = this.jwtService.sign(payload);

    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      isVerified: user.isVerified,
      token,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !user.isVerified) {
      await this.logging.authFailure('password.forgot', 'User not found', {
        email: dto.email,
      });
      throw new BadRequestException('User not found');
    }

    const token = randomUUID();
    const hash = await bcrypt.hash(token, 10);
    await this.usersService.setResetToken(user.id, {
      hash,
      expiresAt: new Date(Date.now() + this.resetTokenTtlMs),
    });

    await this.mailService.sendPasswordResetEmail(user.email, token);

    await this.logging.authSuccess(
      'password.forgot',
      'Password reset email sent',
      {
        userId: user.id,
        email: user.email,
      },
    );

    return { message: 'Password reset instructions sent' };
  }

  async resetPassword(dto: ResetPasswordDto, ip?: string, userAgent?: string) {
    const candidate = await this.findUserByResetToken(dto.token);
    if (!candidate || !candidate.resetToken) {
      await this.logging.authFailure(
        'password.reset',
        'Invalid or expired token',
        { email: undefined },
      );
      throw new BadRequestException('Invalid or expired token');
    }

    if (candidate.resetToken.expiresAt.getTime() < Date.now()) {
      await this.logging.authFailure('password.reset', 'Reset token expired', {
        userId: candidate.id,
        email: candidate.email,
      });
      throw new BadRequestException('Reset token expired');
    }

    const isValid = await bcrypt.compare(dto.token, candidate.resetToken.hash);
    if (!isValid) {
      await this.logging.authFailure('password.reset', 'Invalid reset token', {
        userId: candidate.id,
        email: candidate.email,
      });
      throw new BadRequestException('Invalid reset token');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.usersService.setPassword(candidate.id, passwordHash);
    await this.usersService.clearResetToken(candidate.id);

    await this.logging.authSuccess('password.reset', 'Password updated', {
      userId: candidate.id,
      email: candidate.email,
    });

    const payload = {
      sub: candidate.id,
      email: candidate.email,
      isVerified: candidate.isVerified,
      ip,
      userAgent,
    };
    const token = this.jwtService.sign(payload);

    return {
      message: 'Password updated successfully',
      user: this.toAuthUser(candidate, token),
    };
  }

  async upsertGoogleUser(payload: {
    email: string;
    googleId: string;
    displayName?: string;
  }) {
    const existingByGoogle = await this.usersService.findByGoogleId(
      payload.googleId,
    );
    if (existingByGoogle) {
      await this.logging.authSuccess(
        'login.google',
        'Existing Google user login',
        {
          userId: existingByGoogle.id,
          email: existingByGoogle.email,
        },
      );
      return existingByGoogle;
    }

    const existingByEmail = await this.usersService.findByEmail(payload.email);
    if (existingByEmail) {
      const linked = await this.usersService.linkGoogleAccount(
        existingByEmail.id,
        {
          googleId: payload.googleId,
          displayName: payload.displayName,
        },
      );

      await this.logging.authSuccess(
        'login.google',
        'Linked Google account to existing user',
        { userId: linked.id, email: linked.email },
      );

      return linked;
    }

    const created = await this.usersService.createFromGoogle(payload);

    await this.logging.authSuccess('login.google', 'Created new Google user', {
      userId: created.id,
      email: created.email,
    });

    return created;
  }

  toAuthUser(user: User, token?: string): AuthUser {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      isVerified: user.isVerified,
      token: token ?? '',
    };
  }

  private async generateAndSendOtp(user: User, purpose: 'signup' | 'login') {
    const otp = this.generateOtp();
    const hash = await bcrypt.hash(otp, 10);
    await this.usersService.setPendingOtp(user.id, {
      hash,
      purpose,
      expiresAt: new Date(Date.now() + this.otpTtlMs),
      lastSentAt: new Date(),
      attempts: 0,
    });

    await this.mailService.sendOtpEmail(user.email, otp);
  }

  private generateOtp() {
    const maxExclusive = Math.pow(10, this.otpLength);
    const min = Math.pow(10, this.otpLength - 1);
    return String(randomInt(min, maxExclusive)).padStart(this.otpLength, '0');
  }

  private async findUserByResetToken(rawToken: string) {
    const users = await this.usersService.list();
    for (const user of users) {
      if (!user.resetToken) {
        continue;
      }

      const isMatch = await bcrypt.compare(rawToken, user.resetToken.hash);
      if (isMatch) {
        return user;
      }
    }

    return undefined;
  }
}
