import { IsString } from 'class-validator';
import { AuthCredentialsDto } from './auth-credentials.dto';
import { MatchesField } from './matches-field.decorator';

export class RegisterCredentialsDto extends AuthCredentialsDto {
  @IsString()
  @MatchesField('password', { message: 'пароли должны совпадать' })
  confirmPassword: string;
}
