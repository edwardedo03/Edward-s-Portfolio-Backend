import { IsDateString, IsOptional, IsString } from 'class-validator';

export class CreateCertificateDto {
  @IsOptional()
  @IsString()
  certificateName?: string | null;

  @IsOptional()
  @IsString()
  category?: string | null;

  @IsOptional()
  @IsString()
  certificateAuthority?: string | null;

  @IsOptional()
  @IsDateString()
  dateObtained?: string | null;

  @IsOptional()
  @IsString()
  credentialUrl?: string | null;
}
