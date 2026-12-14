import { PartialType } from '@nestjs/mapped-types';
import { CreatePersonalDataDto } from './create-personal-data.dto.js';

export class UpdatePersonalDataDto extends PartialType(CreatePersonalDataDto) {}
