import { Type } from 'class-transformer'
import { IsInt, IsString, Min, ValidateNested } from 'class-validator'
export class OrderLineDto { @IsString() menuItemId!: string; @Type(() => Number) @IsInt() @Min(1) quantity!: number }
export class CreateOrderDto { @IsString() outletId!: string; @ValidateNested({ each: true }) @Type(() => OrderLineDto) items!: OrderLineDto[] }
