import { PartialType } from '@nestjs/mapped-types';
import { CreateCertificateImageDto } from './create-certificate-image.dto.js';

export class UpdateCertificateImageDto extends PartialType(
  CreateCertificateImageDto,
) {}
