/**
 * Единственный scope, с которым выдаётся upload-токен. Наличие claim `scope`
 * отличает его от полноценного access-токена (`JwtPayload`): такой токен
 * даёт право только на загрузку файла в конкретную встречу.
 */
export const UPLOAD_TOKEN_SCOPE = 'file-upload';

export interface UploadTokenPayload {
  /** id пользователя */
  sub: string;
  /** встреча, в которую разрешена загрузка файла */
  meetingId: string;
  scope: typeof UPLOAD_TOKEN_SCOPE;
}

export interface UploadTokenResponse {
  uploadToken: string;
  /** момент истечения токена (ISO-8601), из claim `exp` подписанного токена */
  expiresAt: string;
}
