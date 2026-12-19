import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { CreateCertificateDto } from './dto/create-certificate.dto.js';
import { UpdateCertificateDto } from './dto/update-certificate.dto.js';
import { CertificatesService } from './certificates.service.js';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CertificateImagesService } from '../certificate-images/certificate-images.service.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { validateImageFile } from '../common/validators/image-file.validator.js';

@ApiTags('certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(
    private readonly certificatesService: CertificatesService,
    private readonly certificateImagesService: CertificateImagesService,
  ) {}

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

  @Get(':id/images')
  @ApiOperation({ summary: 'Get all images of a certificate' })
  @ApiResponse({
    status: 200,
    description: 'Certificate images successfully retrieved',
  })
  selectCertificateImages(@Param('id') id: string) {
    return this.certificateImagesService.selectByCertificate(id);
  }

  @Post(':id/images/upload')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  @ApiOperation({ summary: 'Upload an image to a certificate' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Certificate image successfully uploaded',
  })
  async uploadCertificateImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    // if (!file) throw new BadRequestException('File is required');
    // if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
    //   throw new BadRequestException('Unsupported image format');
    // }

    await validateImageFile(file); // pengganti validator lama yang di command, disini deteksi file-type aslinya juga

    return this.certificateImagesService.upload(
      id,
      file.buffer,
      file.originalname,
      file.mimetype,
    );
  }

  @Delete(':id/images/:imageId')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete an image from a certificate' })
  @ApiResponse({
    status: 200,
    description: 'Certificate image successfully deleted',
  })
  @ApiResponse({
    status: 404,
    description: 'Certificate image not found in this certificate',
  })
  deleteCertificateImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ) {
    return this.certificateImagesService.deleteByCertificate(id, imageId);
  }
}

// berarti aksesnya misal: domain/api/certificates/ -> untuk create dan get all
// atau: domain/api/certificates/1
