import { Logger, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { CertificateImagesService } from './certificate-images.service.js';

const makeImage = (overrides = {}) => ({
  id: 20n,
  idCertificate: 10n,
  imageUrl: 'https://images.test/certificate.png',
  storageKey: 'certificates/security/certificate.png',
  imageName: 'certificate.png',
  sort: { toString: () => '1' },
  ...overrides,
});

describe('CertificateImagesService', () => {
  let prisma: {
    certificate: Record<string, ReturnType<typeof vi.fn>>;
    certificateImage: Record<string, ReturnType<typeof vi.fn>>;
  };
  let storage: Record<string, ReturnType<typeof vi.fn>>;
  let service: CertificateImagesService;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    prisma = {
      certificate: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ certificateName: 'Security Certificate' }),
      },
      certificateImage: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    storage = {
      upload: vi.fn().mockResolvedValue({
        key: 'certificates/security/generated.png',
        publicUrl: 'https://images.test/generated.png',
      }),
      delete: vi.fn().mockResolvedValue(undefined),
    };
    service = new CertificateImagesService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it('lists images for the requested certificate and serializes IDs', async () => {
    prisma.certificateImage.findMany.mockResolvedValue([makeImage()]);

    await expect(service.selectByCertificate('10')).resolves.toMatchObject([
      { id: '20', idCertificate: '10', sort: '1' },
    ]);
    expect(prisma.certificateImage.findMany).toHaveBeenCalledWith({
      where: { idCertificate: 10n },
      orderBy: { id: 'asc' },
    });
  });

  it('does not list images for a missing certificate', async () => {
    prisma.certificate.findUnique.mockResolvedValue(null);

    await expect(service.selectByCertificate('10')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.certificateImage.findMany).not.toHaveBeenCalled();
  });

  it('lists all certificate image metadata', async () => {
    prisma.certificateImage.findMany.mockResolvedValue([makeImage()]);

    await expect(service.selectAll()).resolves.toMatchObject([{ id: '20' }]);
    expect(prisma.certificateImage.findMany).toHaveBeenCalledWith({
      orderBy: { id: 'asc' },
    });
  });

  it('retrieves image metadata by ID and reports a missing image', async () => {
    prisma.certificateImage.findUnique
      .mockResolvedValueOnce(makeImage())
      .mockResolvedValueOnce(null);

    await expect(service.selectOne('20')).resolves.toMatchObject({ id: '20' });
    await expect(service.selectOne('20')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates metadata and checks an optional certificate relationship', async () => {
    prisma.certificateImage.create.mockResolvedValue(makeImage());

    await expect(
      service.create({
        idCertificate: '10',
        imageUrl: 'https://images.test/a.png',
      }),
    ).resolves.toMatchObject({ id: '20', idCertificate: '10' });
    expect(prisma.certificate.findUnique).toHaveBeenCalledWith({
      where: { id: 10n },
    });
  });

  it('uploads a UUID-named image before inserting metadata', async () => {
    const calls: string[] = [];
    prisma.certificateImage.create.mockImplementation(async ({ data }) => {
      calls.push('database');
      return makeImage(data);
    });
    storage.upload.mockImplementation(async (_file, key) => {
      calls.push('storage');
      expect(key).toMatch(
        /^certificates\/Security-Certificate\/[0-9a-f-]{36}\.png$/,
      );
      return { key, publicUrl: 'https://images.test/generated.png' };
    });

    await service.upload(
      '10',
      Buffer.from('image'),
      'original.PNG',
      'image/png',
    );

    expect(calls).toEqual(['storage', 'database']);
    expect(prisma.certificateImage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        idCertificate: 10n,
        storageKey: expect.stringMatching(
          /^certificates\/Security-Certificate\/[0-9a-f-]{36}\.png$/,
        ),
        imageName: 'original.PNG',
      }),
    });
  });

  it('does not upload an image when its certificate is missing', async () => {
    prisma.certificate.findUnique.mockResolvedValue(null);

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('attempts to clean up the uploaded object when metadata insertion fails', async () => {
    const insertError = new Error('database unavailable');
    prisma.certificateImage.create.mockRejectedValue(insertError);

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBe(insertError);
    expect(storage.delete).toHaveBeenCalledWith(
      'certificates/security/generated.png',
    );
  });

  it('preserves the database error when upload cleanup also fails', async () => {
    const insertError = new Error('database unavailable');
    prisma.certificateImage.create.mockRejectedValue(insertError);
    storage.delete.mockRejectedValue(new Error('storage unavailable'));

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBe(insertError);
  });

  it('updates an existing image and checks a new certificate relationship', async () => {
    prisma.certificateImage.findUnique.mockResolvedValue(makeImage());
    prisma.certificateImage.update.mockResolvedValue(
      makeImage({ idCertificate: 11n }),
    );

    await expect(
      service.update('20', { idCertificate: '11' }),
    ).resolves.toMatchObject({
      idCertificate: '11',
    });
    expect(prisma.certificateImage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 20n },
        data: { idCertificate: 11n },
      }),
    );
  });

  it('does not update a missing image', async () => {
    prisma.certificateImage.findUnique.mockResolvedValue(null);

    await expect(
      service.update('20', { imageName: 'updated.png' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.certificateImage.update).not.toHaveBeenCalled();
  });

  it('allows an image to be detached from its certificate', async () => {
    prisma.certificateImage.findUnique.mockResolvedValue(makeImage());
    prisma.certificateImage.update.mockResolvedValue(
      makeImage({ idCertificate: null }),
    );

    await expect(
      service.update('20', { idCertificate: null }),
    ).resolves.toMatchObject({
      idCertificate: null,
    });
    expect(prisma.certificateImage.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { idCertificate: null } }),
    );
  });

  it('deletes a direct image from storage before deleting metadata', async () => {
    const calls: string[] = [];
    prisma.certificateImage.findUnique.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => calls.push('storage'));
    prisma.certificateImage.delete.mockImplementation(async () =>
      calls.push('database'),
    );

    await service.delete('20');

    expect(calls).toEqual(['storage', 'database']);
  });

  it('does not delete certificate image metadata when storage deletion fails', async () => {
    prisma.certificateImage.findUnique.mockResolvedValue(makeImage());
    storage.delete.mockRejectedValue(new Error('storage unavailable'));

    await expect(service.delete('20')).rejects.toThrow('storage unavailable');
    expect(prisma.certificateImage.delete).not.toHaveBeenCalled();
  });

  it('propagates a metadata deletion failure after the storage file is already gone', async () => {
    const calls: string[] = [];
    const databaseError = new Error('database unavailable');
    prisma.certificateImage.findUnique.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => {
      calls.push('storage');
    });
    prisma.certificateImage.delete.mockImplementation(async () => {
      calls.push('database');
      throw databaseError;
    });

    await expect(service.delete('20')).rejects.toBe(databaseError);

    // The storage object is gone, but the failed database delete leaves its metadata behind.
    expect(calls).toEqual(['storage', 'database']);
  });

  it('deletes metadata without a storage call when no storage key exists', async () => {
    prisma.certificateImage.findUnique.mockResolvedValue(
      makeImage({ storageKey: null }),
    );

    await service.delete('20');

    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.certificateImage.delete).toHaveBeenCalledWith({
      where: { id: 20n },
    });
  });

  it('reports a missing image on direct deletion', async () => {
    prisma.certificateImage.findUnique.mockResolvedValue(null);

    await expect(service.delete('20')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('checks certificate ownership before nested deletion', async () => {
    prisma.certificateImage.findFirst.mockResolvedValue(null);

    await expect(
      service.deleteByCertificate('10', '20'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.certificateImage.delete).not.toHaveBeenCalled();
  });

  it('deletes a nested image from storage before metadata', async () => {
    const calls: string[] = [];
    prisma.certificateImage.findFirst.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => calls.push('storage'));
    prisma.certificateImage.delete.mockImplementation(async () =>
      calls.push('database'),
    );

    await service.deleteByCertificate('10', '20');

    expect(calls).toEqual(['storage', 'database']);
    expect(prisma.certificateImage.findFirst).toHaveBeenCalledWith({
      where: { id: 20n, idCertificate: 10n },
    });
  });

  it('preserves nested certificate image metadata when storage deletion fails', async () => {
    prisma.certificateImage.findFirst.mockResolvedValue(makeImage());
    storage.delete.mockRejectedValue(new Error('storage unavailable'));

    await expect(service.deleteByCertificate('10', '20')).rejects.toThrow(
      'storage unavailable',
    );
    expect(prisma.certificateImage.delete).not.toHaveBeenCalled();
  });

  it('propagates nested metadata deletion failure after storage succeeds', async () => {
    const calls: string[] = [];
    const databaseError = new Error('database unavailable');
    prisma.certificateImage.findFirst.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => {
      calls.push('storage');
    });
    prisma.certificateImage.delete.mockImplementation(async () => {
      calls.push('database');
      throw databaseError;
    });

    await expect(service.deleteByCertificate('10', '20')).rejects.toBe(
      databaseError,
    );

    // The storage object is gone, but the failed database delete leaves its metadata behind.
    expect(calls).toEqual(['storage', 'database']);
  });

  it('deletes all certificate storage objects sequentially', async () => {
    prisma.certificateImage.findMany.mockResolvedValue([
      { storageKey: 'certificates/a.png' },
      { storageKey: null },
      { storageKey: 'certificates/b.png' },
    ]);

    await expect(service.cleanupStorageByCertificate('10')).resolves.toEqual({
      deletedFiles: 2,
    });
    expect(storage.delete.mock.calls).toEqual([
      ['certificates/a.png'],
      ['certificates/b.png'],
    ]);
  });

  it('stops bulk cleanup after a later storage deletion fails', async () => {
    const storageError = new Error('second file could not be deleted');
    prisma.certificateImage.findMany.mockResolvedValue([
      { storageKey: 'certificates/a.png' },
      { storageKey: 'certificates/b.png' },
      { storageKey: 'certificates/c.png' },
    ]);
    storage.delete
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(storageError);

    await expect(service.cleanupStorageByCertificate('10')).rejects.toBe(
      storageError,
    );

    expect(storage.delete.mock.calls).toEqual([
      ['certificates/a.png'],
      ['certificates/b.png'],
    ]);
  });
});
