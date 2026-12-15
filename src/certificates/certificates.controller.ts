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
import { CreateCertificateDto } from './dto/create-certificate.dto.js';
import { UpdateCertificateDto } from './dto/update-certificate.dto.js';
import { CertificatesService } from './certificates.service.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@ApiTags('certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create a certificate' })
  @ApiResponse({ status: 201, description: 'Certificate successfully created' })
  @ApiResponse({ status: 400, description: 'Invalid certificate data' })
  create(@Body() dto: CreateCertificateDto) {
    return this.certificatesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all certificates' })
  @ApiResponse({
    status: 200,
    description: 'Certificates successfully retrieved',
  })
  selectAll() {
    return this.certificatesService.selectAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a certificate by ID' })
  @ApiResponse({
    status: 200,
    description: 'Certificate successfully retrieved',
  })
  @ApiResponse({ status: 400, description: 'Invalid certificate ID' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  selectOne(@Param('id') id: string) {
    return this.certificatesService.selectOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update a certificate' })
  @ApiResponse({ status: 200, description: 'Certificate successfully updated' })
  @ApiResponse({ status: 400, description: 'Invalid certificate ID or data' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  update(@Param('id') id: string, @Body() dto: UpdateCertificateDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    return this.certificatesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete a certificate' })
  @ApiResponse({ status: 200, description: 'Certificate successfully deleted' })
  @ApiResponse({ status: 400, description: 'Invalid certificate ID' })
  @ApiResponse({ status: 404, description: 'Certificate not found' })
  delete(@Param('id') id: string) {
    return this.certificatesService.delete(id);
  }
}

// berarti aksesnya misal: domain/api/certificates/ -> untuk create dan get all
// atau: domain/api/certificates/1
