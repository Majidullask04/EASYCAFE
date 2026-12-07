import { IsEmail, IsString, MinLength, Matches, IsOptional, MaxLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  ownerName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  cafeName!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/[A-Za-z]/, { message: 'password must contain a letter' })
  @Matches(/[0-9]/, { message: 'password must contain a number' })
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  city?: string;
}
