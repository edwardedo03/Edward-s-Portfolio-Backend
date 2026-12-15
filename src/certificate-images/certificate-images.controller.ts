import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CreateCertificateImageDto } from './dto/create-certificate-image.dto.js';
import { UpdateCertificateImageDto } from './dto/update-certificate-image.dto.js';
import { CertificateImagesService } from './certificate-images.service.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@ApiTags('certificate-images')
@Controller('certificate-images')
export class CertificateImagesController {
  constructor(
    private readonly certificateImagesService: CertificateImagesService,
  ) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create a certificate image' })
  @ApiResponse({
    status: 201,
    description: 'Certificate image successfully created',
  })
  @ApiResponse({ status: 400, description: 'Invalid certificate image data' })
  @ApiResponse({ status: 404, description: 'Referenced certificate not found' })
  create(@Body() dto: CreateCertificateImageDto) {
    return this.certificateImagesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all certificate images' })
  @ApiResponse({
    status: 200,
    description: 'Certificate images successfully retrieved',
  })
  selectAll() {
    return this.certificateImagesService.selectAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a certificate image by ID' })
  @ApiResponse({
    status: 200,
    description: 'Certificate image successfully retrieved',
  })
  @ApiResponse({ status: 400, description: 'Invalid certificate image ID' })
  @ApiResponse({ status: 404, description: 'Certificate image not found' })
  selectOne(@Param('id') id: string) {
    return this.certificateImagesService.selectOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update a certificate image' })
  @ApiResponse({
    status: 200,
    description: 'Certificate image successfully updated',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid certificate image ID or data',
  })
  @ApiResponse({
    status: 404,
    description: 'Certificate image or referenced certificate not found',
  })
  update(@Param('id') id: string, @Body() dto: UpdateCertificateImageDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    return this.certificateImagesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete a certificate image' })
  @ApiResponse({
    status: 200,
    description: 'Certificate image successfully deleted',
  })
  @ApiResponse({ status: 400, description: 'Invalid certificate image ID' })
  @ApiResponse({ status: 404, description: 'Certificate image not found' })
  delete(@Param('id') id: string) {
    return this.certificateImagesService.delete(id);
  }
}
