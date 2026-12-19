import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthController } from './health/health.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { ProjectsModule } from './projects/projects.module.js';
import { CertificatesModule } from './certificates/certificates.module.js';
import { ProjectImagesModule } from './project-images/project-images.module.js';
import { CertificateImagesModule } from './certificate-images/certificate-images.module.js';
import { PersonalDataModule } from './personal-data/personal-data.module.js';
import { AuthModule } from './auth/auth.module.js';
import { StorageModule } from './storage/storage.module.js';
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // jangka waktu pembatasan = 1 menit
        limit: 5, // 5 kali percobaan
      },
    ]),
    PrismaModule,
    ProjectsModule,
    CertificatesModule,
    ProjectImagesModule,
    CertificateImagesModule,
    PersonalDataModule,
    AuthModule,
    StorageModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
