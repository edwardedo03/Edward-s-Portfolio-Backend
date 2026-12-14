import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CreatePersonalDataDto } from './dto/create-personal-data.dto.js';
import { UpdatePersonalDataDto } from './dto/update-personal-data.dto.js';
import { PersonalDataService } from './personal-data.service.js';

@Controller('personal-data')
export class PersonalDataController {
  constructor(private readonly personalDataService: PersonalDataService) {}

  @Post()
  create(@Body() dto: CreatePersonalDataDto) {
    return this.personalDataService.create(dto);
  }

  @Get()
  selectAll() {
    return this.personalDataService.selectAll();
  }

  @Get(':id')
  selectOne(@Param('id') id: string) {
    return this.personalDataService.selectOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePersonalDataDto) {
    return this.personalDataService.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.personalDataService.delete(id);
  }
}
