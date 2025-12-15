import { Injectable, Logger } from '@nestjs/common';
import { Prisma, LogLevel, LogStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type LogContext = {
  userId?: string;
  email?: string;
  ip?: string;
  userAgent?: string;
  data?: Prisma.InputJsonValue;
};

@Injectable()
export class LoggingService {
  private readonly logger = new Logger(LoggingService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(
    action: string,
    status: LogStatus,
    level: LogLevel,
    message: string,
    ctx: LogContext = {},
  ) {
    try {
      await this.prisma.systemLog.create({
        data: {
          action,
          status,
          level,
          message,
          userId: ctx.userId,
          email: ctx.email,
          ip: ctx.ip,
          userAgent: ctx.userAgent,
          data: ctx.data,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to persist system log for action ${action}`,
        (error as Error).stack,
      );
    }
  }

  authSuccess(action: string, message: string, ctx: LogContext = {}) {
    return this.log(action, LogStatus.SUCCESS, LogLevel.INFO, message, ctx);
  }

  authFailure(action: string, message: string, ctx: LogContext = {}) {
    return this.log(action, LogStatus.FAILURE, LogLevel.WARN, message, ctx);
  }

  security(
    action: string,
    message: string,
    ctx: LogContext = {},
    status: LogStatus = LogStatus.FAILURE,
  ) {
    return this.log(action, status, LogLevel.SECURITY, message, ctx);
  }

  error(
    action: string,
    message: string,
    ctx: LogContext = {},
    status: LogStatus = LogStatus.FAILURE,
  ) {
    return this.log(action, status, LogLevel.ERROR, message, ctx);
  }
}
