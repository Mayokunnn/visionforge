import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly fromAddress: string;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      service: this.configService.get<string>('mail.service', 'gmail'),
      secure: this.configService.get<boolean>('mail.secure', false),
      auth: {
        user: this.configService.get<string>('mail.user'),
        pass: this.configService.get<string>('mail.pass'),
      },
    });

    this.fromAddress =
      this.configService.get<string>('mail.from') ?? 'no-reply@example.com';
  }

  async sendOtpEmail(to: string, otp: string) {
    await this.send({
      to,
      subject: 'Your Vision Forge verification code',
      html: `<p>Use the following one-time passcode to complete your action:</p><p><strong style="font-size:20px">${otp}</strong></p><p>This code will expire in 10 minutes.</p>`,
    });
  }

  async sendPasswordResetEmail(to: string, token: string) {
    const appUrl = this.configService.get<string>('app.url') ?? '';
    const resetLink = `${appUrl}/reset-password?token=${token}`;

    await this.send({
      to,
      subject: 'Reset your Vision Forge password',
      html: `<p>Click the link below to reset your password. If you did not request this, ignore this email.</p><p><a href="${resetLink}">${resetLink}</a></p><p>The link will expire shortly for your security.</p>`,
    });
  }

  private async send(options: { to: string; subject: string; html: string }) {
    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        ...options,
      });
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${options.to}`,
        error as Error,
      );
      throw error;
    }
  }
}
