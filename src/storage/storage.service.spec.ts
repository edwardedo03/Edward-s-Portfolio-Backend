import { describe, expect, it, vi } from 'vitest';
import { StorageService } from './storage.service.js';

describe('StorageService', () => {
  it('forwards upload, delete, and public URL operations to the provider', async () => {
    const provider = {
      upload: vi.fn().mockResolvedValue({
        key: 'images/a.png',
        publicUrl: 'https://images.test/a.png',
      }),
      delete: vi.fn().mockResolvedValue(undefined),
      getPublicUrl: vi.fn().mockReturnValue('https://images.test/a.png'),
    };
    const service = new StorageService(provider);
    const buffer = Buffer.from('image');

    await expect(
      service.upload(buffer, 'images/a.png', 'image/png'),
    ).resolves.toEqual({
      key: 'images/a.png',
      publicUrl: 'https://images.test/a.png',
    });
    await expect(service.delete('images/a.png')).resolves.toBeUndefined();
    expect(service.getPublicUrl('images/a.png')).toBe(
      'https://images.test/a.png',
    );
    expect(provider.upload).toHaveBeenCalledWith(
      buffer,
      'images/a.png',
      'image/png',
    );
    expect(provider.delete).toHaveBeenCalledWith('images/a.png');
    expect(provider.getPublicUrl).toHaveBeenCalledWith('images/a.png');
  });

  it('propagates provider failures', async () => {
    const service = new StorageService({
      upload: vi.fn().mockRejectedValue(new Error('storage unavailable')),
      delete: vi.fn(),
      getPublicUrl: vi.fn(),
    });

    await expect(
      service.upload(Buffer.from('image'), 'images/a.png', 'image/png'),
    ).rejects.toThrow('storage unavailable');
  });
});
