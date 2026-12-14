import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateCertificateImageDto } from './dto/create-certificate-image.dto.js';
import { UpdateCertificateImageDto } from './dto/update-certificate-image.dto.js';
import { CertificateImagesService } from './certificate-images.service.js';

@Controller('certificate-images')
export class CertificateImagesController {
  constructor(
    private readonly certificateImagesService: CertificateImagesService,
  ) {}

  @Post()
  create(@Body() dto: CreateCertificateImageDto) {
    return this.certificateImagesService.create(dto);
  }

  @Get()
  selectAll() {
    return this.certificateImagesService.selectAll();
  }

  @Get(':id')
  selectOne(@Param('id') id: string) {
    return this.certificateImagesService.selectOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCertificateImageDto) {
    return this.certificateImagesService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.certificateImagesService.delete(id);
  }
}
