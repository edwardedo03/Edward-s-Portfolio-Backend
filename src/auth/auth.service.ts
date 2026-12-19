import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(email: string, password: string) {
    // endpoint login
    const admin = await this.prisma.admin.findUnique({
      // cari akun dari email yang di masukin di field
      where: {
        email: email,
      },
    });

    if (!admin) {
      throw new UnauthorizedException('Invalid email or password'); // pesannya sama supaya orang yg coba akses ga tau email apa yang terdaftar
    }

    const isPasswordValid = await argon2.verify(admin.passwordHash, password); // cek password yang di masukin sama dengan password hash yang tersimpan di database. formatnya (password yang di masukin, password hash yang tersimpan di database)

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password'); // pesannya sama supaya orang yg coba akses ga tau email apa yang terdaftar
    }

    const payload = { sub: admin.id.toString(), email: admin.email }; // payload yang akan di masukin ke jwt. sub itu id dari admin, email itu email dari admin

    const accessToken = this.jwtService.sign(payload); // bikin jwt dengan payload yang di masukin ke jwt. formatnya (payload, options). options itu optional, kalo ga di masukin maka akan pake default options yang ada di jwt.module.ts

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.configService.getOrThrow<string>('JWT_EXPIRES_IN'),
    }; // response API kalo berhasil
  }
}
