import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Diet } from '@prisma/client';

export class ModifierOptionDto {
  @IsString()
  @MaxLength(60)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceDelta?: number;
}

export class ModifierGroupDto {
  @IsString()
  @MaxLength(60)
  name!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  minSelect?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  maxSelect?: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ModifierOptionDto)
  options!: ModifierOptionDto[];
}

export class CreateMenuItemDto {
  @IsString()
  @MaxLength(90)
  name!: string;

  @IsUUID()
  categoryId!: string;

  @IsInt()
  @Min(0)
  price!: number;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsEnum(Diet)
  diet?: Diet;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsBoolean()
  isBestseller?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3)
  spiceLevel?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2800)
  gstRate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  prepMinutes?: number;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ModifierGroupDto)
  modifierGroups?: ModifierGroupDto[];
}

export class UpdateMenuItemDto extends CreateMenuItemDto {}

export class ToggleAvailabilityDto {
  @IsBoolean()
  isAvailable!: boolean;
}

export class CreateCategoryDto {
  @IsString()
  @MaxLength(50)
  name!: string;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class UpdateCategoryDto extends CreateCategoryDto {}
