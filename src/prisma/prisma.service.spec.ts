import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from './prisma.service.js';

describe('PrismaService lifecycle', () => {
  afterEach(() => vi.restoreAllMocks());

  it('connects and disconnects through Prisma lifecycle hooks', async () => {
    const service = new PrismaService({
      get: vi
        .fn()
        .mockReturnValue('postgresql://test:test@localhost:5432/test'),
    } as unknown as ConfigService);
    const connect = vi.spyOn(service, '$connect').mockResolvedValue(undefined);
    const disconnect = vi
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await service.onModuleInit();
    await service.onModuleDestroy();

    expect(connect).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
