import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CertificateImagesController } from './certificate-images.controller.js';
import { CertificateImagesService } from './certificate-images.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [CertificateImagesController],
  providers: [CertificateImagesService],
})
export class CertificateImagesModule {}
