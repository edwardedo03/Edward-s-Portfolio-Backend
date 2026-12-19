import { Logger, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';
import { ProjectImagesService } from './project-images.service.js';

const makeImage = (overrides = {}) => ({
  id: 20n,
  idProject: 10n,
  imageUrl: 'https://images.test/project.png',
  storageKey: 'projects/demo/image.png',
  imageName: 'project.png',
  sort: { toString: () => '2' },
  ...overrides,
});

describe('ProjectImagesService', () => {
  let prisma: {
    project: Record<string, ReturnType<typeof vi.fn>>;
    projectImage: Record<string, ReturnType<typeof vi.fn>>;
  };
  let storage: Record<string, ReturnType<typeof vi.fn>>;
  let service: ProjectImagesService;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    prisma = {
      project: {
        findUnique: vi.fn().mockResolvedValue({ id: 10n, projectName: 'Demo' }),
      },
      projectImage: {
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
        key: 'projects/Demo/generated.png',
        publicUrl: 'https://images.test/generated.png',
      }),
      delete: vi.fn().mockResolvedValue(undefined),
    };
    service = new ProjectImagesService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it('lists images and serializes BigInt and Decimal values', async () => {
    prisma.projectImage.findMany.mockResolvedValue([makeImage()]);

    await expect(service.selectByProject('10')).resolves.toMatchObject([
      { id: '20', idProject: '10', sort: '2' },
    ]);
    expect(prisma.projectImage.findMany).toHaveBeenCalledWith({
      where: { idProject: 10n },
      orderBy: { id: 'asc' },
    });
  });

  it('lists all image metadata records', async () => {
    prisma.projectImage.findMany.mockResolvedValue([makeImage()]);

    await expect(service.selectAll()).resolves.toMatchObject([{ id: '20' }]);
    expect(prisma.projectImage.findMany).toHaveBeenCalledWith({
      orderBy: { id: 'asc' },
    });
  });

  it('reports a missing image on direct lookup', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(null);

    await expect(service.selectOne('20')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('retrieves an image by BigInt ID and serializes its fields', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(makeImage());

    await expect(service.selectOne('20')).resolves.toMatchObject({
      id: '20',
      idProject: '10',
      sort: '2',
    });
    expect(prisma.projectImage.findUnique).toHaveBeenCalledWith({
      where: { id: 20n },
    });
  });

  it('creates metadata and validates an optional project relationship', async () => {
    prisma.projectImage.create.mockResolvedValue(makeImage());

    await expect(
      service.create({
        idProject: '10',
        imageUrl: 'https://images.test/a.png',
      }),
    ).resolves.toMatchObject({ id: '20', idProject: '10' });
    expect(prisma.project.findUnique).toHaveBeenCalledWith({
      where: { id: 10n },
    });
  });

  it('updates image metadata after confirming the image exists', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(makeImage());
    prisma.projectImage.update.mockResolvedValue(
      makeImage({ imageName: 'updated.png' }),
    );

    await expect(
      service.update('20', { imageName: 'updated.png' }),
    ).resolves.toMatchObject({
      imageName: 'updated.png',
    });
    expect(prisma.projectImage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 20n },
        data: { imageName: 'updated.png' },
      }),
    );
  });

  it('does not update a missing image', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(null);

    await expect(
      service.update('20', { imageName: 'updated.png' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.projectImage.update).not.toHaveBeenCalled();
  });

  it('uploads an image before saving its metadata and uses a UUID key', async () => {
    const calls: string[] = [];
    storage.upload.mockImplementation(async (_file, key) => {
      calls.push('storage');
      expect(key).toMatch(/^projects\/Demo\/[0-9a-f-]{36}\.png$/);
      return { key, publicUrl: 'https://images.test/generated.png' };
    });
    prisma.projectImage.create.mockImplementation(async ({ data }) => {
      calls.push('database');
      return makeImage(data);
    });

    await service.upload(
      '10',
      Buffer.from('image'),
      'original.PNG',
      'image/png',
    );

    expect(calls).toEqual(['storage', 'database']);
    expect(prisma.projectImage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        idProject: 10n,
        storageKey: expect.stringMatching(
          /^projects\/Demo\/[0-9a-f-]{36}\.png$/,
        ),
        imageName: 'original.PNG',
      }),
    });
  });

  it('does not upload an image when its project is missing', async () => {
    prisma.project.findUnique.mockResolvedValue(null);

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('handles a project deleted between existence checks and upload setup', async () => {
    prisma.project.findUnique
      .mockResolvedValueOnce({ id: 10n, projectName: 'Demo' })
      .mockResolvedValueOnce(null);

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('attempts storage cleanup when metadata insertion fails', async () => {
    const databaseError = new Error('database unavailable');
    prisma.projectImage.create.mockRejectedValue(databaseError);

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBe(databaseError);
    expect(storage.delete).toHaveBeenCalledWith('projects/Demo/generated.png');
  });

  it('preserves the database error when upload cleanup also fails', async () => {
    const databaseError = new Error('database unavailable');
    prisma.projectImage.create.mockRejectedValue(databaseError);
    storage.delete.mockRejectedValue(new Error('storage unavailable'));

    await expect(
      service.upload('10', Buffer.from('image'), 'original.png', 'image/png'),
    ).rejects.toBe(databaseError);
  });

  it('deletes storage before metadata for a direct image deletion', async () => {
    const calls: string[] = [];
    prisma.projectImage.findUnique.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => calls.push('storage'));
    prisma.projectImage.delete.mockImplementation(async () =>
      calls.push('database'),
    );

    await service.delete('20');

    expect(calls).toEqual(['storage', 'database']);
  });

  it('preserves image metadata when storage deletion fails', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(makeImage());
    storage.delete.mockRejectedValue(new Error('storage unavailable'));

    await expect(service.delete('20')).rejects.toThrow('storage unavailable');
    expect(prisma.projectImage.delete).not.toHaveBeenCalled();
  });

  it('propagates a metadata deletion failure after the storage file is already gone', async () => {
    const calls: string[] = [];
    const databaseError = new Error('database unavailable');
    prisma.projectImage.findUnique.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => {
      calls.push('storage');
    });
    prisma.projectImage.delete.mockImplementation(async () => {
      calls.push('database');
      throw databaseError;
    });

    await expect(service.delete('20')).rejects.toBe(databaseError);

    // The storage object is gone, but the failed database delete leaves its metadata behind.
    expect(calls).toEqual(['storage', 'database']);
  });

  it('deletes metadata without a storage call when no storage key exists', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(
      makeImage({ storageKey: null }),
    );

    await service.delete('20');

    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.projectImage.delete).toHaveBeenCalledWith({
      where: { id: 20n },
    });
  });

  it('reports a missing image on direct deletion', async () => {
    prisma.projectImage.findUnique.mockResolvedValue(null);

    await expect(service.delete('20')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(storage.delete).not.toHaveBeenCalled();
  });

  it('checks project ownership before deleting a nested image', async () => {
    prisma.projectImage.findFirst.mockResolvedValue(null);

    await expect(service.deleteByProject('10', '20')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.projectImage.delete).not.toHaveBeenCalled();
  });

  it('deletes a nested image from storage before its metadata', async () => {
    const calls: string[] = [];
    prisma.projectImage.findFirst.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => calls.push('storage'));
    prisma.projectImage.delete.mockImplementation(async () =>
      calls.push('database'),
    );

    await service.deleteByProject('10', '20');

    expect(calls).toEqual(['storage', 'database']);
    expect(prisma.projectImage.findFirst).toHaveBeenCalledWith({
      where: { id: 20n, idProject: 10n },
    });
  });

  it('preserves nested image metadata when storage deletion fails', async () => {
    prisma.projectImage.findFirst.mockResolvedValue(makeImage());
    storage.delete.mockRejectedValue(new Error('storage unavailable'));

    await expect(service.deleteByProject('10', '20')).rejects.toThrow(
      'storage unavailable',
    );
    expect(prisma.projectImage.delete).not.toHaveBeenCalled();
  });

  it('propagates a nested metadata deletion failure after storage succeeds', async () => {
    const calls: string[] = [];
    const databaseError = new Error('database unavailable');
    prisma.projectImage.findFirst.mockResolvedValue(makeImage());
    storage.delete.mockImplementation(async () => {
      calls.push('storage');
    });
    prisma.projectImage.delete.mockImplementation(async () => {
      calls.push('database');
      throw databaseError;
    });

    await expect(service.deleteByProject('10', '20')).rejects.toBe(
      databaseError,
    );

    // The storage object is gone, but the failed database delete leaves its metadata behind.
    expect(calls).toEqual(['storage', 'database']);
  });

  it('deletes all storage objects for a project sequentially', async () => {
    prisma.projectImage.findMany.mockResolvedValue([
      { storageKey: 'projects/a.png' },
      { storageKey: null },
      { storageKey: 'projects/b.png' },
    ]);

    await expect(service.cleanupStorageByProject('10')).resolves.toEqual({
      deletedFiles: 2,
    });
    expect(storage.delete.mock.calls).toEqual([
      ['projects/a.png'],
      ['projects/b.png'],
    ]);
    expect(prisma.projectImage.findMany).toHaveBeenCalledWith({
      where: { idProject: 10n },
      select: { storageKey: true },
    });
  });

  it('stops bulk cleanup after a later storage deletion fails', async () => {
    const storageError = new Error('second file could not be deleted');
    prisma.projectImage.findMany.mockResolvedValue([
      { storageKey: 'projects/a.png' },
      { storageKey: 'projects/b.png' },
      { storageKey: 'projects/c.png' },
    ]);
    storage.delete
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(storageError);

    await expect(service.cleanupStorageByProject('10')).rejects.toBe(
      storageError,
    );

    expect(storage.delete.mock.calls).toEqual([
      ['projects/a.png'],
      ['projects/b.png'],
    ]);
  });
});
