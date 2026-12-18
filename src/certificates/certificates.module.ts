import { Module } from '@nestjs/common';
import { CertificatesController } from './certificates.controller.js';
import { CertificatesService } from './certificates.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CertificateImagesModule } from '../certificate-images/certificate-images.module.js';

@Module({
  imports: [PrismaModule, CertificateImagesModule],
  controllers: [CertificatesController],
  providers: [CertificatesService],
})
export class CertificatesModule {}
