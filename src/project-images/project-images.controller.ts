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
import { CreateProjectImageDto } from './dto/create-project-image.dto.js';
import { UpdateProjectImageDto } from './dto/update-project-image.dto.js';
import { ProjectImagesService } from './project-images.service.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { FileInterceptor } from '@nestjs/platform-express';

@ApiTags('project-images')
@Controller('project-images')
export class ProjectImagesController {
  constructor(private readonly projectImagesService: ProjectImagesService) {}

  @Post(':idProject/upload')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiOperation({ summary: 'Upload an image for a project' })
  @ApiResponse({
    status: 201,
    description: 'Project image successfully uploaded',
  })
  async upload(
    @Param('idProject') idProject: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp']; // jenis-jenis image yg dibolehin

    if (!allowedMimeTypes.includes(file.mimetype)) {
      // cek sesuai jenis image yg dibolehin ga
      throw new BadRequestException('Unsupported image format');
    }

    return this.projectImagesService.upload(
      // panggil fungsi upload nya
      idProject,
      file.buffer,
      file.originalname,
      file.mimetype,
    );
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create a project image' })
  @ApiResponse({
    status: 201,
    description: 'Project image successfully created',
  })
  @ApiResponse({ status: 400, description: 'Invalid project image data' })
  @ApiResponse({ status: 404, description: 'Referenced project not found' })
  create(@Body() dto: CreateProjectImageDto) {
    return this.projectImagesService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all project images' })
  @ApiResponse({
    status: 200,
    description: 'Project images successfully retrieved',
  })
  selectAll() {
    return this.projectImagesService.selectAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project image by ID' })
  @ApiResponse({
    status: 200,
    description: 'Project image successfully retrieved',
  })
  @ApiResponse({ status: 400, description: 'Invalid project image ID' })
  @ApiResponse({ status: 404, description: 'Project image not found' })
  selectOne(@Param('id') id: string) {
    return this.projectImagesService.selectOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update a project image' })
  @ApiResponse({
    status: 200,
    description: 'Project image successfully updated',
  })
  @ApiResponse({ status: 400, description: 'Invalid project image ID or data' })
  @ApiResponse({
    status: 404,
    description: 'Project image or referenced project not found',
  })
  update(@Param('id') id: string, @Body() dto: UpdateProjectImageDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    return this.projectImagesService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete a project image' })
  @ApiResponse({
    status: 200,
    description: 'Project image successfully deleted',
  })
  @ApiResponse({ status: 400, description: 'Invalid project image ID' })
  @ApiResponse({ status: 404, description: 'Project image not found' })
  delete(@Param('id') id: string) {
    return this.projectImagesService.delete(id);
  }
}
