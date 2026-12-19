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
import { ProjectsService } from './projects.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import {
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { ProjectImagesService } from '../project-images/project-images.service.js';
import { FileInterceptor } from '@nestjs/platform-express';
import { validateImageFile } from '../common/validators/image-file.validator.js';

@ApiTags('projects')
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly projectImagesService: ProjectImagesService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiOperation({ summary: 'Create a new project' })
  @ApiResponse({ status: 201, description: 'Project successfully created' })
  @ApiResponse({ status: 400, description: 'Invalid project data' })
  create(@Body() dto: CreateProjectDto) {
    return this.projectsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all projects' })
  @ApiResponse({ status: 200, description: 'Projects successfully retrieved' })
  selectAll() {
    return this.projectsService.selectAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project by ID' })
  @ApiResponse({ status: 200, description: 'Project successfully retrieved' })
  @ApiResponse({ status: 400, description: 'Invalid project ID' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  selectOne(@Param('id') id: string) {
    return this.projectsService.selectOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update a project' })
  @ApiResponse({ status: 200, description: 'Project successfully updated' })
  @ApiResponse({ status: 400, description: 'Invalid project ID or data' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  update(@Param('id') id: string, @Body() dto: UpdateProjectDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    return this.projectsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete a project' })
  @ApiResponse({ status: 200, description: 'Project successfully deleted' })
  @ApiResponse({ status: 400, description: 'Invalid project ID' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  delete(@Param('id') id: string) {
    return this.projectsService.delete(id);
  }

  @Get(':id/images')
  @ApiOperation({ summary: 'Get all images of a project' })
  @ApiResponse({
    status: 200,
    description: 'Project images successfully retrieved',
  })
  @ApiResponse({ status: 400, description: 'Invalid project ID' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  selectProjectImages(@Param('id') id: string) {
    return this.projectImagesService.selectByProject(id);
  }

  @Post(':id/images/upload') // ini nerusin ke upload projectImagesService
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiOperation({ summary: 'Upload an image to a project' })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: 201,
    description: 'Project image successfully uploaded',
  })
  @ApiResponse({ status: 400, description: 'Invalid file or project ID' })
  @ApiResponse({ status: 404, description: 'Project not found' })
  async uploadProjectImage(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    // if (!file) {
    //   throw new BadRequestException('File is required');
    // }

    // const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];

    // if (!allowedMimeTypes.includes(file.mimetype)) {
    //   throw new BadRequestException('Unsupported image format');
    // }

    await validateImageFile(file); // pengganti validator lama yang di command, disini deteksi file-type aslinya juga

    return this.projectImagesService.upload(
      // upload ke storage
      id,
      file.buffer,
      file.originalname,
      file.mimetype,
    );
  }

  @Delete(':id/images/:imageId') // masukin id project dan id image
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete an image from a project' })
  @ApiResponse({
    status: 200,
    description: 'Project image successfully deleted',
  })
  @ApiResponse({
    status: 404,
    description: 'Project image not found in this project',
  })
  async deleteProjectImage(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ) {
    return this.projectImagesService.deleteByProject(id, imageId);
  }
}
