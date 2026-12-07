import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { TableStatus } from '@prisma/client';

export class CreateTableDto {
  @IsString()
  @MaxLength(20)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  zone?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  seats?: number;
}

export class UpdateTableDto extends CreateTableDto {}

export class UpdateTableStatusDto {
  @IsEnum(TableStatus)
  status!: TableStatus;
}
