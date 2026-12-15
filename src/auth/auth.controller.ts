import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Post('login') // ini endpointnya
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }
}

// berarti kalo mau akses domain/api/auth/login
