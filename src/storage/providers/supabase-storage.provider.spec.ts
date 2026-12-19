import { InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const supabaseMock = vi.hoisted(() => {
  const upload = vi.fn();
  const remove = vi.fn();
  const getPublicUrl = vi.fn();
  const from = vi.fn(() => ({ upload, remove, getPublicUrl }));
  const createClient = vi.fn(() => ({ storage: { from } }));

  return { upload, remove, getPublicUrl, from, createClient };
});

vi.mock('@supabase/supabase-js', () => ({
  createClient: supabaseMock.createClient,
}));

import { SupabaseStorageProvider } from './supabase-storage.provider.js';

describe('SupabaseStorageProvider', () => {
  let provider: SupabaseStorageProvider;

  beforeEach(() => {
    vi.clearAllMocks();
    supabaseMock.from.mockReturnValue({
      upload: supabaseMock.upload,
      remove: supabaseMock.remove,
      getPublicUrl: supabaseMock.getPublicUrl,
    });
    supabaseMock.getPublicUrl.mockReturnValue({
      data: { publicUrl: 'https://images.test/object.png' },
    });
    const config = {
      getOrThrow: vi.fn(
        (key: string) =>
          ({
            SUPABASE_URL: 'https://project.test',
            SUPABASE_SECRET_KEY: 'test-only-secret',
            SUPABASE_STORAGE_BUCKET: 'test-bucket',
          })[key],
      ),
    } as unknown as ConfigService;
    provider = new SupabaseStorageProvider(config);
  });

  it('uploads to the configured bucket without overwriting and returns a public URL', async () => {
    const file = Buffer.from('image');
    supabaseMock.upload.mockResolvedValue({
      data: { path: 'images/object.png' },
      error: null,
    });

    await expect(
      provider.upload(file, 'images/object.png', 'image/png'),
    ).resolves.toEqual({
      key: 'images/object.png',
      publicUrl: 'https://images.test/object.png',
    });
    expect(supabaseMock.from).toHaveBeenCalledWith('test-bucket');
    expect(supabaseMock.upload).toHaveBeenCalledWith(
      'images/object.png',
      file,
      {
        contentType: 'image/png',
        upsert: false,
        cacheControl: '3600',
      },
    );
    expect(supabaseMock.getPublicUrl).toHaveBeenCalledWith('images/object.png');
  });

  it('converts Supabase upload failures to an internal server error', async () => {
    supabaseMock.upload.mockResolvedValue({
      data: null,
      error: { message: 'upload rejected' },
    });

    await expect(
      provider.upload(Buffer.from('image'), 'images/object.png', 'image/png'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('deletes the requested object key', async () => {
    supabaseMock.remove.mockResolvedValue({ error: null });

    await expect(provider.delete('images/object.png')).resolves.toBeUndefined();
    expect(supabaseMock.remove).toHaveBeenCalledWith(['images/object.png']);
  });

  it('converts Supabase delete failures to an internal server error', async () => {
    supabaseMock.remove.mockResolvedValue({
      error: { message: 'delete rejected' },
    });

    await expect(provider.delete('images/object.png')).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
});
