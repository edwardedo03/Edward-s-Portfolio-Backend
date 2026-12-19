import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Post('login') // ini endpointnya
  @UseGuards(ThrottlerGuard) // aktifin rate limit di endpoint
  @Throttle({ default: { limit: 5, ttl: 60000 } }) // nentuin batasannya
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }
}

// berarti kalo mau akses domain/api/auth/login
