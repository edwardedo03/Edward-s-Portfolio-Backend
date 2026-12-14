import { IsNumber, IsOptional, IsString, Matches } from 'class-validator';

export class CreateCertificateImageDto {
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d*$/)
  idCertificate?: string | null;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  imageName?: string | null;

  @IsOptional()
  @IsNumber()
  sort?: number | null;
}
