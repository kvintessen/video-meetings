import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CqrsModule } from '@nestjs/cqrs';
import { JwtModule, JwtModuleOptions, JwtSignOptions } from '@nestjs/jwt';
import { AccessTokenService } from './access-token.service';
import { AuthController } from './auth.controller';
import { AUTH_COMMAND_HANDLERS } from './commands';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { UploadTokenService } from './upload-token.service';

@Module({
  imports: [
    CqrsModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          algorithm: 'HS256',
          // из env приходит строка; формат ms ('15m', '1h', '7d')
          // проверяет уже сам jsonwebtoken
          expiresIn: config.get<string>(
            'JWT_EXPIRES_IN',
            '1h',
          ) as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AccessTokenService,
    JwtAuthGuard,
    UploadTokenService,
    ...AUTH_COMMAND_HANDLERS,
  ],
  // JwtModule — чтобы JwtService был виден другим модулям, реэкспортирующим
  // JwtAuthGuard/UploadTokenService в своих providers (см. MeetingsModule).
  exports: [JwtAuthGuard, UploadTokenService, JwtModule],
})
export class AuthModule {}
