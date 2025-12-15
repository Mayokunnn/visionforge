import { IsEmail, IsNotEmpty, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyOtpDto {
  @ApiProperty({
    description: 'User email address',
    example: 'user@example.com',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    description: 'OTP code (4-8 digits)',
    example: '123456',
    minLength: 4,
    maxLength: 8,
  })
  @Length(4, 8)
  @IsNotEmpty()
  otp!: string;
}
