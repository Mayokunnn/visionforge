import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth.service';
import { SignupDto } from './dto/signup.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { LoginDto } from './dto/login.dto';
import { CurrentUser } from './decorators/current-user.decorator';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { ConfigService } from '@nestjs/config';
import { LoggingService } from '../logging/logging.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly logging: LoggingService,
  ) {}

  @Post('signup')
  @ApiOperation({
    summary: 'Create a new account',
    description:
      'Register a new user with email and password. An OTP will be sent to the provided email for verification. ' +
      'The password must be strong and the email must not be already registered.',
  })
  @ApiBody({ type: SignupDto })
  @ApiResponse({
    status: 201,
    description: 'Account created successfully. OTP sent to email.',
    schema: {
      example: {
        message: 'OTP sent to email for verification',
      },
    },
  })
  @ApiResponse({
    status: 409,
    description: 'Email is already registered and verified',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid input data (e.g., weak password, invalid email)',
  })
  signup(@Body() dto: SignupDto) {
    return this.authService.signup(dto);
  }

  @Post('verify-otp')
  @ApiOperation({
    summary: 'Verify OTP and complete signup',
    description:
      'Verify the 6-digit OTP code sent to your email during signup. ' +
      'Upon successful verification, your account will be activated and you will receive a JWT token for authentication.',
  })
  @ApiBody({ type: VerifyOtpDto })
  @ApiResponse({
    status: 200,
    description: 'OTP verified successfully. Returns JWT token and user info.',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'user@example.com',
        displayName: 'John Doe',
        isVerified: true,
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid OTP, expired OTP, or no pending verification',
  })
  async verifyOtp(@Req() req: Request, @Body() dto: VerifyOtpDto) {
    const user = await this.authService.verifyOtp(
      dto,
      req.ip,
      req.headers['user-agent'],
    );

    return user;
  }

  @Post('resend-otp')
  @ApiOperation({
    summary: 'Resend OTP verification code',
    description:
      'Request a new OTP code if the previous one expired or was not received. ' +
      'Can only be used for unverified accounts. Rate limited to prevent abuse (60 seconds between requests).',
  })
  @ApiBody({ type: ResendOtpDto })
  @ApiResponse({
    status: 200,
    description: 'New OTP sent successfully to email',
    schema: {
      example: {
        message: 'OTP resent',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'User not found, already verified, or OTP resent too recently (wait 60 seconds)',
  })
  resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  @Post('login')
  @ApiOperation({
    summary: 'Login with email and password',
    description:
      'Authenticate with your email and password. Your account must be verified before you can log in. ' +
      'Returns a JWT token that should be included in the Authorization header for protected endpoints.',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description:
      'Login successful. Returns JWT token valid for 24 hours and user info.',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'user@example.com',
        displayName: 'John Doe',
        isVerified: true,
        token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid email or password',
  })
  @ApiResponse({
    status: 403,
    description:
      'Account not verified. Please verify your email with the OTP sent during signup.',
  })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const userWithToken = await this.authService.validateUser(
      dto.email,
      dto.password,
      req.ip,
      req.headers['user-agent'],
    );

    return userWithToken;
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Logout (logs event, JWT remains valid until expiry)',
  })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(@Req() req: Request) {
    const user = req.user as AuthUser | undefined;

    // You can't destroy JWT server-side unless you implement blacklist
    await this.logging.authSuccess('logout', 'User logged out', {
      userId: user?.id,
      email: user?.email,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });

    return { message: 'Logged out' };
  }

  @Post('forgot-password')
  @ApiOperation({
    summary: 'Request password reset',
    description:
      'Request a password reset email. A unique reset token will be sent to the provided email address. ' +
      'The token is valid for 30 minutes and can only be used once.',
  })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Password reset email sent',
    schema: {
      example: {
        message: 'Password reset instructions sent',
      },
    },
  })
  @ApiResponse({ status: 400, description: 'User not found or not verified' })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @ApiOperation({
    summary: 'Reset password with token',
    description:
      'Reset your password using the token received via email. The token must be valid and not expired. ' +
      'Upon successful reset, you will receive a new JWT token and be automatically logged in.',
  })
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Password reset successfully, returns JWT token',
    schema: {
      example: {
        message: 'Password updated successfully',
        user: {
          id: '123e4567-e89b-12d3-a456-426614174000',
          email: 'user@example.com',
          displayName: 'John Doe',
          isVerified: true,
          token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or expired reset token',
  })
  async resetPassword(@Req() req: Request, @Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(
      dto,
      req.ip,
      req.headers['user-agent'],
    );

    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Get current user profile',
    description:
      "Retrieve the authenticated user's profile information. Requires a valid JWT token in the Authorization header.",
  })
  @ApiResponse({
    status: 200,
    description: 'User profile information',
    schema: {
      example: {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'user@example.com',
        displayName: 'John Doe',
        isVerified: true,
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing JWT token',
  })
  getProfile(@CurrentUser() user: AuthUser) {
    return user;
  }

  @Get('google')
  @ApiOperation({ summary: 'Initiate Google OAuth login' })
  @ApiResponse({ status: 302, description: 'Redirects to Google OAuth' })
  @UseGuards(GoogleAuthGuard)
  googleAuth() {}

  @Get('google/callback')
  @ApiOperation({ summary: 'Google OAuth callback' })
  @ApiResponse({ status: 302, description: 'Redirects to success URL' })
  @UseGuards(GoogleAuthGuard)
  googleCallback(@Req() req: Request, @Res() res: Response) {
    const redirectUrl =
      this.configService.get<string>('auth.googleRedirectSuccess') ?? '/';
    return res.redirect(redirectUrl);
  }
}
