export interface AuthResponse {
  accessToken: string;
}

export interface JwtPayload {
  /** id пользователя */
  sub: string;
  email: string;
}
