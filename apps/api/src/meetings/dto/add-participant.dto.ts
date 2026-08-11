import { Transform } from 'class-transformer';
import { IsEmail } from 'class-validator';

const normalizeEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

export class AddParticipantDto {
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'e-mail должен быть валидным' })
  email: string;
}
