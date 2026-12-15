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
import { CreatePersonalDataDto } from './dto/create-personal-data.dto.js';
import { UpdatePersonalDataDto } from './dto/update-personal-data.dto.js';
import { PersonalDataService } from './personal-data.service.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

@ApiTags('personal-data')
@Controller('personal-data')
export class PersonalDataController {
  constructor(private readonly personalDataService: PersonalDataService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create personal data' })
  @ApiResponse({
    status: 201,
    description: 'Personal data successfully created',
  })
  @ApiResponse({ status: 400, description: 'Invalid personal data' })
  create(@Body() dto: CreatePersonalDataDto) {
    return this.personalDataService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all personal data records' })
  @ApiResponse({
    status: 200,
    description: 'Personal data successfully retrieved',
  })
  selectAll() {
    return this.personalDataService.selectAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get personal data by ID' })
  @ApiResponse({
    status: 200,
    description: 'Personal data successfully retrieved',
  })
  @ApiResponse({ status: 400, description: 'Invalid personal data ID' })
  @ApiResponse({ status: 404, description: 'Personal data not found' })
  selectOne(@Param('id') id: string) {
    return this.personalDataService.selectOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Update personal data' })
  @ApiResponse({
    status: 200,
    description: 'Personal data successfully updated',
  })
  @ApiResponse({ status: 400, description: 'Invalid personal data ID or data' })
  @ApiResponse({ status: 404, description: 'Personal data not found' })
  update(@Param('id') id: string, @Body() dto: UpdatePersonalDataDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    return this.personalDataService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Delete personal data' })
  @ApiResponse({
    status: 200,
    description: 'Personal data successfully deleted',
  })
  @ApiResponse({ status: 400, description: 'Invalid personal data ID' })
  @ApiResponse({ status: 404, description: 'Personal data not found' })
  delete(@Param('id') id: string) {
    return this.personalDataService.delete(id);
  }
}
