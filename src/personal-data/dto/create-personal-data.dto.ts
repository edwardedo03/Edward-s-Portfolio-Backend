import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreatePersonalDataDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  fullName: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  shortName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  familyName?: string | null;

  @IsInt()
  @Min(0)
  @Max(150)
  @IsNotEmpty()
  age: number;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  currentJob: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  jobDescription: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  cityOfDomicile: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  currentInstitution?: string | null;

  @IsOptional()
  @IsString()
  universityMajor?: string | null;

  @IsOptional()
  @IsString()
  currentStatus?: string | null;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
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
