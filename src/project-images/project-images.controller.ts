import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CreateProjectImageDto } from './dto/create-project-image.dto.js';
import { UpdateProjectImageDto } from './dto/update-project-image.dto.js';
import { ProjectImagesService } from './project-images.service.js';

@Controller('project-images')
export class ProjectImagesController {
  constructor(private readonly projectImagesService: ProjectImagesService) {}

  @Post()
  create(@Body() dto: CreateProjectImageDto) {
    return this.projectImagesService.create(dto);
  }

  @Get()
  selectAll() {
    return this.projectImagesService.selectAll();
  }

  @Get(':id')
  selectOne(@Param('id') id: string) {
    return this.projectImagesService.selectOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProjectImageDto) {
    return this.projectImagesService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.projectImagesService.delete(id);
  }
}
