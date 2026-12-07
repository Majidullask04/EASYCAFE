import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { UserRole } from '@prisma/client';

export class UpdateSettingsDto {
  @IsOptional() @IsString() @MaxLength(80) cafeName?: string;
  @IsOptional() @IsString() @MaxLength(120) legalName?: string;
  @IsOptional() @IsString() @MaxLength(20) gstin?: string;
  @IsOptional() @IsString() @MaxLength(20) fssai?: string;
  @IsOptional() @IsString() @MaxLength(200) address?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MaxLength(6) invoicePrefix?: string;
  @IsOptional() @IsInt() @Min(0) @Max(2800) cgstRate?: number;
  @IsOptional() @IsInt() @Min(0) @Max(2800) sgstRate?: number;
  @IsOptional() @IsInt() @Min(0) serviceFee?: number;
  @IsOptional() @IsString() @MaxLength(24) feeModel?: string;
  @IsOptional() @IsString() @MaxLength(120) kotHeader?: string;
  @IsOptional() @IsString() @MaxLength(160) kotFooter?: string;
  @IsOptional() @IsString() @Matches(/^\d{2}:\d{2}$/) openTime?: string;
  @IsOptional() @IsString() @Matches(/^\d{2}:\d{2}$/) closeTime?: string;
  @IsOptional() @IsBoolean() soundEnabled?: boolean;
  @IsOptional() @IsString() @MaxLength(80) razorpayKeyId?: string;
}

export class CreateStaffDto {
  @IsString() @MinLength(2) @MaxLength(60) name!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(8) @MaxLength(72) password!: string;
  @IsEnum(UserRole) role!: UserRole;
}

export class UpdateStaffDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(60) name?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?: string;
}
