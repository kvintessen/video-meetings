import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import {
  UPLOAD_TOKEN_SCOPE,
  UploadTokenPayload,
  UploadTokenResponse,
} from './dto/upload-token.dto';

/** TTL по умолчанию — минуты, заведомо короче часового access-токена. */
const DEFAULT_UPLOAD_TOKEN_EXPIRES_IN = '5m';

/**
 * Выдача scoped upload-токена: короткоживущий JWT с правом только на загрузку
 * файла в конкретную встречу. Такой токен, в отличие от access-токена,
 * пересекает границу сервер→браузер (см. docs/prd-scoped-file-upload-token.md).
 */
@Injectable()
export class UploadTokenService {
  private readonly expiresIn: JwtSignOptions['expiresIn'];

  constructor(
    private readonly jwt: JwtService,
    config: ConfigService,
  ) {
    // из env приходит строка; формат ms ('5m', '30s') проверяет сам jsonwebtoken
    this.expiresIn = config.get<string>(
      'UPLOAD_TOKEN_EXPIRES_IN',
      DEFAULT_UPLOAD_TOKEN_EXPIRES_IN,
    ) as JwtSignOptions['expiresIn'];
  }

  async issue(userId: string, meetingId: string): Promise<UploadTokenResponse> {
    const payload: UploadTokenPayload = {
      sub: userId,
      meetingId,
      scope: UPLOAD_TOKEN_SCOPE,
    };

    // expiresIn переопределяет signOptions из JwtModule (TTL access-токена)
    const uploadToken = await this.jwt.signAsync(payload, {
      expiresIn: this.expiresIn,
    });

    // exp берём из уже подписанного токена, чтобы клиент и сервер считали
    // срок жизни по одному и тому же значению, а не по двум независимым
    const { exp } = this.jwt.decode<{ exp: number }>(uploadToken);

    return { uploadToken, expiresAt: new Date(exp * 1000).toISOString() };
  }
}
