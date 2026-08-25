import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateObservationDto {
  @IsString()
  collectionId: string;

  @IsString()
  observedAt: string;

  @IsNumber()
  temperature: number;

  @IsNumber()
  humidity: number;

  @IsOptional()
  @IsNumber()
  lightLevel?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
