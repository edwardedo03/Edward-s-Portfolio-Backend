import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectImagesService } from '../project-images/project-images.service.js';
import { StorageService } from '../storage/storage.service.js';
import { ProjectsService } from './projects.service.js';

const makeProject = (overrides = {}) => ({
  id: 7n,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  projectName: 'Portfolio',
  category: null,
  description: null,
  startDate: null,
  finishedDate: null,
  githubRepositoryUrl: null,
  images: [{ id: 8n, idProject: 7n, sort: { toString: () => '1.5' } }],
  ...overrides,
});

describe('ProjectsService', () => {
  let prisma: {
    project: Record<string, ReturnType<typeof vi.fn>>;
  };
  let cleanupStorageByProject: ReturnType<typeof vi.fn>;
  let service: ProjectsService;

  beforeEach(() => {
    prisma = {
      project: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    cleanupStorageByProject = vi.fn().mockResolvedValue({ deletedFiles: 0 });
    service = new ProjectsService(
      prisma as unknown as PrismaService,
      { cleanupStorageByProject } as unknown as ProjectImagesService,
    );
  });

  it('lists projects with BigInt and Decimal values serialized', async () => {
    prisma.project.findMany.mockResolvedValue([makeProject()]);

    await expect(service.selectAll()).resolves.toMatchObject([
      { id: '7', images: [{ id: '8', idProject: '7', sort: '1.5' }] },
    ]);
    expect(prisma.project.findMany).toHaveBeenCalledWith({
      include: { images: true },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('retrieves a project by a parsed BigInt ID', async () => {
    prisma.project.findUnique.mockResolvedValue(makeProject());

    await expect(service.selectOne('7')).resolves.toMatchObject({ id: '7' });
    expect(prisma.project.findUnique).toHaveBeenCalledWith({
      where: { id: 7n },
      include: { images: true },
    });
  });

  it('serializes nullable image relation fields', async () => {
    prisma.project.findUnique.mockResolvedValue(
      makeProject({ images: [{ id: 8n, idProject: null, sort: null }] }),
    );

    await expect(service.selectOne('7')).resolves.toMatchObject({
      images: [{ id: '8', idProject: null, sort: null }],
    });
  });

  it('throws when a project does not exist', async () => {
    prisma.project.findUnique.mockResolvedValue(null);

    await expect(service.selectOne('7')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates a project and converts date strings to Date values', async () => {
    const project = makeProject();
    prisma.project.create.mockResolvedValue(project);
    const dto = { projectName: 'Portfolio', startDate: '2025-01-02' };

    await expect(service.create(dto as never)).resolves.toMatchObject({
      id: '7',
    });
    expect(prisma.project.create).toHaveBeenCalledWith({
      data: {
        projectName: 'Portfolio',
        category: undefined,
        description: undefined,
        startDate: new Date('2025-01-02'),
        finishedDate: undefined,
        githubRepositoryUrl: undefined,
      },
      include: { images: true },
    });
  });

  it('updates an existing project', async () => {
    prisma.project.findUnique.mockResolvedValue(makeProject());
    prisma.project.update.mockResolvedValue(
      makeProject({ description: 'Updated' }),
    );

    await expect(
      service.update('7', { description: 'Updated' }),
    ).resolves.toMatchObject({
      id: '7',
      description: 'Updated',
    });
    expect(prisma.project.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 7n } }),
    );
  });

  it('does not update or delete a missing project', async () => {
    prisma.project.findUnique.mockResolvedValue(null);

    await expect(
      service.update('7', { description: 'Updated' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.delete('7')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.project.update).not.toHaveBeenCalled();
    expect(cleanupStorageByProject).not.toHaveBeenCalled();
    expect(prisma.project.delete).not.toHaveBeenCalled();
  });

  it('cleans up project image objects before deleting the project row', async () => {
    const calls: string[] = [];
    prisma.project.findUnique.mockResolvedValue(makeProject());
    cleanupStorageByProject.mockImplementation(async () =>
      calls.push('storage'),
    );
    prisma.project.delete.mockImplementation(async () => {
      calls.push('database');
      return makeProject();
    });

    await service.delete('7');

    expect(calls).toEqual(['storage', 'database']);
    expect(prisma.project.delete).toHaveBeenCalledWith({ where: { id: 7n } });
  });

  it('does not delete the project when storage cleanup fails', async () => {
    prisma.project.findUnique.mockResolvedValue(makeProject());
    cleanupStorageByProject.mockRejectedValue(new Error('storage unavailable'));

    await expect(service.delete('7')).rejects.toThrow('storage unavailable');
    expect(prisma.project.delete).not.toHaveBeenCalled();
  });

  it('does not delete the project after bulk image cleanup partially fails', async () => {
    const storageError = new Error('second file could not be deleted');
    const composedPrisma = {
      project: {
        findUnique: vi.fn().mockResolvedValue(makeProject()),
        delete: vi.fn(),
      },
      projectImage: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { storageKey: 'projects/a.png' },
            { storageKey: 'projects/b.png' },
            { storageKey: 'projects/c.png' },
          ]),
      },
    };
    const storage = {
      delete: vi
        .fn()
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(storageError),
    };
    const images = new ProjectImagesService(
      composedPrisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
    const projects = new ProjectsService(
      composedPrisma as unknown as PrismaService,
      images,
    );

    await expect(projects.delete('7')).rejects.toBe(storageError);

    expect(storage.delete.mock.calls).toEqual([
      ['projects/a.png'],
      ['projects/b.png'],
    ]);
    expect(composedPrisma.project.delete).not.toHaveBeenCalled();
  });

  it('propagates project row deletion failure after image files have been removed', async () => {
    const calls: string[] = [];
    const databaseError = new Error('database unavailable');
    const composedPrisma = {
      project: {
        findUnique: vi.fn().mockResolvedValue(makeProject()),
        delete: vi.fn().mockImplementation(async () => {
          calls.push('database');
          throw databaseError;
        }),
      },
      projectImage: {
        findMany: vi.fn().mockResolvedValue([{ storageKey: 'projects/a.png' }]),
      },
    };
    const storage = {
      delete: vi.fn().mockImplementation(async () => {
        calls.push('storage');
      }),
    };
    const images = new ProjectImagesService(
      composedPrisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
    const projects = new ProjectsService(
      composedPrisma as unknown as PrismaService,
      images,
    );

    await expect(projects.delete('7')).rejects.toBe(databaseError);

    // The object is already gone when the failed project-row deletion leaves its metadata behind.
    expect(calls).toEqual(['storage', 'database']);
  });

  it('propagates Prisma errors from project listing', async () => {
    prisma.project.findMany.mockRejectedValue(
      new Error('database unavailable'),
    );

    await expect(service.selectAll()).rejects.toThrow('database unavailable');
  });
});
