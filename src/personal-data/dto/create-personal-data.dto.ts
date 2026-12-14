import { IsInt, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreatePersonalDataDto {
  @IsString()
  fullName: string;

  @IsOptional()
  @IsString()
  shortName?: string;

  @IsOptional()
  @IsString()
  familyName?: string | null;

  @IsInt()
  age: number;

  @IsString()
  currentJob: string;

  @IsString()
  jobDescription: string;

  @IsString()
  cityOfDomicile: string;

  @IsOptional()
  @IsString()
  currentInstitution?: string | null;

  @IsOptional()
  @IsString()
  universityMajor?: string | null;

  @IsOptional()
  @IsString()
  currentStatus?: string | null;

  @IsOptional()
  @IsString()
  imagePath?: string | null;

  @IsOptional()
  @IsUrl()
  linkedinUrl?: string | null;

  @IsOptional()
  @IsUrl()
  githubUrl?: string | null;

  @IsOptional()
  @IsUrl()
  instagramUrl?: string | null;
}
