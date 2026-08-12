import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UPLOAD_TOKEN_SCOPE, UploadTokenPayload } from './dto/upload-token.dto';
import { UploadTokenService } from './upload-token.service';

describe('UploadTokenService', () => {
  const exp = Math.floor(Date.UTC(2026, 7, 12, 12, 5, 0) / 1000);

  const createService = (expiresIn?: string) => {
    const jwt = {
      signAsync: jest.fn().mockResolvedValue('signed-upload-token'),
      decode: jest.fn().mockReturnValue({ exp }),
    };
    const config = {
      get: jest.fn((_key: string, fallback: string) => expiresIn ?? fallback),
    };

    const service = new UploadTokenService(
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );

    return { service, jwt, config };
  };

  it('подписывает токен с claims sub/meetingId/scope', async () => {
    const { service, jwt } = createService();

    await service.issue('user-1', 'meeting-1');

    const [payload] = jwt.signAsync.mock.calls[0] as [UploadTokenPayload];

    expect(payload).toEqual({
      sub: 'user-1',
      meetingId: 'meeting-1',
      scope: UPLOAD_TOKEN_SCOPE,
    });
  });

  it('берёт TTL из UPLOAD_TOKEN_EXPIRES_IN', async () => {
    const { service, jwt, config } = createService('2m');

    await service.issue('user-1', 'meeting-1');

    expect(config.get).toHaveBeenCalledWith(
      'UPLOAD_TOKEN_EXPIRES_IN',
      expect.any(String),
    );
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ expiresIn: '2m' }),
    );
  });

  it('по умолчанию выдаёт TTL в минутах — короче часового access-токена', async () => {
    const { service, jwt } = createService();

    await service.issue('user-1', 'meeting-1');

    const [, options] = jwt.signAsync.mock.calls[0] as [
      unknown,
      { expiresIn: string },
    ];

    expect(options.expiresIn).toMatch(/^[1-9]\d?m$/);
  });

  it('возвращает токен и его момент истечения из claim exp', async () => {
    const { service } = createService();

    const result = await service.issue('user-1', 'meeting-1');

    expect(result).toEqual({
      uploadToken: 'signed-upload-token',
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });
});
