import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { StockReason } from '@prisma/client';

export class CreateIngredientDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  unit?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  stockQty?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  parLevel?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  costPerUnit?: number;
}

export class UpdateIngredientDto extends CreateIngredientDto {}

export class StockAdjustmentDto {
  @IsNumber()
  @Min(-100000)
  @Max(100000)
  quantity!: number;

  @IsEnum(StockReason)
  reason!: StockReason;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  note?: string;
}
