import { Transform } from 'class-transformer';
import { IsEmail, IsString, MinLength } from 'class-validator';

export const PASSWORD_MIN_LENGTH = 8;

const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class AuthCredentialsDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'e-mail должен быть валидным' })
  email: string;

  @IsString()
  @MinLength(PASSWORD_MIN_LENGTH, {
    message: `пароль должен быть не короче ${PASSWORD_MIN_LENGTH} символов`,
  })
  password: string;
}
