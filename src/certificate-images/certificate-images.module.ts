import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CertificateImagesController } from './certificate-images.controller.js';
import { CertificateImagesService } from './certificate-images.service.js';
import { StorageModule } from '../storage/storage.module.js';

@Module({
  imports: [PrismaModule, StorageModule],
  controllers: [CertificateImagesController],
  providers: [CertificateImagesService],
  exports: [CertificateImagesService],
})
export class CertificateImagesModule {}
