import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const password = 'correct horse battery staple';
  let passwordHash: string;
  let findAdmin: ReturnType<typeof vi.fn>;
  let sign: ReturnType<typeof vi.fn>;
  let service: AuthService;

  beforeAll(async () => {
    passwordHash = await argon2.hash(password);
  });

  beforeEach(() => {
    findAdmin = vi.fn().mockResolvedValue({
      id: 12n,
      email: 'admin@example.test',
      passwordHash,
    });
    sign = vi.fn().mockReturnValue('signed.jwt.token');
    service = new AuthService(
      { admin: { findUnique: findAdmin } } as unknown as PrismaService,
      { sign } as unknown as JwtService,
      {
        getOrThrow: vi.fn().mockReturnValue('15m'),
      } as unknown as ConfigService,
    );
  });

  it('verifies the password and signs a token with a string subject', async () => {
    await expect(
      service.login('admin@example.test', password),
    ).resolves.toEqual({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: '15m',
    });

    expect(findAdmin).toHaveBeenCalledWith({
      where: { email: 'admin@example.test' },
    });
    expect(sign).toHaveBeenCalledWith({
      sub: '12',
      email: 'admin@example.test',
    });
  });

  it('returns the configured token expiration', async () => {
    const configService = {
      getOrThrow: vi.fn().mockReturnValue('30m'),
    } as unknown as ConfigService;
    service = new AuthService(
      { admin: { findUnique: findAdmin } } as unknown as PrismaService,
      { sign } as unknown as JwtService,
      configService,
    );

    await expect(
      service.login('admin@example.test', password),
    ).resolves.toMatchObject({
      expiresIn: '30m',
    });
  });

  it('uses the same unauthorized response when the admin is missing', async () => {
    findAdmin.mockResolvedValue(null);

    await expect(
      service.login('unknown@example.test', password),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    expect(sign).not.toHaveBeenCalled();
  });

  it('uses the same unauthorized response when the password is incorrect', async () => {
    await expect(
      service.login('admin@example.test', 'incorrect'),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
    expect(sign).not.toHaveBeenCalled();
  });
});
