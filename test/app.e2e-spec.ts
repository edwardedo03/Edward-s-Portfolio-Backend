import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import * as argon2 from 'argon2';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { STORAGE_PROVIDER } from '../src/storage/storage.constants.js';

const jwtSecret = 'e2e-test-only-secret-key';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pZ8AAAAASUVORK5CYII=',
  'base64',
);
const projectRecord = {
  id: 7n,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  projectName: 'Test Project',
  category: null,
  description: null,
  startDate: null,
  finishedDate: null,
  githubRepositoryUrl: null,
  images: [],
};
const certificateRecord = {
  id: 11n,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  certificateName: 'Test Certificate',
  category: null,
  certificateAuthority: null,
  dateObtained: null,
  credentialUrl: null,
  Images: [],
};

describe('Portfolio API (e2e)', () => {
  let app: INestApplication<App>;
  let passwordHash: string;
  let prisma: Record<string, Record<string, ReturnType<typeof vi.fn>>>;
  let storage: Record<string, ReturnType<typeof vi.fn>>;

  beforeAll(async () => {
    passwordHash = await argon2.hash('correct-password');
  });

  beforeEach(async () => {
    prisma = {
      admin: {
        findUnique: vi.fn(async ({ where }) =>
          where.email
            ? {
                id: 1n,
                email: 'admin@example.test',
                passwordHash,
              }
            : { id: where.id, email: 'admin@example.test' },
        ),
      },
      project: {
        findMany: vi.fn().mockResolvedValue([projectRecord]),
        findUnique: vi.fn().mockResolvedValue(projectRecord),
        create: vi.fn().mockResolvedValue(projectRecord),
        update: vi.fn().mockResolvedValue(projectRecord),
        delete: vi.fn().mockResolvedValue(projectRecord),
      },
      projectImage: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi
          .fn()
          .mockResolvedValue({ id: 21n, idProject: 7n, sort: null }),
        update: vi
          .fn()
          .mockResolvedValue({ id: 21n, idProject: 7n, sort: null }),
        delete: vi.fn().mockResolvedValue({ id: 21n }),
      },
      certificate: {
        findMany: vi.fn().mockResolvedValue([certificateRecord]),
        findUnique: vi.fn().mockResolvedValue(certificateRecord),
        create: vi.fn().mockResolvedValue(certificateRecord),
        update: vi.fn().mockResolvedValue(certificateRecord),
        delete: vi.fn().mockResolvedValue(certificateRecord),
      },
      certificateImage: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi
          .fn()
          .mockResolvedValue({ id: 22n, idCertificate: 11n, sort: null }),
        update: vi
          .fn()
          .mockResolvedValue({ id: 22n, idCertificate: 11n, sort: null }),
        delete: vi.fn().mockResolvedValue({ id: 22n }),
      },
      personalData: {
        findMany: vi.fn().mockResolvedValue([]),
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    storage = {
      upload: vi.fn().mockResolvedValue({
        key: 'uploads/test.png',
        publicUrl: 'https://images.test/uploads/test.png',
      }),
      delete: vi.fn().mockResolvedValue(undefined),
      getPublicUrl: vi
        .fn()
        .mockReturnValue('https://images.test/uploads/test.png'),
    };

    const config = {
      getOrThrow: vi.fn(
        (key: string) =>
          ({ JWT_SECRET: jwtSecret, JWT_EXPIRES_IN: '15m' })[key],
      ),
      get: vi.fn(),
    };
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(ConfigService)
      .useValue(config)
      .overrideProvider(STORAGE_PROVIDER)
      .useValue(storage)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableCors({
      origin: ['http://localhost:3001'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  async function login() {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@example.test', password: 'correct-password' })
      .expect(201);
    return response.body.accessToken as string;
  }

  it('serves public project listing and detail endpoints', async () => {
    await request(app.getHttpServer())
      .get('/api/projects')
      .expect(200)
      .expect((response) => {
        expect(response.body[0].id).toBe('7');
        expect(response.body[0].createdAt).toBe('2025-01-01T00:00:00.000Z');
      });
    await request(app.getHttpServer())
      .get('/api/projects/7')
      .expect(200)
      .expect((response) => expect(response.body.id).toBe('7'));
  });

  it('authenticates valid credentials and returns a signed expiring token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@example.test', password: 'correct-password' })
      .expect(201);

    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: '15m',
    });
    const payload = JSON.parse(
      Buffer.from(
        response.body.accessToken.split('.')[1],
        'base64url',
      ).toString(),
    );
    expect(payload).toMatchObject({ sub: '1', email: 'admin@example.test' });
    expect(payload.exp - payload.iat).toBe(900);
  });

  it('returns the same unauthorized response for an unknown admin and wrong password', async () => {
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'unknown@example.test', password: 'incorrect' })
      .expect(401);
    const wrongPassword = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'admin@example.test', password: 'incorrect' })
      .expect(401);

    expect(unknown.body.message).toBe(wrongPassword.body.message);
  });

  it('rejects protected project writes without a token and accepts a valid token', async () => {
    await request(app.getHttpServer())
      .post('/api/projects')
      .send({ projectName: 'New Project' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/projects')
      .set('Authorization', `Bearer ${await login()}`)
      .send({ projectName: 'New Project' })
      .expect(201);
  });

  it('applies DTO validation and rejects unknown fields', async () => {
    const token = await login();

    await request(app.getHttpServer())
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ projectName: '   ' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ projectName: 'Valid', isAdmin: true })
      .expect(400);
  });

  it('serves certificates publicly and protects certificate writes', async () => {
    await request(app.getHttpServer()).get('/api/certificates').expect(200);
    await request(app.getHttpServer())
      .post('/api/certificates')
      .send({})
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/certificates')
      .set('Authorization', `Bearer ${await login()}`)
      .send({ certificateName: 'New Certificate' })
      .expect(201);
  });

  it('validates and uploads an image through the protected storage endpoint', async () => {
    const token = await login();
    await request(app.getHttpServer())
      .post('/api/storage/upload')
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/storage/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(201);
    expect(storage.upload).toHaveBeenCalledWith(
      png,
      expect.stringMatching(/^uploads\/[0-9a-f-]{36}\.png$/),
      'image/png',
    );
  });

  it('rejects invalid upload contents, extensions, and files larger than 5 MiB', async () => {
    const token = await login();
    await request(app.getHttpServer())
      .post('/api/storage/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not an image'), {
        filename: 'invalid.png',
        contentType: 'image/png',
      })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/storage/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.jpg', contentType: 'image/png' })
      .expect(400);

    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
    const response = await request(app.getHttpServer())
      .post('/api/storage/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', oversized, {
        filename: 'large.png',
        contentType: 'image/png',
      });
    expect([400, 413]).toContain(response.status);
    expect(storage.upload).toHaveBeenCalledTimes(0);
  });

  it('uploads project images through the guarded Multer route', async () => {
    const token = await login();

    await request(app.getHttpServer())
      .post('/api/projects/7/images/upload')
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/projects/not-an-id/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(400);
    prisma.project.findUnique.mockResolvedValueOnce(null);
    await request(app.getHttpServer())
      .post('/api/projects/99/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(404);
    await request(app.getHttpServer())
      .post('/api/projects/7/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('note', 'missing file')
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/projects/7/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not an image'), {
        filename: 'invalid.png',
        contentType: 'image/png',
      })
      .expect(400);

    const response = await request(app.getHttpServer())
      .post('/api/projects/7/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(201);

    expect(response.body).toMatchObject({ id: '21', idProject: '7' });
    expect(storage.upload).toHaveBeenCalledTimes(1);
    expect(storage.upload).toHaveBeenCalledWith(
      png,
      expect.stringMatching(/^projects\/Test-Project\/[0-9a-f-]{36}\.png$/),
      'image/png',
    );
    expect(prisma.projectImage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ idProject: 7n, imageName: 'image.png' }),
    });
  });

  it('uploads certificate images through the guarded Multer route', async () => {
    const token = await login();

    await request(app.getHttpServer())
      .post('/api/certificates/11/images/upload')
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/certificates/not-an-id/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(400);
    prisma.certificate.findUnique.mockResolvedValueOnce(null);
    await request(app.getHttpServer())
      .post('/api/certificates/99/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(404);
    await request(app.getHttpServer())
      .post('/api/certificates/11/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('note', 'missing file')
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/certificates/11/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not an image'), {
        filename: 'invalid.png',
        contentType: 'image/png',
      })
      .expect(400);

    const response = await request(app.getHttpServer())
      .post('/api/certificates/11/images/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', png, { filename: 'image.png', contentType: 'image/png' })
      .expect(201);

    expect(response.body).toMatchObject({ id: '22', idCertificate: '11' });
    expect(storage.upload).toHaveBeenCalledTimes(1);
    expect(storage.upload).toHaveBeenCalledWith(
      png,
      expect.stringMatching(
        /^certificates\/Test-Certificate\/[0-9a-f-]{36}\.png$/,
      ),
      'image/png',
    );
    expect(prisma.certificateImage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        idCertificate: 11n,
        imageName: 'image.png',
      }),
    });
  });

  it('deletes project images through the guarded project-specific route', async () => {
    const token = await login();

    await request(app.getHttpServer())
      .delete('/api/projects/7/images/21')
      .expect(401);
    await request(app.getHttpServer())
      .delete('/api/projects/not-an-id/images/21')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
    prisma.projectImage.findFirst.mockImplementation(async ({ where }) => {
      const foreignImage = {
        id: 21n,
        idProject: 8n,
        storageKey: 'projects/Other-Project/image.png',
      };
      return where.id === foreignImage.id &&
        where.idProject === foreignImage.idProject
        ? foreignImage
        : null;
    });
    await request(app.getHttpServer())
      .delete('/api/projects/7/images/21')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    expect(prisma.projectImage.findFirst).toHaveBeenCalledWith({
      where: { id: 21n, idProject: 7n },
    });
    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.projectImage.delete).not.toHaveBeenCalled();

    prisma.projectImage.findFirst.mockResolvedValueOnce({
      id: 21n,
      idProject: 7n,
      storageKey: 'projects/Test-Project/image.png',
    });
    const response = await request(app.getHttpServer())
      .delete('/api/projects/7/images/21')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'Project image successfully deleted',
      storageDeleted: true,
    });
    expect(storage.delete).toHaveBeenCalledWith(
      'projects/Test-Project/image.png',
    );
    expect(prisma.projectImage.delete).toHaveBeenCalledWith({
      where: { id: 21n },
    });
  });

  it('deletes certificate images through the guarded certificate-specific route', async () => {
    const token = await login();

    await request(app.getHttpServer())
      .delete('/api/certificates/11/images/22')
      .expect(401);
    await request(app.getHttpServer())
      .delete('/api/certificates/not-an-id/images/22')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
    prisma.certificateImage.findFirst.mockImplementation(async ({ where }) => {
      const foreignImage = {
        id: 22n,
        idCertificate: 12n,
        storageKey: 'certificates/Other-Certificate/image.png',
      };
      return where.id === foreignImage.id &&
        where.idCertificate === foreignImage.idCertificate
        ? foreignImage
        : null;
    });
    await request(app.getHttpServer())
      .delete('/api/certificates/11/images/22')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    expect(prisma.certificateImage.findFirst).toHaveBeenCalledWith({
      where: { id: 22n, idCertificate: 11n },
    });
    expect(storage.delete).not.toHaveBeenCalled();
    expect(prisma.certificateImage.delete).not.toHaveBeenCalled();

    prisma.certificateImage.findFirst.mockResolvedValueOnce({
      id: 22n,
      idCertificate: 11n,
      storageKey: 'certificates/Test-Certificate/image.png',
    });
    const response = await request(app.getHttpServer())
      .delete('/api/certificates/11/images/22')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'Certificate image successfully deleted',
      storageDeleted: true,
    });
    expect(storage.delete).toHaveBeenCalledWith(
      'certificates/Test-Certificate/image.png',
    );
    expect(prisma.certificateImage.delete).toHaveBeenCalledWith({
      where: { id: 22n },
    });
  });

  it('limits login to five attempts per minute', async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'unknown@example.test', password: 'incorrect' })
        .expect(401);
    }

    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'unknown@example.test', password: 'incorrect' })
      .expect(429);
  });

  it('allows CORS from the configured frontend origin', async () => {
    await request(app.getHttpServer())
      .get('/api/projects')
      .set('Origin', 'http://localhost:3001')
      .expect('Access-Control-Allow-Origin', 'http://localhost:3001')
      .expect(200);
  });
});
