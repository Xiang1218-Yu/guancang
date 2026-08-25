import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
} from 'class-validator';

export class CreateObservationDto {
  @IsString() @IsNotEmpty() collectionId: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsNumber() temperature?: number;
  @IsOptional() @IsNumber() humidity?: number;
  @IsOptional() @IsNumber() illuminance?: number;
  @IsOptional() @IsNumber() uv?: number;
  @IsOptional() @IsString() note?: string;
  @IsString() @IsNotEmpty() observedAt: string;
}
