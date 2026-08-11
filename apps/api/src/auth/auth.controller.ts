import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { LoginUserCommand, RegisterUserCommand } from './commands';
import { AuthCredentialsDto } from './dto/auth-credentials.dto';
import { AuthResponse } from './dto/auth-response.dto';
import { RegisterCredentialsDto } from './dto/register-credentials.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly commands: CommandBus) {}

  /** Создаёт пользователя и сразу возвращает access-токен. */
  @Post('register')
  register(
    @Body() { email, password }: RegisterCredentialsDto,
  ): Promise<AuthResponse> {
    return this.commands.execute(new RegisterUserCommand(email, password));
  }

  /** Ищет существующего пользователя, никого не создаёт. */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(
    @Body() { email, password }: AuthCredentialsDto,
  ): Promise<AuthResponse> {
    return this.commands.execute(new LoginUserCommand(email, password));
  }
}
