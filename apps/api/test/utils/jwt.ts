export interface DecodedJwtHeader {
  alg: string;
  typ?: string;
}

export interface DecodedJwtPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

function decodeSegment<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, 'base64url').toString('utf8')) as T;
}

/**
 * Разбирает JWT без проверки подписи — e2e-тестам достаточно контракта
 * (структура токена и содержимое payload).
 */
export function decodeJwt(token: string): {
  header: DecodedJwtHeader;
  payload: DecodedJwtPayload;
  signature: string;
} {
  const parts = token.split('.');

  if (parts.length !== 3) {
    throw new Error(`Ожидался JWT из трёх частей, получено: ${parts.length}`);
  }

  const [header, payload, signature] = parts;

  return {
    header: decodeSegment<DecodedJwtHeader>(header),
    payload: decodeSegment<DecodedJwtPayload>(payload),
    signature,
  };
}
